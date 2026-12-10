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
      <canvas
        className="welcome-corner"
        data-bf-dither="corner"
        data-bf-right
        data-bf-seed="5"
        data-bf-depth="0.95"
        aria-hidden="true"
      />
      <header className="welcome-top"><Logo /></header>
      <main className="welcome-main">
        <Picture plate="people" label="Three figures standing together" />
        <Eyebrow>Community</Eyebrow>
        <h1 className="h1 welcome-h1"><CapB rest="uild" /> with the community</h1>
        <p className="lede welcome-lede">
          Daily AI news in channels, and an assistant that searches the web before it answers. It runs on your own Gemini API key.
        </p>
        <form className="welcome-form" onSubmit={submit}>
          <label className="field">
            <span className="mono">Your name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" required maxLength={40} />
          </label>
          <label className="field">
            <span className="mono">Gemini API key</span>
            <input value={apiKey} onChange={(e) => setApiKey(e.target.value)} type="password" autoComplete="off" spellCheck="false" placeholder="You can add it later in settings" />
          </label>
          <p className="hint">
            The key stays in this browser and is sent only to the Gemini API.{' '}
            <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Get a key from Google AI Studio</a>
          </p>
          <button className="btn" type="submit">Enter the community</button>
        </form>
      </main>
    </div>
  );
}
