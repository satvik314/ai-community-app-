import { useEffect, useRef } from 'react';
import { face } from '../lib/avatar.js';

const CHEV = 'M0 0h3v1h1v1h1v1h1v2H5v1H4v1H3v1H0V6h1V5h1V3H1V2H0zm5 0h1v1H5zm1 1h1v1H6zm1 1h1v1H7zm0 3h1v1H7zM6 6h1v1H6zM5 7h1v1H5z';
const HEART = 'M10 0h10v10h-10zM0 10h10v10h-10zM20 10h10v10h-10zM10 20h10v10h-10zM30 20h10v10h-10zM50 20h10v10h-10zM0 30h10v10h-10zM20 30h10v10h-10zM10 40h10v10h-10z';
const GLYPH_B = ['XXXXX.', 'XX..XX', 'XX..XX', 'XXXXX.', 'XX..XX', 'XX..XX', 'XXXXX.'];

export function Chevron({ size = 26 }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 8 8" style={{ width: size, height: size, flex: 'none' }}>
      <path fill="#2B50E8" d={CHEV} />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="logo">
      <svg aria-hidden="true" viewBox="0 0 8 8"><path d={CHEV} /></svg>
      Build Fast with AI
    </span>
  );
}

export function Eyebrow({ children }) {
  return (
    <p className="eyebrow">
      <svg aria-hidden="true" viewBox="0 0 60 50"><path d={HEART} /></svg>
      {children}
    </p>
  );
}

// The square capital B, glued to the rest of its word.
export function CapB({ rest }) {
  const d = GLYPH_B.flatMap((row, y) =>
    [...row].map((c, x) => (c === 'X' ? `M${(x * 10 + 0.6).toFixed(1)} ${(y * 10 + 0.6).toFixed(1)}h8.8v8.8h-8.8z` : '')),
  ).join('');
  return (
    <span className="cap">
      <svg role="img" aria-label="B" viewBox="0 0 60 70"><path d={d} /></svg>
      {rest}
    </span>
  );
}

export function Avatar({ name, colour = '#2B50E8', size = 36 }) {
  return (
    <span className="avatar" aria-hidden="true" style={{ width: size, height: size }}>
      {face(name).map((on, i) => (
        <i key={i} style={{ background: on ? colour : '#E6E8ED' }} />
      ))}
    </span>
  );
}

// A free picture from a plate, 2px pixels.
export function Picture({ plate, label, size = '160x109', width = 320 }) {
  return (
    <canvas
      data-bf-tri
      data-bf-dither="statue"
      data-bf-plate={plate}
      data-bf-size={size}
      data-bf-ink="#2B50E8"
      data-bf-gamma="0.8"
      role="img"
      aria-label={label}
      style={{ display: 'block', width, aspectRatio: size.replace('x', ' / '), flex: 'none' }}
    />
  );
}

// Google's Search Suggestions, shown as provided (required when grounding with Google Search).
// Their markup carries its own styles, so it goes in a shadow root.
export function SearchSuggestions({ html }) {
  const ref = useRef(null);
  useEffect(() => {
    const host = ref.current;
    if (!host || !html) return;
    const root = host.shadowRoot || host.attachShadow({ mode: 'open' });
    root.innerHTML = html;
    root.querySelectorAll('a').forEach((a) => {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    });
  }, [html]);
  if (!html) return null;
  return <div className="gsearch" ref={ref} />;
}
