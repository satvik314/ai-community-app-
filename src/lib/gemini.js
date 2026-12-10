// Gemini API over plain fetch, straight from the browser with the member's own key.
// Grounding with Google Search is the built-in `google_search` tool.
const BASE = 'https://generativelanguage.googleapis.com/v1beta';

export class GeminiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

function friendly(status, raw) {
  if (status === 400 && /API key not valid|API_KEY_INVALID/i.test(raw)) return 'That Gemini API key is not valid. Check it in settings.';
  if (status === 401 || status === 403) return 'The Gemini API refused this key. Check it in settings.';
  if (status === 404) return 'That model is not available for this key. Pick another model in settings.';
  if (status === 429) return 'The Gemini API rate limit or quota was reached. Wait a minute and try again.';
  if (status >= 500) return 'The Gemini API is having trouble right now. Try again in a moment.';
  return raw || `The Gemini API returned an error (${status}).`;
}

async function fail(res) {
  let raw = '';
  try {
    raw = (await res.json())?.error?.message || '';
  } catch {
    /* not JSON */
  }
  throw new GeminiError(friendly(res.status, raw), res.status);
}

// Models this key can use for text. Also the cheapest way to test a key.
export async function listModels(apiKey) {
  const res = await fetch(`${BASE}/models?pageSize=200`, { headers: { 'x-goog-api-key': apiKey } });
  if (!res.ok) await fail(res);
  const data = await res.json();
  return (data.models || [])
    .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
    .map((m) => m.name.replace(/^models\//, ''))
    .filter((id) => /^gemini-/.test(id) && !/(tts|image|embedding|audio|live|robotics|computer-use)/.test(id))
    .sort()
    .reverse();
}

// Streams one grounded answer. onText gets the full text so far.
// Resolves to { text, grounding } where grounding is the merged groundingMetadata.
export async function streamAnswer({ apiKey, model, system, contents, search = true, signal, onText }) {
  const body = { contents };
  if (system) body.system_instruction = { parts: [{ text: system }] };
  if (search) body.tools = [{ google_search: {} }];

  const res = await fetch(`${BASE}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
    method: 'POST',
    headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) await fail(res);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let text = '';
  let grounding = null;
  let blocked = '';

  const take = (line) => {
    if (!line.startsWith('data:')) return;
    const payload = line.slice(5).trim();
    if (!payload || payload === '[DONE]') return;
    let chunk;
    try {
      chunk = JSON.parse(payload);
    } catch {
      return;
    }
    if (chunk.error) throw new GeminiError(friendly(chunk.error.code, chunk.error.message), chunk.error.code);
    if (chunk.promptFeedback?.blockReason) blocked = chunk.promptFeedback.blockReason;
    const cand = chunk.candidates?.[0];
    if (!cand) return;
    for (const part of cand.content?.parts || []) {
      if (part.text && !part.thought) text += part.text;
    }
    if (cand.groundingMetadata) grounding = { ...(grounding || {}), ...cand.groundingMetadata };
    if (onText) onText(text);
  };

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop();
    for (const line of lines) take(line);
  }
  if (buffer) take(buffer);

  if (!text && blocked) throw new GeminiError(`The model declined to answer (${blocked}).`);
  if (!text) throw new GeminiError('The model returned an empty answer. Try again.');
  return { text, grounding };
}

// --- grounding helpers ---

// groundingSupports give segment offsets in UTF-8 bytes. Map a byte offset to a JS string index.
function byteToIndex(text) {
  const map = [];
  let bytes = 0;
  for (let i = 0; i < text.length; ) {
    const cp = text.codePointAt(i);
    const len = cp > 0xffff ? 2 : 1;
    map.push([bytes, i]);
    bytes += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
    i += len;
  }
  map.push([bytes, text.length]);
  return (b) => {
    let lo = 0;
    let hi = map.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (map[mid][0] < b) lo = mid + 1;
      else hi = mid;
    }
    return map[lo][1];
  };
}

// Turns groundingMetadata into what the app stores with a message.
export function readGrounding(text, grounding) {
  if (!grounding) return { sources: [], cites: [], queries: [], searchHtml: '' };
  const sources = (grounding.groundingChunks || []).map((c) => ({
    title: c.web?.title || 'Source',
    uri: c.web?.uri || '',
  }));
  const toIndex = byteToIndex(text);
  const cites = (grounding.groundingSupports || [])
    .filter((s) => s.segment && (s.groundingChunkIndices || []).length)
    .map((s) => ({
      start: toIndex(s.segment.startIndex || 0),
      end: toIndex(s.segment.endIndex || 0),
      ids: s.groundingChunkIndices.filter((i) => sources[i]?.uri),
    }))
    .filter((c) => c.ids.length);
  return {
    sources,
    cites,
    queries: grounding.webSearchQueries || [],
    searchHtml: grounding.searchEntryPoint?.renderedContent || '',
  };
}

// Inserts [n] citation links after each supported segment. Works on the raw markdown.
export function withCitations(text, cites, sources) {
  if (!cites?.length) return text;
  let out = text;
  const sorted = [...cites].sort((a, b) => b.end - a.end);
  for (const c of sorted) {
    if (c.end > out.length) continue;
    const marks = [...new Set(c.ids)]
      .slice(0, 3)
      .map((i) => `[${i + 1}](${sources[i].uri} "${String(sources[i].title).replace(/"/g, '')}")`)
      .join('');
    out = `${out.slice(0, c.end)} ${marks}${out.slice(c.end)}`;
  }
  return out;
}
