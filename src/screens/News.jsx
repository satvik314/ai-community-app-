import { useEffect, useRef } from 'react';
import Composer from '../components/Composer.jsx';
import { Picture } from '../components/Marks.jsx';
import Message from '../components/Message.jsx';
import { Header, go } from '../components/Parts.jsx';
import { NEWS_TOPICS } from '../data/workshops.js';
import { today } from '../lib/storage.js';

export default function News({ app, topicId }) {
  const topic = NEWS_TOPICS.find((t) => t.id === topicId) || NEWS_TOPICS[0];
  const list = app.chats[topic.id] || [];
  const loading = !!app.newsLoading[topic.id];
  const hasKey = !!app.settings.apiKey;
  const feed = useRef(null);
  const last = list[list.length - 1];

  useEffect(() => {
    const el = feed.current;
    if (!el) return;
    // A fresh digest is read from its first headline; everything else follows the newest line.
    if (last?.role === 'news' && !loading) el.lastElementChild?.scrollIntoView({ block: 'start' });
    else el.scrollTop = el.scrollHeight;
  }, [topic.id, list.length, last?.text, loading]);

  const fresh = (id) => (app.chats[id] || []).some((m) => m.role === 'news' && m.date === today());
  return (
    <>
      <Header title="News">
        <nav className="chips" aria-label="News topics">
          {NEWS_TOPICS.map((t) => (
            <a key={t.id} className="chip" href={`#/news/${t.id}`} aria-current={t.id === topic.id ? 'page' : undefined}>
              {t.id !== topic.id && fresh(t.id) && <span className="sq done" />}
              {t.label}
            </a>
          ))}
        </nav>
      </Header>
      <div className="scroll feed" ref={feed} aria-live="polite">
        {list.length === 0 && !loading && (
          <div className="empty">
            <Picture plate="sheets" size="96x66" width={192} label="A stack of pages" />
            {hasKey ? <p>Today's news will appear here.</p> : (
              <p>Add your Gemini API key and today's news is posted here every day, searched from the web. <a href="#/me">Open your profile</a></p>
            )}
          </div>
        )}
        {list.map((m) => <Message key={m.id} m={m} onSettings={() => go('/me')} />)}
        {loading && <div className="note" role="status"><span className="sq now" /><span>Searching the web for today's news</span></div>}
        {hasKey && !loading && list.length > 0 && (
          <p className="refresh"><button type="button" className="textbtn" onClick={() => app.runDigest(topic, true).catch(() => {})}>Refresh the news</button></p>
        )}
      </div>
      <Composer id={topic.id} placeholder="Ask about today's news" cta="Ask" busy={!!app.busy[topic.id]}
        onSend={(t) => app.send(topic.id, t, `The member is reading the daily news on: ${topic.label}.`, true)} />
    </>
  );
}
