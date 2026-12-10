import { useEffect, useRef, useState } from 'react';
import { listModels } from '../lib/gemini.js';
import { DEFAULT_MODEL } from '../lib/storage.js';

export default function Settings({ settings, onSave, onClose, onClear }) {
  const ref = useRef(null);
  const [name, setName] = useState(settings.name);
  const [apiKey, setApiKey] = useState(settings.apiKey);
  const [model, setModel] = useState(settings.model || DEFAULT_MODEL);
  const [models, setModels] = useState([]);
  const [check, setCheck] = useState({ state: 'idle', text: '' });

  useEffect(() => {
    ref.current?.showModal();
  }, []);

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
    onSave({ name: name.trim() || settings.name, apiKey: apiKey.trim(), model: model.trim() || DEFAULT_MODEL });
  };

  return (
    <dialog className="sheet" ref={ref} onClose={onClose} aria-labelledby="settings-title">
      <form onSubmit={save}>
        <h2 id="settings-title" className="h3">Settings</h2>
        <label className="field">
          <span className="mono">Your name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required />
        </label>
        <label className="field">
          <span className="mono">Gemini API key</span>
          <input value={apiKey} onChange={(e) => { setApiKey(e.target.value); setCheck({ state: 'idle', text: '' }); }} type="password" autoComplete="off" spellCheck="false" />
        </label>
        <p className="hint">
          Stored in this browser only, and sent only to the Gemini API.{' '}
          <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Get a key from Google AI Studio</a>
          {' · '}
          <button type="button" className="textbtn" onClick={() => test()} disabled={!apiKey.trim() || check.state === 'busy'}>Check the key</button>
        </p>
        {check.text && (
          <p className="status" role="status">
            <span className={`sq ${check.state === 'ok' ? 'done' : check.state === 'bad' ? 'bad' : 'next'}`} />
            {check.text}
          </p>
        )}
        <label className="field">
          <span className="mono">Model</span>
          <select value={model} onChange={(e) => setModel(e.target.value)}>
            {options.map((id) => <option key={id} value={id}>{id}</option>)}
          </select>
        </label>
        <p className="hint">Answers and daily news use Grounding with Google Search. Check the key to list every model it can use.</p>
        <div className="sheet-actions">
          <button className="btn sm" type="submit">Save settings</button>
          <button type="button" className="textbtn" onClick={() => ref.current?.close()}>Cancel</button>
          <button type="button" className="textbtn danger" onClick={() => { if (window.confirm('Delete your name, key and every message stored in this browser?')) onClear(); }}>Delete local data</button>
        </div>
      </form>
    </dialog>
  );
}
