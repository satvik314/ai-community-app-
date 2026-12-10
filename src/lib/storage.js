// Everything lives in this browser's localStorage. Nothing is sent anywhere except the Gemini API.
const K = { settings: 'bfwai.settings', messages: 'bfwai.messages', read: 'bfwai.read', digests: 'bfwai.digests' };
const MAX_PER_CHANNEL = 150;

function get(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v ?? fallback;
  } catch {
    return fallback;
  }
}
function set(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: the app keeps working in memory */
  }
}

export const DEFAULT_MODEL = 'gemini-3.8-flash';
export const loadSettings = () => ({ name: '', apiKey: '', model: DEFAULT_MODEL, joined: false, ...get(K.settings, {}) });
export const saveSettings = (s) => set(K.settings, s);

export const loadMessages = () => get(K.messages, {});
export function saveMessages(all) {
  const trimmed = {};
  for (const id of Object.keys(all)) trimmed[id] = all[id].filter((m) => !m.pending).slice(-MAX_PER_CHANNEL);
  set(K.messages, trimmed);
}

export const loadRead = () => get(K.read, {});
export const saveRead = (r) => set(K.read, r);

// channel id -> 'YYYY-MM-DD' of the last digest posted there
export const loadDigests = () => get(K.digests, {});
export const saveDigests = (d) => set(K.digests, d);

export function clearAll() {
  for (const key of Object.values(K)) localStorage.removeItem(key);
}

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
