import { useState } from 'react';
import { CapB, Eyebrow, Logo, Picture } from './Marks.jsx';

export default function Welcome({ onJoin }) {
  const [name, setName] = useState('');
  const [apiKey, setApiKey] = useState('');
  const submit = (e) => {
    e.preventDefault();
    if (name.trim()) onJoin({ name: name.trim(), apiKey: apiKey.trim() });
  };
  return (
    <div className="welcome">
      <canvas className="corner" data-bf-dither="corner" data-bf-right data-bf-fixed data-bf-pitch="12" data-bf-seed="5" data-bf-depth="1" data-bf-blue="0.7" data-bf-bluemax="0.85" aria-hidden="true" />
      <header className="welcome-top"><Logo /></header>
      <main className="welcome-main">
        <Picture plate="people" label="Three figures standing together" />
        <Eyebrow>Community</Eyebrow>
        <h1 className="h1 welcome-h1"><CapB rest="uild" /> with the community</h1>
        <p className="lede welcome-lede">
          Save your seat for a free live workshop, build one thing after it, and post what you built. With daily AI news.
        </p>
        <form className="welcome-form" onSubmit={submit}>
          <label className="field">
            <span className="mono">Your name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" required maxLength={40} />
          </label>
          <label className="field">
            <span className="mono">Gemini API key</span>
            <input value={apiKey} onChange={(e) => setApiKey(e.target.value)} type="password" autoComplete="off" spellCheck="false" placeholder="Optional. You can add it later" />
          </label>
          <p className="hint">
            The key runs the assistant and the daily news. It stays on this device and is sent only to the Gemini API.{' '}
            <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Get a key from Google AI Studio</a>
          </p>
          <button className="btn" type="submit">Enter the community</button>
        </form>
      </main>
    </div>
  );
}
