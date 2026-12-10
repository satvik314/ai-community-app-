import { useEffect, useRef, useState } from 'react';
import Composer from '../components/Composer.jsx';
import Message from '../components/Message.jsx';
import { ActionBlock, Header, Row, SectionLabel, go } from '../components/Parts.jsx';
import { downloadCalendar, downloadCertificate } from '../lib/certificate.js';
import { journey } from '../lib/journey.js';
import { whenText } from '../data/workshops.js';

const POLL = ['Automation for my job', 'A dashboard', 'An app without code', 'Claude on my codebase', 'MCP and agents'];
const PREVIEW = [['', 'Real time'], ['before', 'Before'], ['live', 'Live'], ['after', 'After']];

function Chat({ app, w }) {
  const list = app.chats[w.id] || [];
  const feed = useRef(null);
  const last = list[list.length - 1];
  useEffect(() => {
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight;
  }, [list.length, last?.text]);
  const context = `You are in the room of the workshop "${w.title}". About it: ${w.about} The build members do after the session: ${w.build.title}. Steps: ${w.build.steps.join(' ')}`;
  return (
    <>
      <div className="scroll feed" ref={feed} aria-live="polite">
        {list.length === 0 && (
          <div className="empty">
            <p>Ask anything about this workshop. Asking is free for everyone. Mention @ai for an answer from the assistant, with web search.</p>
          </div>
        )}
        {list.map((m) => <Message key={m.id} m={m} onSettings={() => go('/me')} />)}
      </div>
      <Composer id={w.id} placeholder="Ask a question, or mention @ai" cta="Ask" busy={!!app.busy[w.id]} onSend={(t) => app.send(w.id, t, context)} />
    </>
  );
}

export default function Room({ app, w, tab }) {
  const { regs, posts, settings } = app;
  const reg = regs[w.id];
  const post = posts.find((p) => p.wid === w.id);
  const j = journey(w, reg, post);
  const [note, setNote] = useState('');
  useEffect(() => setNote(''), [j.current, j.stage]);

  const open = (url, missing) => {
    if (url) window.open(url, '_blank', 'noopener');
    else setNote(missing);
  };
  const act = () => {
    const k = j.action.kind;
    if (k === 'seat') app.register(w.id);
    else if (k === 'join') {
      app.mark(w.id, { attended: true });
      open(w.joinUrl, 'The joining link is added here before the session starts.');
    } else if (k === 'calendar') {
      downloadCalendar(w);
      setNote('Calendar file saved. It reminds you 30 minutes before.');
    } else if (k === 'recording') {
      app.mark(w.id, { watched: true });
      open(w.recordingUrl, 'The recording is added here after the session.');
    } else if (k === 'build') go(`/post/${w.id}`);
    else if (k === 'certificate') downloadCertificate({ id: w.id, name: settings.name, workshop: w.title, build: w.build.title, date: new Date(post.ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) });
  };

  const chatCount = (app.chats[w.id] || []).filter((m) => m.role !== 'note').length;
  const over = j.stage === 'after';

  return (
    <>
      <Header title={w.title} back="#/today" backLabel="Today">
        <nav className="chips" aria-label="Room sections">
          <a className="chip" href={`#/room/${w.id}`} aria-current={tab !== 'chat' ? 'page' : undefined}>Room</a>
          <a className="chip" href={`#/room/${w.id}/chat`} aria-current={tab === 'chat' ? 'page' : undefined}>Questions{chatCount ? ` · ${chatCount}` : ''}</a>
        </nav>
      </Header>
      {tab === 'chat' ? <Chat app={app} w={w} /> : (
        <div className="scroll">
          <ActionBlock action={j.action} onAct={act} note={note} seed={11} />

          <section aria-label="Your journey">
            <SectionLabel>From seat to certificate</SectionLabel>
            {j.steps.map((s, i) => (
              <Row key={s.id} state={s.state} label={`Step ${i + 1}`} title={s.label} sub={s.sub} />
            ))}
          </section>

          {reg && (
            <section aria-label="The build">
              <SectionLabel>The build · {w.build.time}</SectionLabel>
              {over ? (
                <div className="block">
                  <h3>{w.build.title}</h3>
                  <ol className="steps">{w.build.steps.map((s) => <li key={s}>{s}</li>)}</ol>
                  {post
                    ? <p className="muted">Posted. <a href="#/feed">See it in builds</a></p>
                    : <p className="muted">Stuck on a step? <a href={`#/room/${w.id}/chat`}>Ask in questions</a></p>}
                </div>
              ) : (
                <div className="block"><p className="muted">After the session you get one thing to build from this workshop, and a place to post it.</p></div>
              )}
            </section>
          )}

          {reg && (
            <section aria-label="Workshop kit">
              <SectionLabel>Workshop kit</SectionLabel>
              {w.kit.map((k) => (
                <Row key={k} state={over ? 'done' : 'next'} title={k} sub={over ? (w.kitUrl ? 'Open' : 'Link is added after the session') : 'Lands here after the session'} href={over && w.kitUrl ? w.kitUrl : undefined} />
              ))}
            </section>
          )}

          {reg && over && (
            <section aria-label="Poll">
              <SectionLabel>What do you want to build next</SectionLabel>
              <div className="poll">
                {POLL.map((o) => (
                  <button key={o} type="button" className="chip" aria-pressed={reg.poll === o} onClick={() => app.mark(w.id, { poll: o })}>
                    <span className={`sq ${reg.poll === o ? 'done' : 'next'}`} />{o}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section aria-label="About">
            <SectionLabel>About this workshop</SectionLabel>
            <div className="block">
              <p>{w.about}</p>
              <p className="mf meta-line">{whenText(w)} · Free</p>
            </div>
          </section>

          {reg && (
            <section aria-label="Prototype preview" className="preview">
              <p className="mf">Prototype preview · see this room at another stage</p>
              <div>
                {PREVIEW.map(([v, label]) => (
                  <button key={v} type="button" className="textbtn" aria-pressed={(reg.preview || '') === v} onClick={() => app.mark(w.id, { preview: v })}>{label}</button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </>
  );
}
