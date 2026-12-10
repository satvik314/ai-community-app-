import { countdown, stageOf, whenText } from '../data/workshops.js';

// Where one member is in one workshop's journey: seat, live session, recording, build, certificate.
export function journey(w, reg, post) {
  const stage = stageOf(w, reg?.preview);
  let current;
  if (!reg) current = 'seat';
  else if (stage !== 'after') current = 'live';
  else if (!reg.watched && !post) current = 'recording';
  else if (!post) current = 'build';
  else current = 'certificate';

  const state = (id, done) => (done ? 'done' : current === id ? 'now' : 'next');
  const over = stage === 'after';
  const steps = [
    { id: 'seat', label: 'Save your seat', sub: reg ? 'Seat saved' : whenText(w), state: state('seat', !!reg) },
    {
      id: 'live',
      label: 'Join the live session',
      sub: over ? (reg?.attended ? 'You joined live' : 'The session is over') : stage === 'live' ? 'Live now' : `${countdown(w) || 'Starting'} · ${whenText(w)}`,
      state: state('live', !!reg && over),
    },
    { id: 'recording', label: 'Watch the recording', sub: over ? (reg?.watched ? 'Watched' : 'Ready for you') : 'Lands here after the session', state: state('recording', !!reg?.watched || (over && !!post)) },
    { id: 'build', label: 'Build one thing', sub: over ? w.build.title : 'Your build lands here after the session', state: state('build', !!post) },
    { id: 'certificate', label: 'Get your certificate', sub: post ? 'Earned' : 'Unlocks when you post your build', state: post ? 'done' : 'next' },
  ];

  // The one thing to do next, shown in the blue block.
  let action;
  if (current === 'seat') {
    action = over
      ? { kind: 'seat', eyebrow: 'Recording', sub: 'The session is over. The recording, the kit and the build are in the room.', cta: 'Get the recording' }
      : stage === 'live'
        ? { kind: 'join', eyebrow: 'Free workshop · Live now', sub: whenText(w), cta: 'Join the session' }
        : { kind: 'seat', eyebrow: 'Free workshop · Live', sub: whenText(w), cta: 'Save my seat' };
  } else if (current === 'live') {
    action = stage === 'live'
      ? { kind: 'join', eyebrow: 'Live now', sub: 'The session has started.', cta: 'Join the session' }
      : { kind: 'calendar', eyebrow: `Seat saved · ${countdown(w)}`, sub: whenText(w), cta: 'Add to my calendar' };
  } else if (current === 'recording') {
    action = { kind: 'recording', eyebrow: 'Recording is ready', sub: reg.attended ? 'Watch any part again.' : 'You missed the live session. Watch it in full.', cta: 'Watch the recording' };
  } else if (current === 'build') {
    action = { kind: 'build', eyebrow: `Your build · ${w.build.time}`, title: w.build.title, sub: 'Build it, record a one minute video, post it.', cta: 'Post my build' };
  } else {
    action = { kind: 'certificate', eyebrow: 'Certificate earned', sub: 'You attended and shipped the build.', cta: 'Save my certificate' };
  }
  return { stage, current, steps, action: { title: w.title, ...action } };
}

// Is something waiting for the member in this workshop?
export const waiting = (j, reg) => !!reg && j.current !== 'certificate' && !(j.current === 'live' && j.stage === 'before');
