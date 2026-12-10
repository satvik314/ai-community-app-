import { GLYPHS } from './glyphs.js';

const TABS = [
  { id: 'today', label: 'Today', glyph: 'home' },
  { id: 'feed', label: 'Builds', glyph: 'talk' },
  { id: 'news', label: 'News', glyph: 'page' },
  { id: 'me', label: 'Profile', glyph: 'person' },
];

export function Glyph({ name, size = 22 }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 8 8" style={{ width: size, height: size, flex: 'none' }}>
      <path fill="currentColor" d={GLYPHS[name]} />
    </svg>
  );
}

export default function TabBar({ current, dots = {} }) {
  return (
    <nav aria-label="Sections" className="tabbar">
      {TABS.map((t) => (
        <a key={t.id} className="tab" href={`#/${t.id}`} aria-current={current === t.id ? 'page' : undefined}>
          <span className="tab-glyph">
            <Glyph name={t.glyph} />
            {dots[t.id] && <i className="sq done" />}
          </span>
          <span className="mf">{t.label}</span>
        </a>
      ))}
    </nav>
  );
}
