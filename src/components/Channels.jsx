import { CHANNELS, GROUPS } from '../lib/channels.js';
import { memberColour } from '../lib/avatar.js';
import { Avatar, Logo } from './Marks.jsx';

// Desktop: a sidebar. Unread is a blue square, read is a grey one.
export function Sidebar({ activeId, unread, onPick, settings, onSettings }) {
  return (
    <aside className="side">
      <div className="side-top"><Logo /></div>
      <nav aria-label="Channels" className="side-nav">
        {GROUPS.map((g) => (
          <div key={g}>
            <p className="mono side-group">{g}</p>
            {CHANNELS.filter((c) => c.group === g).map((c) => (
              <button key={c.id} type="button" className="chan" aria-current={c.id === activeId ? 'page' : undefined} onClick={() => onPick(c.id)}>
                <span className={`sq ${unread[c.id] ? 'done' : 'next'}`} />
                <span className="chan-name"><span className="hash">#</span>{c.id}</span>
                {unread[c.id] && <span className="sr">unread</span>}
              </button>
            ))}
          </div>
        ))}
      </nav>
      <div className="side-me">
        <Avatar name={settings.name} colour={memberColour(settings.name)} size={30} />
        <span className="me-name">{settings.name}</span>
        <button type="button" className="textbtn" onClick={onSettings}>Settings</button>
      </div>
    </aside>
  );
}

// Phone: a row of chips under the title.
export function Chips({ activeId, unread, onPick, onSettings }) {
  return (
    <nav aria-label="Channels" className="chips">
      {CHANNELS.map((c) => (
        <button key={c.id} type="button" className="chip" aria-current={c.id === activeId ? 'page' : undefined} onClick={() => onPick(c.id)}>
          {unread[c.id] && <span className="sq done" />}
          #{c.id}
        </button>
      ))}
      <button type="button" className="chip plain" onClick={onSettings}>Settings</button>
    </nav>
  );
}
