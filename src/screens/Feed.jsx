import { useEffect, useMemo, useRef, useState } from 'react';
import { Avatar, Picture, SearchSuggestions } from '../components/Marks.jsx';
import { Header, go } from '../components/Parts.jsx';
import { WORKSHOPS, workshop } from '../data/workshops.js';
import { memberColour } from '../lib/avatar.js';
import { withCitations } from '../lib/gemini.js';
import { renderMarkdown } from '../lib/markdown.js';
import { loadVideo, saveVideo } from '../lib/media.js';

const when = (ts) => new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

function Video({ id }) {
  const [url, setUrl] = useState('');
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let made = '';
    loadVideo(id).then((blob) => {
      if (!blob) return setMissing(true);
      made = URL.createObjectURL(blob);
      setUrl(made);
    }).catch(() => setMissing(true));
    return () => made && URL.revokeObjectURL(made);
  }, [id]);
  if (missing) return <p className="muted small">The video is no longer on this device.</p>;
  return url ? <video className="clip" src={url} controls playsInline preload="metadata" /> : <div className="clip ph" />;
}

function Review({ review }) {
  const html = useMemo(() => (review?.text ? renderMarkdown(withCitations(review.text, review.cites, review.sources)) : ''), [review]);
  if (!review) return null;
  return (
    <div className="review">
      <p className="mf tag">Review from the assistant</p>
      {review.pending && <p className="thinking mf" role="status"><span className="sq now" />Reading your build</p>}
      {review.error && <p className="muted small">{review.error}</p>}
      {html && <div className="md" dangerouslySetInnerHTML={{ __html: html }} />}
      <SearchSuggestions html={review.searchHtml} />
    </div>
  );
}

export function Feed({ app }) {
  const { posts, settings } = app;
  return (
    <>
      <Header title="Builds" />
      <div className="scroll feed">
        {posts.length === 0 && (
          <div className="empty">
            <Picture plate="bubbles" size="96x66" width={192} label="Speech bubbles" />
            <p>Nothing posted yet. After a workshop, build the one thing from its room, record a one minute video of it working, and post it here.</p>
          </div>
        )}
        {posts.map((p) => {
          const w = workshop(p.wid);
          return (
            <article className="msg" key={p.id}>
              <Avatar name={p.author} colour={memberColour(p.author)} />
              <div className="msg-main">
                <p className="msg-head">
                  <span className="who">{p.author}</span>
                  <span className="mf tag">{w ? w.title : 'Build'}</span>
                  <span className="mf tag">{when(p.ts)}</span>
                </p>
                <p className="post-text">{p.text}</p>
                {p.videoId && <Video id={p.videoId} />}
                {p.link && <p className="post-link"><a href={p.link} target="_blank" rel="noopener noreferrer">{p.link.replace(/^https?:\/\//, '')}</a></p>}
                <Review review={p.review} />
                <p className="post-actions">
                  {settings.apiKey && !p.review?.pending && (
                    <button type="button" className="textbtn" onClick={() => app.reviewPost(p, w)}>{p.review ? 'Review it again' : 'Get a review'}</button>
                  )}
                  <button type="button" className="textbtn quiet" onClick={() => { if (window.confirm('Delete this build from your device?')) app.removePost(p.id); }}>Delete</button>
                </p>
              </div>
            </article>
          );
        })}
      </div>
      <div className="bar">
        <a className="btn sm" href="#/post">Post my build</a>
      </div>
    </>
  );
}

const MAX_VIDEO = 300 * 1024 * 1024;

export function Compose({ app, wid }) {
  const [text, setText] = useState('');
  const [link, setLink] = useState('');
  const [pick, setPick] = useState(wid || '');
  const [video, setVideo] = useState(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const shoot = useRef(null);
  const choose = useRef(null);

  useEffect(() => {
    if (!video) return setPreview('');
    const url = URL.createObjectURL(video);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [video]);

  const take = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!f.type.startsWith('video/')) return setError('That file is not a video.');
    if (f.size > MAX_VIDEO) return setError('That video is over 300 MB. Record a shorter one.');
    setError('');
    setVideo(f);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!text.trim() || saving) return;
    setSaving(true);
    let videoId;
    try {
      if (video) {
        videoId = `v${Date.now().toString(36)}`;
        await saveVideo(videoId, video);
      }
    } catch {
      setSaving(false);
      return setError('The video could not be saved on this device. Free some space, or post without it.');
    }
    let url = link.trim();
    if (url && !/^https?:\/\//i.test(url)) url = `https://${url}`;
    const post = app.addPost({ text: text.trim(), link: url, wid: pick, videoId });
    if (app.settings.apiKey) app.reviewPost(post, workshop(pick));
    go('/feed');
  };

  const rooms = WORKSHOPS.filter((w) => app.regs[w.id]);
  return (
    <>
      <Header title="Post my build" back="#/feed" backLabel="Builds" />
      <form className="scroll form" onSubmit={submit}>
        {rooms.length > 0 && (
          <label className="field">
            <span className="mono">Workshop</span>
            <select value={pick} onChange={(e) => setPick(e.target.value)}>
              <option value="">Not from a workshop</option>
              {rooms.map((w) => <option key={w.id} value={w.id}>{w.title}</option>)}
            </select>
          </label>
        )}
        <label className="field">
          <span className="mono">What you built</span>
          <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="What it does, what you used, and where it still gets things wrong" required />
        </label>

        <div className="field">
          <span className="mono">Video of it working</span>
          {preview ? (
            <>
              <video className="clip" src={preview} controls playsInline />
              <p className="hint"><button type="button" className="textbtn" onClick={() => setVideo(null)}>Remove the video</button></p>
            </>
          ) : (
            <div className="shoot">
              <button type="button" className="outline" onClick={() => shoot.current.click()}>Record a video</button>
              <button type="button" className="textbtn" onClick={() => choose.current.click()}>Choose one from this device</button>
            </div>
          )}
          <input ref={shoot} type="file" accept="video/*" capture="environment" hidden onChange={take} />
          <input ref={choose} type="file" accept="video/*" hidden onChange={take} />
          <p className="hint">About one minute. Show the build doing its job, and say what you would fix next.</p>
        </div>

        <label className="field">
          <span className="mono">Link</span>
          <input value={link} onChange={(e) => setLink(e.target.value)} inputMode="url" autoCapitalize="none" placeholder="Repo, notebook or live demo" />
        </label>
        {error && <p className="status" role="alert"><span className="sq bad" />{error}</p>}
        <button className="btn submit" type="submit" disabled={!text.trim() || saving}>Post my build</button>
        <p className="hint">Posting your build for a workshop unlocks its certificate.{app.settings.apiKey ? ' The assistant reviews what you wrote.' : ''}</p>
      </form>
    </>
  );
}
