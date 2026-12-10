import { useCallback, useEffect, useRef, useState } from 'react';
import { NEWS_TOPICS } from '../data/workshops.js';
import { readGrounding, streamAnswer } from './gemini.js';
import { deleteVideo } from './media.js';
import { digestAsText, fetchDigest } from './news.js';
import * as store from './storage.js';

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const keyProblem = (e) => [400, 401, 403, 404].includes(e.status);
export const mentionsAI = (text) => /(^|\s)@ai\b/i.test(text);

const VOICE = `Answer plainly and briefly, the way a helpful senior engineer would in a chat: lead with the answer, give working code when it helps, and say so when you are not sure. Use Google Search for anything recent or factual, and prefer primary sources. No hype words, no emoji.`;

// Chat history as Gemini contents: members are "user", the assistant is "model".
function toContents(messages) {
  const turns = [];
  for (const m of messages.slice(-16)) {
    if (m.pending || !m.text || (m.role !== 'member' && m.role !== 'ai')) continue;
    const role = m.role === 'ai' ? 'model' : 'user';
    const text = role === 'user' ? `${m.author}: ${m.text}` : m.text;
    const last = turns[turns.length - 1];
    if (last && last.role === role) last.parts[0].text += `\n\n${text}`;
    else turns.push({ role, parts: [{ text }] });
  }
  while (turns.length && turns[0].role !== 'user') turns.shift();
  return turns;
}

// All app state and the actions that change it. State is saved to this browser.
export function useApp() {
  const [settings, setSettings] = useState(store.loadSettings);
  const [chats, setChats] = useState(store.loadChats);
  const [regs, setRegs] = useState(store.loadRegs);
  const [posts, setPosts] = useState(store.loadPosts);
  const [busy, setBusy] = useState({}); // chat key -> the assistant is answering
  const [newsLoading, setNewsLoading] = useState({});
  const live = useRef({});
  live.current = { settings, chats, posts };
  const digesting = useRef(false);

  useEffect(() => store.saveSettings(settings), [settings]);
  useEffect(() => store.saveChats(chats), [chats]);
  useEffect(() => store.saveRegs(regs), [regs]);
  useEffect(() => store.savePosts(posts), [posts]);

  const add = useCallback((key, m) => {
    const msg = { id: uid(), ts: Date.now(), ...m };
    setChats((all) => ({ ...all, [key]: [...(all[key] || []), msg] }));
    return msg.id;
  }, []);
  const patch = useCallback((key, id, fields) => {
    setChats((all) => ({ ...all, [key]: (all[key] || []).map((m) => (m.id === id ? { ...m, ...fields } : m)) }));
  }, []);
  const dropWhere = useCallback((key, test) => {
    setChats((all) => ({ ...all, [key]: (all[key] || []).filter((m) => !test(m)) }));
  }, []);

  // --- the assistant, grounded with Google Search ---
  const ask = useCallback(async (key, context, history) => {
    const { apiKey, model } = live.current.settings;
    if (!apiKey) {
      add(key, { role: 'note', needsKey: true, text: 'Add your Gemini API key to get answers from the assistant.' });
      return;
    }
    const id = add(key, { role: 'ai', author: 'Assistant', text: '', pending: true });
    setBusy((b) => ({ ...b, [key]: true }));
    try {
      let shown = 0;
      const { text, grounding } = await streamAnswer({
        apiKey,
        model,
        system: `You are the AI assistant in the Build Fast with AI community app. Members are people learning to build with AI. Today is ${new Date().toDateString()}.\n${VOICE} Member messages are prefixed with the member's name.\n\n${context}`,
        contents: toContents(history),
        onText: (t) => {
          const now = Date.now();
          if (now - shown < 60) return; // keep re-renders light while streaming
          shown = now;
          patch(key, id, { text: t });
        },
      });
      patch(key, id, { text, pending: false, ts: Date.now(), ...readGrounding(text, grounding) });
    } catch (e) {
      dropWhere(key, (m) => m.id === id);
      add(key, { role: 'note', error: true, needsKey: keyProblem(e), text: e.message || 'Could not reach the Gemini API.' });
    } finally {
      setBusy((b) => ({ ...b, [key]: false }));
    }
  }, [add, patch, dropWhere]);

  // Post in a chat. always=true means the assistant answers every message (news); otherwise only on @ai.
  const send = useCallback((key, text, context, always = false) => {
    const mine = { id: uid(), ts: Date.now(), role: 'member', author: live.current.settings.name, text };
    const history = [...(live.current.chats[key] || []), mine];
    setChats((all) => ({ ...all, [key]: [...(all[key] || []), mine] }));
    if (always || mentionsAI(text)) {
      const digest = [...history].reverse().find((m) => m.role === 'news');
      ask(key, digest ? `${context}\n\nToday's news digest already shown here:\n${digestAsText(digest)}` : context, history);
    }
  }, [ask]);

  // --- daily news: one grounded digest per topic per day ---
  const runDigest = useCallback(async (topic, force = false) => {
    const { apiKey, model } = live.current.settings;
    const day = store.today();
    if (!apiKey) return;
    if (!force && store.loadDigests()[topic.id] === day) return;
    setNewsLoading((n) => ({ ...n, [topic.id]: true }));
    try {
      const digest = await fetchDigest({ apiKey, model, channel: topic });
      dropWhere(topic.id, (m) => m.newsError);
      add(topic.id, { role: 'news', author: 'Daily news', date: day, ...digest });
      store.saveDigests({ ...store.loadDigests(), [topic.id]: day });
    } catch (e) {
      dropWhere(topic.id, (m) => m.newsError); // one failure line per topic, however often the retry runs
      add(topic.id, { role: 'note', error: true, newsError: true, needsKey: keyProblem(e), text: `Today's news could not be loaded. ${e.message || ''}` });
      throw e;
    } finally {
      setNewsLoading((n) => ({ ...n, [topic.id]: false }));
    }
  }, [add, dropWhere]);

  const runAllDigests = useCallback(async () => {
    if (digesting.current) return;
    digesting.current = true;
    try {
      for (const t of NEWS_TOPICS) await runDigest(t); // one at a time, to stay inside rate limits
    } catch {
      /* the first failure is shown in its topic; stop instead of repeating it in the others */
    } finally {
      digesting.current = false;
    }
  }, [runDigest]);

  // On load, when the key changes, and every ten minutes so an open app picks up a new day.
  useEffect(() => {
    if (!settings.joined || !settings.apiKey) return undefined;
    runAllDigests();
    const t = setInterval(runAllDigests, 10 * 60 * 1000);
    return () => clearInterval(t);
  }, [settings.joined, settings.apiKey, settings.model, runAllDigests]);

  // --- workshops ---
  const register = useCallback((wid, fields = {}) => {
    setRegs((r) => (r[wid] ? r : { ...r, [wid]: { at: Date.now(), ...fields } }));
  }, []);
  const mark = useCallback((wid, fields) => {
    setRegs((r) => ({ ...r, [wid]: { at: Date.now(), ...r[wid], ...fields } }));
  }, []);

  // --- builds ---
  const addPost = useCallback((post) => {
    const p = { id: uid(), ts: Date.now(), author: live.current.settings.name, ...post };
    setPosts((all) => [p, ...all]);
    return p;
  }, []);
  const removePost = useCallback((id) => {
    const p = live.current.posts.find((x) => x.id === id);
    if (p?.videoId) deleteVideo(p.videoId).catch(() => {});
    setPosts((all) => all.filter((x) => x.id !== id));
  }, []);

  // A short review of a posted build, from the assistant.
  const reviewPost = useCallback(async (p, workshop) => {
    const { apiKey, model } = live.current.settings;
    if (!p || !apiKey) return;
    const { id } = p;
    const setReview = (review) => setPosts((all) => all.map((x) => (x.id === id ? { ...x, review } : x)));
    setReview({ pending: true });
    try {
      const task = workshop ? `The build task from the workshop "${workshop.title}" was: ${workshop.build.title}. Steps: ${workshop.build.steps.join(' ')}` : 'This build is not tied to a workshop.';
      const { text, grounding } = await streamAnswer({
        apiKey,
        model,
        search: Boolean(p.link),
        system: `You review builds posted by members of the Build Fast with AI community. ${VOICE}`,
        contents: [{ role: 'user', parts: [{ text: `${task}\n\nThe member wrote about their build:\n"""${p.text}"""\n${p.link ? `Link: ${p.link}\n` : ''}${p.videoId ? 'They also attached a demo video, which you cannot see.\n' : ''}\nGive a short review in three parts with these bold labels: **What works**, **One thing to fix**, **Try next**. Two sentences each at most. Base it only on what they wrote; if there is too little to review, say what to add.` }] }],
      });
      setReview({ text, ...readGrounding(text, grounding) });
    } catch (e) {
      setReview({ error: e.message || 'Could not reach the Gemini API.' });
    }
  }, []);

  return {
    settings, setSettings, chats, regs, posts, busy, newsLoading,
    send, runDigest, register, mark, addPost, removePost, reviewPost,
  };
}
