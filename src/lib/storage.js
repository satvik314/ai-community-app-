// Everything lives in this browser. Nothing is sent anywhere except the Gemini API.
const K = {
  settings: 'bfwai.settings',
  chats: 'bfwai.chats',
  regs: 'bfwai.regs',
  posts: 'bfwai.posts',
  digests: 'bfwai.digests',
};
const MAX_PER_CHAT = 150;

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

// chat key (a workshop id or a news topic id) -> messages
export const loadChats = () => get(K.chats, {});
export function saveChats(all) {
  const trimmed = {};
  for (const id of Object.keys(all)) trimmed[id] = all[id].filter((m) => !m.pending).slice(-MAX_PER_CHAT);
  set(K.chats, trimmed);
}

// workshop id -> { at, attended, watched, poll, preview }
export const loadRegs = () => get(K.regs, {});
export const saveRegs = (r) => set(K.regs, r);

export const loadPosts = () => get(K.posts, []);
export const savePosts = (p) => set(K.posts, p.map((x) => ({ ...x, review: x.review?.pending ? undefined : x.review })));

// news topic id -> 'YYYY-MM-DD' of the last digest
export const loadDigests = () => get(K.digests, {});
export const saveDigests = (d) => set(K.digests, d);

export function clearAll() {
  for (const key of Object.values(K)) localStorage.removeItem(key);
  localStorage.removeItem('bfwai.demoBase');
  try {
    indexedDB.deleteDatabase('bfwai-media');
  } catch {
    /* nothing to delete */
  }
}

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
