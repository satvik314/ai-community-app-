# Build Fast with AI community app

A mobile-first community app built around the workshop journey: save a seat, join live, get the recording, build one thing, post it, get the certificate. Built with Vite and React, styled with the dither-v1 design system.

## Run it

```bash
npm install
npm run dev
```

Open it at phone width. A Gemini API key ([Google AI Studio](https://aistudio.google.com/apikey)) is optional: it runs the assistant, the build reviews and the daily news.

## The journey

| Step | In the app | Drop it goes after |
|---|---|---|
| Register | Saving a seat puts the member in that workshop's room, with a calendar reminder | 55 of 100 who register and never attend |
| Attend | The joining link is the room's one blue button when the session is live | |
| Recording | Lands in the same room after the session, for attendees and for people who only come for the recording | |
| Build | The room gives one thing to build, with steps. The member posts it to Builds, with a video recorded on the phone | 39 of 100 who go quiet after the recording |
| Certificate | Unlocks when the build is posted | |

Asking questions in a room is free. Mentioning `@ai` gets an answer from Gemini with Grounding with Google Search.

## Where things are

| File | What it holds |
|---|---|
| `src/data/workshops.js` | **Sample** workshops and the news topics. Replace with the real calendar. |
| `src/lib/journey.js` | The steps of the journey and the one thing to do next. |
| `src/screens/` | Today, the workshop room, builds, news, profile. |
| `src/lib/gemini.js`, `src/lib/news.js` | Gemini streaming, the `google_search` tool, citations, the daily digest. |
| `src/lib/media.js` | Build videos, stored in IndexedDB on the device. |
| `src/lib/certificate.js` | The certificate PNG and the calendar file. |

## Limits

There is no server yet. Seats, questions, builds and videos are stored on the member's device, so members do not see each other's posts, and reminders are a calendar file instead of push notifications.
