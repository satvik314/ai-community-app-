import { streamAnswer, readGrounding } from './gemini.js';

const longDate = () => new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

function prompt(channel) {
  return `Today is ${longDate()}. Use Google Search to find the most important news from the last 48 hours about ${channel.topic}.

If the last 48 hours were quiet, go back up to 7 days, and never include anything older than that. Prefer primary sources: official blogs, release notes, GitHub releases, papers. Skip rumours, opinion pieces and anything you cannot confirm from search results.

Return only a JSON array with 4 to 6 items, newest first, with no text before or after it. Each item:
{"headline": "plain headline, under 12 words", "summary": "what happened, 1 or 2 sentences with the concrete details (names, versions, numbers)", "why": "one sentence on why a developer building with AI should care", "date": "YYYY-MM-DD"}

Write in plain language. No hype words, no emoji, no markdown inside the strings.`;
}

function parseItems(text) {
  const start = text.indexOf('[');
  const end = text.lastIndexOf(']');
  if (start < 0 || end <= start) return null;
  try {
    const arr = JSON.parse(text.slice(start, end + 1));
    if (!Array.isArray(arr)) return null;
    const items = arr
      .filter((x) => x && typeof x.headline === 'string' && typeof x.summary === 'string')
      .map((x) => ({
        headline: x.headline.trim(),
        summary: x.summary.trim(),
        why: typeof x.why === 'string' ? x.why.trim() : '',
        date: typeof x.date === 'string' ? x.date.trim() : '',
      }));
    return items.length ? items : null;
  } catch {
    return null;
  }
}

// Attach real source links to each item: a grounding support belongs to an item
// when its text segment falls inside that item's stretch of the raw answer.
function attachSources(items, text, cites, sources) {
  const starts = [];
  let from = 0;
  for (const item of items) {
    const probe = JSON.stringify(item.headline).slice(1, -1);
    const at = text.indexOf(probe, from);
    starts.push(at);
    if (at >= 0) from = at + probe.length;
  }
  return items.map((item, i) => {
    const lo = starts[i];
    if (lo < 0) return { ...item, links: [] };
    let hi = text.length;
    for (let j = i + 1; j < starts.length; j++) if (starts[j] >= 0) { hi = starts[j]; break; }
    const ids = new Set();
    for (const c of cites) if (c.end > lo && c.end <= hi + 2) c.ids.forEach((id) => ids.add(id));
    return { ...item, links: [...ids].slice(0, 3).map((id) => sources[id]) };
  });
}

// One grounded call. Resolves to the fields of a digest message.
export async function fetchDigest({ apiKey, model, channel, signal }) {
  const { text, grounding } = await streamAnswer({
    apiKey,
    model,
    signal,
    system:
      'You are the news desk of the Build Fast with AI community. You report recent, verifiable AI news for developers, and you only report what your search results support.',
    contents: [{ role: 'user', parts: [{ text: prompt(channel) }] }],
  });
  const g = readGrounding(text, grounding);
  const items = parseItems(text);
  if (!items) {
    // The model did not return JSON: keep its answer as an ordinary grounded message.
    return { text, sources: g.sources, cites: g.cites, searchHtml: g.searchHtml };
  }
  return { items: attachSources(items, text, g.cites, g.sources), sources: g.sources, searchHtml: g.searchHtml };
}

// The digest as plain text, so follow-up questions in the channel have it as context.
export function digestAsText(m) {
  if (!m.items) return m.text || '';
  return m.items.map((it, i) => `${i + 1}. ${it.headline} (${it.date}): ${it.summary}`).join('\n');
}
