// The square avatar: a 3 by 3 mark, mirrored left to right, always the same for the same name.
// Same rule as the design system's scripts/avatar.py.
const MEMBER = ['#E8A912', '#2F9A6A', '#E2553A'];

export function face(name) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.codePointAt(0)) & 0xffffff;
  let bits = [0, 1, 2, 3, 4, 5].map((k) => (h >> k) & 1);
  if (bits.reduce((a, b) => a + b, 0) < 3) bits = bits.map((b) => 1 - b);
  return [0, 1, 2].flatMap((r) => [bits[2 * r], bits[2 * r + 1], bits[2 * r]]);
}

export function memberColour(name) {
  let h = 0;
  for (const ch of name) h = (h * 17 + ch.codePointAt(0)) & 0xffff;
  return MEMBER[h % MEMBER.length];
}
