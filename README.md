# Build Fast with AI community

A community app with channels, daily AI news and an assistant that searches the web before it answers. Built with Vite and React, styled with the dither-v1 design system.

## Run it

```bash
npm install
npm run dev
```

Enter a name and a Gemini API key ([get one from Google AI Studio](https://aistudio.google.com/apikey)). The key can also be added later in settings.

## What it does

- **Daily news channels.** `#model-releases`, `#agentic-frameworks` and `#ai-coding-tools` each get one digest a day, written by Gemini with Grounding with Google Search. Every item links to the sources the search returned.
- **Assistant with web search.** Every message in `#ask-ai` and in the news channels gets a grounded answer with numbered citations. In `#general` and `#show-and-tell`, mention `@ai`.
- **Your own key.** The key and all messages stay in this browser's `localStorage`. The key is sent only to `generativelanguage.googleapis.com`.

## Where things are

| File | What it holds |
|---|---|
| `src/lib/channels.js` | The channel list and each news channel's topic. Add a channel here. |
| `src/lib/gemini.js` | Streaming calls to the Gemini API, the `google_search` tool, citations. |
| `src/lib/news.js` | The daily digest prompt and how sources are attached to each item. |
| `src/lib/storage.js` | `localStorage` and the default model. |
| `src/styles/base.css`, `src/lib/dither-engine.js`, `public/plates/` | The dither-v1 design system files. |

## Limits

There is no server. Messages are stored per browser, so members do not see each other's posts yet, and the daily digest is fetched the first time the app is opened each day instead of on a schedule.
