import { useEffect, useState } from 'react';
import { Avatar } from '../components/Marks.jsx';
import { Header, Row, SectionLabel } from '../components/Parts.jsx';
import { WORKSHOPS } from '../data/workshops.js';
import { memberColour } from '../lib/avatar.js';
import { downloadCertificate } from '../lib/certificate.js';
import { listModels } from '../lib/gemini.js';
import { DEFAULT_MODEL, clearAll } from '../lib/storage.js';

export default function Profile({ app }) {
  const { settings, setSettings, posts } = app;
  const [name, setName] = useState(settings.name);
  const [apiKey, setApiKey] = useState(settings.apiKey);
  const [model, setModel] = useState(settings.model || DEFAULT_MODEL);
  const [models, setModels] = useState([]);
  const [check, setCheck] = useState({ state: 'idle', text: '' });
  const [saved, setSaved] = useState(false);

  const test = async (key = apiKey) => {
    if (!key.trim()) return;
    setCheck({ state: 'busy', text: 'Checking the key' });
    try {
      const list = await listModels(key.trim());
      setModels(list);
      setCheck({ state: 'ok', text: `The key works. ${list.length} models available.` });
    } catch (e) {
      setCheck({ state: 'bad', text: e.message || 'Could not reach the Gemini API.' });
    }
  };
  useEffect(() => {
    if (settings.apiKey) test(settings.apiKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const options = [...new Set([model, DEFAULT_MODEL, ...models])].filter(Boolean);
  const save = (e) => {
    e.preventDefault();
    setSettings((s) => ({ ...s, name: name.trim() || s.name, apiKey: apiKey.trim(), model: model.trim() || DEFAULT_MODEL }));
    setSaved(true);
  };
  const earned = WORKSHOPS.map((w) => ({ w, post: posts.find((p) => p.wid === w.id) })).filter((x) => x.post);

  return (
    <>
      <Header title="Profile" />
      <div className="scroll">
        <div className="me">
          <Avatar name={settings.name} colour={memberColour(settings.name)} size={48} />
          <div>
            <p className="me-name">{settings.name}</p>
            <p className="mf tag">{posts.length} build{posts.length === 1 ? '' : 's'} · {earned.length} certificate{earned.length === 1 ? '' : 's'}</p>
          </div>
        </div>

        <section aria-label="Certificates">
          <SectionLabel>Certificates</SectionLabel>
          {earned.length === 0 && <div className="block"><p className="muted">Post the build from a workshop to earn its certificate.</p></div>}
          {earned.map(({ w, post }) => (
            <Row key={w.id} state="done" label="Workshop" title={w.title} sub="Save the certificate"
              onClick={() => downloadCertificate({ id: w.id, name: settings.name, workshop: w.title, build: w.build.title, date: new Date(post.ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) })} />
          ))}
        </section>

        <SectionLabel>Assistant and news</SectionLabel>
        <form className="form flush" onSubmit={save} onChange={() => setSaved(false)}>
          <label className="field">
            <span className="mono">Your name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required />
          </label>
          <label className="field">
            <span className="mono">Gemini API key</span>
            <input value={apiKey} onChange={(e) => { setApiKey(e.target.value); setCheck({ state: 'idle', text: '' }); }} type="password" autoComplete="off" spellCheck="false" />
          </label>
          <p className="hint">
            Stored on this device only, and sent only to the Gemini API.{' '}
            <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Get a key from Google AI Studio</a>
            {' · '}
            <button type="button" className="textbtn" onClick={() => test()} disabled={!apiKey.trim() || check.state === 'busy'}>Check the key</button>
          </p>
          {check.text && (
            <p className="status" role="status"><span className={`sq ${check.state === 'ok' ? 'done' : check.state === 'bad' ? 'bad' : 'next'}`} />{check.text}</p>
          )}
          <label className="field">
            <span className="mono">Model</span>
            <select value={model} onChange={(e) => setModel(e.target.value)}>
              {options.map((id) => <option key={id} value={id}>{id}</option>)}
            </select>
          </label>
          <p className="hint">The assistant and the daily news use Grounding with Google Search.</p>
          <button className="btn submit" type="submit">{saved ? 'Saved' : 'Save my settings'}</button>
        </form>

        <p className="danger-zone">
          <button type="button" className="textbtn quiet" onClick={() => { if (window.confirm('Delete your name, key, builds, videos and messages from this device?')) { clearAll(); location.hash = ''; location.reload(); } }}>Delete everything on this device</button>
        </p>
      </div>
    </>
  );
}
