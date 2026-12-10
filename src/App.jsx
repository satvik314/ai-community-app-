import { useEffect, useRef, useState } from 'react';
import bfwaiEngine from './lib/dither-engine.js';
import { useApp } from './lib/useApp.js';
import { journey, waiting } from './lib/journey.js';
import { today } from './lib/storage.js';
import { NEWS_TOPICS, WORKSHOPS, workshop } from './data/workshops.js';
import TabBar from './components/TabBar.jsx';
import Welcome from './components/Welcome.jsx';
import Today from './screens/Today.jsx';
import Room from './screens/Room.jsx';
import { Compose, Feed } from './screens/Feed.jsx';
import News from './screens/News.jsx';
import Profile from './screens/Profile.jsx';

const PLATES = Object.fromEntries(['people', 'bubbles', 'sheets', 'console'].map((p) => [p, [`/plates/${p}.png`]]));
const parse = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);

export default function App() {
  const app = useApp();
  const [route, setRoute] = useState(parse);
  const rootRef = useRef(null);

  // The dither engine draws every canvas under the root, including ones added later.
  useEffect(() => {
    const engine = bfwaiEngine(rootRef.current, { plates: PLATES });
    return () => engine.stop();
  }, []);
  useEffect(() => {
    const onHash = () => setRoute(parse());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const { settings, regs, posts, chats } = app;
  if (!settings.joined) {
    return (
      <div className="bf" data-bf-root ref={rootRef}>
        <div className="phone">
          <Welcome onJoin={({ name, apiKey }) => app.setSettings((s) => ({ ...s, name, apiKey, joined: true }))} />
        </div>
      </div>
    );
  }

  const [section = 'today', a, b] = route;
  const w = section === 'room' || section === 'post' ? workshop(a) : null;
  let screen;
  let tab = section;
  if (section === 'room' && w) { screen = <Room key={w.id} app={app} w={w} tab={b} />; tab = 'today'; }
  else if (section === 'feed') screen = <Feed app={app} />;
  else if (section === 'post') { screen = <Compose app={app} wid={w?.id} />; tab = 'feed'; }
  else if (section === 'news') screen = <News app={app} topicId={a} />;
  else if (section === 'me') screen = <Profile app={app} />;
  else { screen = <Today app={app} />; tab = 'today'; }

  // Blue squares on the tab bar: something is waiting in a room, or today's news is in and unopened.
  const dots = {
    today: tab !== 'today' && WORKSHOPS.some((x) => waiting(journey(x, regs[x.id], posts.find((p) => p.wid === x.id)), regs[x.id])),
    news: tab !== 'news' && NEWS_TOPICS.some((t) => (chats[t.id] || []).some((m) => m.role === 'news' && m.date === today())) && sessionStorage.getItem('bfwai.newsSeen') !== today(),
  };
  if (tab === 'news') sessionStorage.setItem('bfwai.newsSeen', today());

  return (
    <div className="bf" data-bf-root ref={rootRef}>
      <div className={`phone ${section === 'room' || section === 'post' ? 'sub' : ''}`}>
        <canvas className="corner" data-bf-dither="corner" data-bf-right data-bf-fixed data-bf-pitch="12" data-bf-seed="9" data-bf-depth="1" data-bf-blue="0.7" data-bf-bluemax="0.85" aria-hidden="true" />
        <main className="screen">{screen}</main>
        <TabBar current={tab} dots={dots} />
      </div>
    </div>
  );
}
