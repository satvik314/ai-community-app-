import { WORKSHOPS } from '../data/workshops.js';
import { journey, waiting } from '../lib/journey.js';
import { ActionBlock, Header, Row, SectionLabel, go } from '../components/Parts.jsx';

const LABEL = { before: 'Upcoming', live: 'Live now', after: 'Recording' };

export default function Today({ app }) {
  const { regs, posts, chats } = app;
  const rows = WORKSHOPS.map((w) => {
    const reg = regs[w.id];
    const j = journey(w, reg, posts.find((p) => p.wid === w.id));
    return { w, reg, j };
  });

  // What to put in the blue block: something live, then something waiting for you, then the next seat to save.
  const featured =
    rows.find((r) => r.j.stage === 'live') ||
    rows.find((r) => waiting(r.j, r.reg)) ||
    rows.filter((r) => r.j.stage === 'before').sort((a, b) => a.w.start - b.w.start).find((r) => !r.reg) ||
    rows.filter((r) => r.j.stage === 'before').sort((a, b) => a.w.start - b.w.start)[0] ||
    rows[0];

  const act = () => {
    if (!featured.reg) app.register(featured.w.id);
    go(`/room/${featured.w.id}`);
  };
  const action = featured.reg ? { ...featured.j.action, cta: 'Open the room' } : featured.j.action;
  const newsToday = Object.values(chats).flat().some((m) => m.role === 'news' && new Date(m.ts).toDateString() === new Date().toDateString());

  return (
    <>
      <Header title="Today" />
      <div className="scroll">
        <ActionBlock action={action} onAct={act} picture={{ plate: featured.w.plate, label: 'A laptop showing a play button' }} />
        <section aria-label="Workshops">
          <SectionLabel>Workshops</SectionLabel>
          {rows.map(({ w, reg, j }) => (
            <Row
              key={w.id}
              href={`#/room/${w.id}`}
              state={waiting(j, reg) || (reg && j.stage === 'before') ? 'done' : 'next'}
              label={LABEL[j.stage]}
              title={w.title}
              sub={reg ? j.steps.find((s) => s.id === j.current).label : j.steps[0].sub}
              right={reg ? 'In your rooms' : ''}
            />
          ))}
        </section>
        <section aria-label="In the community">
          <SectionLabel>In the community</SectionLabel>
          <Row href="#/news" state={newsToday ? 'done' : 'next'} label="AI news" title="What changed in AI today" sub="Model releases, agentic frameworks, coding tools" />
          <Row href="#/feed" state="next" label="Builds" title="What members built after a workshop" sub={posts.length ? `${posts.length} posted from this device` : 'Post yours with a one minute video'} />
        </section>
      </div>
    </>
  );
}
