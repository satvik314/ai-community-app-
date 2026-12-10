import { memo, useMemo } from 'react';
import { Avatar, SearchSuggestions } from './Marks.jsx';
import { memberColour } from '../lib/avatar.js';
import { withCitations } from '../lib/gemini.js';
import { renderMarkdown } from '../lib/markdown.js';

const ROLE_LABEL = { ai: 'Assistant', news: 'Daily news' };

function when(ts) {
  const d = new Date(ts);
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} ${time}`;
}

function host(uri) {
  try {
    return new URL(uri).hostname.replace(/^www\./, '');
  } catch {
    return 'source';
  }
}
// Grounding links go through a Google redirect; the chunk title is the site's name.
const label = (s) => (s.title && s.title !== 'Source' ? s.title : host(s.uri));

function Sources({ sources }) {
  const list = (sources || []).filter((s) => s.uri);
  if (!list.length) return null;
  return (
    <ol className="sources" aria-label="Sources">
      {list.map((s, i) => (
        <li key={i}>
          <a href={s.uri} target="_blank" rel="noopener noreferrer"><span className="n">{i + 1}</span>{label(s)}</a>
        </li>
      ))}
    </ol>
  );
}

function Digest({ m }) {
  return (
    <div className="digest">
      {m.items.map((it, i) => (
        <article className="item" key={i}>
          <h3>{it.headline}</h3>
          <p>{it.summary}</p>
          {it.why && <p className="why"><span className="mf">Why it matters</span> {it.why}</p>}
          <p className="meta mf">
            {it.date && <span>{it.date}</span>}
            {(it.links || []).filter((s) => s?.uri).map((s, j) => (
              <a key={j} href={s.uri} target="_blank" rel="noopener noreferrer">{label(s)}</a>
            ))}
          </p>
        </article>
      ))}
    </div>
  );
}

function Message({ m, onSettings }) {
  const html = useMemo(
    () => (m.items || m.role === 'note' ? '' : renderMarkdown(m.role === 'member' ? m.text : withCitations(m.text, m.cites, m.sources))),
    [m.text, m.cites, m.sources, m.items, m.role],
  );

  if (m.role === 'note') {
    return (
      <div className="note" role="status">
        <span className={`sq ${m.error ? 'bad' : 'next'}`} />
        <span>
          {m.text}{' '}
          {m.needsKey && <button type="button" className="textbtn" onClick={onSettings}>Open settings</button>}
        </span>
      </div>
    );
  }

  const staff = m.role !== 'member';
  return (
    <article className="msg">
      <Avatar name={m.author} colour={staff ? '#2B50E8' : memberColour(m.author)} />
      <div className="msg-main">
        <p className="msg-head">
          <span className="who">{m.author}</span>
          {ROLE_LABEL[m.role] && <span className="mf tag">{m.role === 'ai' ? 'AI' : 'Google Search'}</span>}
          <time className="mf tag" dateTime={new Date(m.ts).toISOString()}>{when(m.ts)}</time>
        </p>
        {m.items ? <Digest m={m} /> : m.text ? (
          <div className="md" dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <p className="thinking mf" role="status"><span className="sq now" />Searching the web</p>
        )}
        {!m.pending && !m.items && <Sources sources={m.sources} />}
        {!m.pending && m.items && !m.items.some((it) => it.links?.length) && <Sources sources={m.sources} />}
        {!m.pending && <SearchSuggestions html={m.searchHtml} />}
      </div>
    </article>
  );
}

export default memo(Message);
