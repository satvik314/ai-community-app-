import { useEffect, useRef, useState } from 'react';

const PLACEHOLDER = {
  news: "Ask about today's news",
  ai: 'Ask anything. The assistant searches the web first',
  chat: 'Share what you built, or mention @ai',
};

export default function Composer({ channel, busy, onSend }) {
  const [text, setText] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [text]);

  const send = () => {
    const t = text.trim();
    if (!t || busy) return;
    onSend(t);
    setText('');
  };

  return (
    <form className="composer" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <label htmlFor="say" className="sr">Write a message in {channel.id}</label>
      <textarea
        id="say"
        ref={ref}
        rows={1}
        value={text}
        placeholder={PLACEHOLDER[channel.kind]}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            send();
          }
        }}
      />
      <button className="btn sm" type="submit" disabled={!text.trim() || busy}>{channel.kind === 'chat' ? 'Post' : 'Ask'}</button>
    </form>
  );
}
