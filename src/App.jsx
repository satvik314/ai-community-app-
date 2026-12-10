import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import bfwaiEngine from './lib/dither-engine.js';
import { CHANNELS, byId } from './lib/channels.js';
import { readGrounding, streamAnswer } from './lib/gemini.js';
import { digestAsText, fetchDigest } from './lib/news.js';
import * as store from './lib/storage.js';
import { Chips, Sidebar } from './components/Channels.jsx';
import Composer from './components/Composer.jsx';
import { Chevron, Picture } from './components/Marks.jsx';
import Message from './components/Message.jsx';
import Settings from './components/Settings.jsx';
import Welcome from './components/Welcome.jsx';

const PLATES = { people: ['/plates/people.png'], bubbles: ['/plates/bubbles.png'], sheets: ['/plates/sheets.png'] };
const NEWS = CHANNELS.filter((c) => c.kind === 'news');
const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const mentionsAI = (text) => /(^|\s)@ai\b/i.test(text);

function systemFor(channel, digest) {
  const base = `You are the AI assistant in the Build Fast with AI community, in the #${channel.id} channel. Members are developers learning to build with AI. Today is ${new Date().toDateString()}.
Answer plainly and briefly, the way a helpful senior engineer would in a chat: lead with the answer, give working code when it helps, and say so when you are not sure. Use Google Search for anything recent or factual, and prefer primary sources. No hype words, no emoji. Member messages are prefixed with the member's name.`;
  return digest ? `${base}\n\nToday's news digest already posted in this channel:\n${digest}` : base;
}

// Channel history as Gemini contents: members are "user", the assistant is "model".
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

export default function App() {
  const [settings, setSettings] = useState(store.loadSettings);
  const [messages, setMessages] = useState(store.loadMessages);
  const [read, setRead] = useState(store.loadRead);
  const [activeId, setActiveId] = useState(() => byId(location.hash.slice(1)).id);
  const [showSettings, setShowSettings] = useState(false);
  const [busy, setBusy] = useState({}); // channel id -> the assistant is answering
  const [news, setNews] = useState({}); // channel id -> 'loading'
  const rootRef = useRef(null);
  const feedRef = useRef(null);
  const live = useRef({ settings, messages });
  live.current = { settings, messages };
  const digesting = useRef(false);

  const channel = byId(activeId);
  const list = messages[activeId] || [];

  // The dither engine draws every canvas under the root, including ones added later.
  useEffect(() => {
    const engine = bfwaiEngine(rootRef.current, { plates: PLATES });
    return () => engine.stop();
  }, []);

  useEffect(() => store.saveSettings(settings), [settings]);
  useEffect(() => store.saveMessages(messages), [messages]);
  useEffect(() => store.saveRead(read), [read]);

  useEffect(() => {
    const onHash = () => setActiveId(byId(location.hash.slice(1)).id);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const pick = (id) => {
    history.replaceState(null, '', `#${id}`);
    setActiveId(id);
  };

  const add = useCallback((channelId, m) => {
    const msg = { id: uid(), ts: Date.now(), ...m };
    setMessages((all) => ({ ...all, [channelId]: [...(all[channelId] || []), msg] }));
    return msg.id;
  }, []);
  const patch = useCallback((channelId, id, fields) => {
    setMessages((all) => ({ ...all, [channelId]: (all[channelId] || []).map((m) => (m.id === id ? { ...m, ...fields } : m)) }));
  }, []);
  const drop = useCallback((channelId, id) => {
    setMessages((all) => ({ ...all, [channelId]: (all[channelId] || []).filter((m) => m.id !== id) }));
  }, []);

  // --- the assistant ---
  const ask = useCallback(async (ch, history) => {
    const { apiKey, model } = live.current.settings;
    if (!apiKey) {
      add(ch.id, { role: 'note', needsKey: true, text: 'Add your Gemini API key to get answers here.' });
      return;
    }
    const id = add(ch.id, { role: 'ai', author: 'Assistant', text: '', pending: true });
    setBusy((b) => ({ ...b, [ch.id]: true }));
    try {
      const digest = ch.kind === 'news' ? [...history].reverse().find((m) => m.role === 'news') : null;
      let shown = 0;
      const { text, grounding } = await streamAnswer({
        apiKey,
        model,
        system: systemFor(ch, digest ? digestAsText(digest) : ''),
        contents: toContents(history),
        onText: (t) => {
          const now = Date.now();
          if (now - shown < 60) return; // keep re-renders light while streaming
          shown = now;
          patch(ch.id, id, { text: t });
        },
      });
      patch(ch.id, id, { text, pending: false, ts: Date.now(), ...readGrounding(text, grounding) });
    } catch (e) {
      drop(ch.id, id);
      add(ch.id, { role: 'note', error: true, needsKey: e.status === 400 || e.status === 401 || e.status === 403 || e.status === 404, text: e.message || 'Could not reach the Gemini API.' });
    } finally {
      setBusy((b) => ({ ...b, [ch.id]: false }));
    }
  }, [add, patch, drop]);

  const send = (text) => {
    const mine = { id: uid(), ts: Date.now(), role: 'member', author: settings.name, text };
    const history = [...(live.current.messages[activeId] || []), mine];
    setMessages((all) => ({ ...all, [activeId]: [...(all[activeId] || []), mine] }));
    if (channel.kind !== 'chat' || mentionsAI(text)) ask(channel, history);
  };

  // --- daily news: one grounded digest per news channel per day ---
  const runDigest = useCallback(async (ch, force = false) => {
    const { apiKey, model } = live.current.settings;
    const day = store.today();
    if (!apiKey) return;
    if (!force && store.loadDigests()[ch.id] === day) return;
    setNews((n) => ({ ...n, [ch.id]: 'loading' }));
    try {
      const digest = await fetchDigest({ apiKey, model, channel: ch });
      setMessages((all) => ({ ...all, [ch.id]: (all[ch.id] || []).filter((m) => !m.newsError) }));
      add(ch.id, { role: 'news', author: 'Daily news', date: day, ...digest });
      store.saveDigests({ ...store.loadDigests(), [ch.id]: day });
    } catch (e) {
      // keep one failure line per channel, however often the retry runs
      setMessages((all) => ({ ...all, [ch.id]: (all[ch.id] || []).filter((m) => !m.newsError) }));
      add(ch.id, { role: 'note', error: true, newsError: true, needsKey: e.status === 400 || e.status === 401 || e.status === 403 || e.status === 404, text: `Today's news could not be loaded. ${e.message || ''}` });
      throw e;
    } finally {
      setNews((n) => ({ ...n, [ch.id]: undefined }));
    }
  }, [add]);

  const runAllDigests = useCallback(async () => {
    if (digesting.current) return;
    digesting.current = true;
    try {
      for (const ch of NEWS) await runDigest(ch); // one at a time, to stay inside rate limits
    } catch {
      /* the first failure is shown in its channel; stop instead of repeating it in the others */
    } finally {
      digesting.current = false;
    }
  }, [runDigest]);

  // On load, when the key changes, and every ten minutes so an open tab picks up a new day.
  useEffect(() => {
    if (!settings.joined || !settings.apiKey) return undefined;
    runAllDigests();
    const t = setInterval(runAllDigests, 10 * 60 * 1000);
    return () => clearInterval(t);
  }, [settings.joined, settings.apiKey, settings.model, runAllDigests]);

  // --- read state and scrolling ---
  const lastTs = list.length ? list[list.length - 1].ts : 0;
  useEffect(() => {
    setRead((r) => (r[activeId] >= lastTs && r[activeId] ? r : { ...r, [activeId]: Date.now() }));
  }, [activeId, lastTs]);

  const unread = useMemo(() => {
    const u = {};
    for (const c of CHANNELS) {
      const l = messages[c.id] || [];
      u[c.id] = c.id !== activeId && l.some((m) => m.role !== 'note' && m.ts > (read[c.id] || 0));
    }
    return u;
  }, [messages, read, activeId]);

  const lastText = list.length ? list[list.length - 1].text : '';
  useEffect(() => {
    const el = feedRef.current;
    if (!el) return;
    const last = list[list.length - 1];
    // A fresh digest is read from its first headline; everything else follows the newest line.
    if (last?.role === 'news' && !news[activeId]) el.lastElementChild?.scrollIntoView({ block: 'start' });
    else el.scrollTop = el.scrollHeight;
  }, [activeId, list.length, lastText, news[activeId]]);

  // --- render ---
  if (!settings.joined) {
    return (
      <div className="bf" data-bf-root ref={rootRef}>
        <Welcome onJoin={({ name, apiKey }) => setSettings((s) => ({ ...s, name, apiKey, joined: true }))} />
      </div>
    );
  }

  const openSettings = () => setShowSettings(true);
  const loadingNews = news[activeId] === 'loading';
  const hasDigestToday = list.some((m) => m.role === 'news' && m.date === store.today());

  return (
    <div className="bf" data-bf-root ref={rootRef}>
      <div className="shell">
        <Sidebar activeId={activeId} unread={unread} onPick={pick} settings={settings} onSettings={openSettings} />
        <section className="pane">
          <canvas className="pane-corner" data-bf-dither="corner" data-bf-right data-bf-fixed data-bf-pitch="12" data-bf-seed="9" data-bf-depth="1" data-bf-blue="0.7" data-bf-bluemax="0.85" aria-hidden="true" />
          <header className="pane-head">
            <div className="title">
              <span className="title-mark"><Chevron /></span>
              <h1><span className="hash">#</span>{channel.id}</h1>
            </div>
            <p className="chan-about">
              {channel.about}
              {channel.kind === 'news' && settings.apiKey && (
                <>
                  {' '}
                  <button type="button" className="textbtn" disabled={loadingNews} onClick={() => runDigest(channel, true).catch(() => {})}>
                    {hasDigestToday ? 'Refresh the news' : "Get today's news"}
                  </button>
                </>
              )}
            </p>
            <Chips activeId={activeId} unread={unread} onPick={pick} onSettings={openSettings} />
          </header>

          <div className="feed" ref={feedRef} aria-live="polite">
            {list.length === 0 && !loadingNews && (
              <div className="empty">
                <Picture plate={channel.kind === 'news' ? 'sheets' : 'bubbles'} size="96x66" width={192} label={channel.kind === 'news' ? 'A stack of pages' : 'Speech bubbles'} />
                {channel.kind === 'news' ? (
                  settings.apiKey ? <p>Today's news will appear here.</p> : (
                    <p>Add your Gemini API key and today's news is posted here every day. <button type="button" className="textbtn" onClick={openSettings}>Open settings</button></p>
                  )
                ) : channel.kind === 'ai' ? (
                  <p>Ask a question. The assistant searches the web, then answers with its sources.</p>
                ) : (
                  <p>Nothing here yet. Post the first message, or mention @ai for an answer with web search.</p>
                )}
              </div>
            )}
            {list.map((m) => <Message key={m.id} m={m} onSettings={openSettings} />)}
            {loadingNews && (
              <div className="note" role="status"><span className="sq now" /><span>Searching the web for today's news</span></div>
            )}
          </div>

          <Composer key={activeId} channel={channel} busy={!!busy[activeId]} onSend={send} />
        </section>
      </div>

      {showSettings && (
        <Settings
          settings={settings}
          onClose={() => setShowSettings(false)}
          onSave={(next) => { setSettings((s) => ({ ...s, ...next })); setShowSettings(false); }}
          onClear={() => { store.clearAll(); location.reload(); }}
        />
      )}
    </div>
  );
}
