import { Chevron, Eyebrow } from './Marks.jsx';

export const go = (path) => { location.hash = path; };

// Screen header: the pixel chevron and the screen name, or a back link and a title.
export function Header({ title, back, backLabel, children }) {
  return (
    <header className="head">
      {back ? (
        <a className="back mf" href={back}>&larr; {backLabel}</a>
      ) : null}
      <div className="head-title">
        {!back && <Chevron />}
        <h1 className={back ? 'small' : ''}>{title}</h1>
      </div>
      {children}
    </header>
  );
}

// The one blue block of a screen: the thing to do next. Its lower edge dissolves into squares.
export function ActionBlock({ action, onAct, picture, note, seed = 5 }) {
  return (
    <section className="act">
      <div className="act-blue">
        <Eyebrow>{action.eyebrow}</Eyebrow>
        <h2>{action.title}</h2>
        <p className="act-sub">{action.sub}</p>
        <div className="act-row">
          <div className="act-cta">
            <button type="button" className="btn sm white nw" onClick={onAct}>{action.cta}</button>
          </div>
          {picture && (
            <canvas data-bf-dither="statue" data-bf-plate={picture.plate} data-bf-size="112x76" data-bf-ink="#FFFFFF" data-bf-gamma="0.8" role="img" aria-label={picture.label} className="act-pic" />
          )}
        </div>
        {note && <p className="act-note" role="status">{note}</p>}
      </div>
      <canvas data-bf-dither="canopy" data-bf-edge data-bf-fixed data-bf-pitch="12" data-bf-seed={seed} data-bf-depth="0.7" data-bf-lean="0.9" data-bf-top="1.3" data-bf-blue="0.92" data-bf-bluemax="0.97" data-bf-cmin="0.3" data-bf-cmax="1" aria-hidden="true" className="act-edge" />
    </section>
  );
}

export function SectionLabel({ children }) {
  return <p className="mono sec-label">{children}</p>;
}

// A plain list row with a state square.
export function Row({ href, onClick, state = 'next', label, title, sub, right }) {
  const body = (
    <>
      <span className={`sq ${state}`} />
      <span className="row-main">
        {label && <span className="mf row-label">{label}</span>}
        <span className="row-title">{title}</span>
        {sub && <span className="row-sub">{sub}</span>}
      </span>
      {right && <span className="row-right mf">{right}</span>}
    </>
  );
  if (href) return <a className="row lrow" href={href}>{body}</a>;
  if (onClick) return <button type="button" className="row lrow" onClick={onClick}>{body}</button>;
  return <div className="lrow">{body}</div>;
}
