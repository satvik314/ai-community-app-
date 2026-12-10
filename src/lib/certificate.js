// Draws the workshop certificate as a PNG, in the dither-v1 look: near-white page, navy type, squares at one corner.
const W = 1600;
const H = 1130;
const CELL = 24;

function rand(i, j) {
  let x = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0;
  return ((x ^ (x >>> 16)) & 0xffffff) / 0x1000000;
}

function wrap(ctx, text, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export async function drawCertificate({ name, workshop, build, date }) {
  try {
    await Promise.all([document.fonts.load('700 96px Geist'), document.fonts.load('500 22px "Geist Mono"')]);
  } catch {
    /* fall back to system fonts */
  }
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#FCFCFD';
  ctx.fillRect(0, 0, W, H);

  // squares gathered at the top right corner, thinning out
  const cols = 22;
  const rows = 16;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const d = Math.hypot(i / cols, j / rows);
      if (rand(i, j) > 0.95 - d * 1.15) continue;
      const pick = rand(i + 91, j + 17);
      const tone = rand(i + 7, j + 53);
      ctx.fillStyle = pick < 0.26 ? '#2B50E8' : pick < 0.3 ? '#E8A912' : pick < 0.33 ? '#2F9A6A' : pick < 0.36 ? '#E2553A' : tone < 0.5 ? '#E6E8ED' : '#D9DCE3';
      ctx.fillRect(W - (i + 1) * CELL, j * CELL, CELL - 2, CELL - 2);
    }
  }

  const X = 120;
  // logo mark and name
  ctx.fillStyle = '#2B50E8';
  ctx.save();
  ctx.translate(X, 118);
  ctx.scale(5, 5);
  ctx.fill(new Path2D('M0 0h3v1h1v1h1v1h1v2H5v1H4v1H3v1H0V6h1V5h1V3H1V2H0zm5 0h1v1H5zm1 1h1v1H6zm1 1h1v1H7zm0 3h1v1H7zM6 6h1v1H6zM5 7h1v1H5z'));
  ctx.restore();
  ctx.fillStyle = '#0B1533';
  ctx.font = '600 30px Geist, system-ui, sans-serif';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Build Fast with AI', X + 58, 150);

  const mono = (text, y, colour = '#4A5878') => {
    ctx.font = '500 22px "Geist Mono", ui-monospace, monospace';
    ctx.fillStyle = colour;
    try {
      ctx.letterSpacing = '2.4px';
    } catch {
      /* older browsers */
    }
    ctx.fillText(text.toUpperCase(), X, y);
    try {
      ctx.letterSpacing = '0px';
    } catch {
      /* older browsers */
    }
  };

  mono('Workshop certificate', 330, '#2B50E8');
  ctx.fillStyle = '#0B1533';
  ctx.font = '700 104px Geist, system-ui, sans-serif';
  let y = 450;
  for (const line of wrap(ctx, name, W - X * 2 - 240)) {
    ctx.fillText(line, X, y);
    y += 108;
  }
  ctx.font = '400 34px Geist, system-ui, sans-serif';
  ctx.fillStyle = '#4A5878';
  y += 6;
  ctx.fillText('attended the workshop and shipped the build', X, y);
  ctx.fillStyle = '#0B1533';
  ctx.font = '600 44px Geist, system-ui, sans-serif';
  y += 76;
  for (const line of wrap(ctx, workshop, W - X * 2)) {
    ctx.fillText(line, X, y);
    y += 54;
  }
  ctx.font = '400 30px Geist, system-ui, sans-serif';
  ctx.fillStyle = '#4A5878';
  for (const line of wrap(ctx, `Build: ${build}`, W - X * 2)) {
    y += 14;
    ctx.fillText(line, X, y + 26);
    y += 30;
  }

  ctx.fillStyle = '#E2E5EB';
  ctx.fillRect(X, H - 190, W - X * 2, 2);
  mono(date, H - 120);
  ctx.font = '600 28px Geist, system-ui, sans-serif';
  ctx.fillStyle = '#0B1533';
  ctx.textAlign = 'right';
  ctx.fillText('Satvik Paramkusham', W - X, H - 128);
  ctx.font = '400 22px Geist, system-ui, sans-serif';
  ctx.fillStyle = '#4A5878';
  ctx.fillText('Founder, Build Fast with AI', W - X, H - 92);
  ctx.textAlign = 'left';
  return c;
}

export async function downloadCertificate(details) {
  const canvas = await drawCertificate(details);
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `build-fast-with-ai-certificate-${details.id}.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// A calendar file is the reminder that still works when the app is closed.
export function downloadCalendar(w) {
  const stamp = (t) => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Build Fast with AI//Community//EN', 'BEGIN:VEVENT',
    `UID:${w.id}@buildfastwithai`, `DTSTAMP:${stamp(Date.now())}`, `DTSTART:${stamp(w.start)}`, `DTEND:${stamp(w.end)}`,
    `SUMMARY:Build Fast with AI workshop: ${w.title}`,
    `DESCRIPTION:${w.about} Open the workshop room in the app for the joining link.`,
    w.joinUrl ? `URL:${w.joinUrl}` : '',
    'BEGIN:VALARM', 'TRIGGER:-PT30M', 'ACTION:DISPLAY', 'DESCRIPTION:Workshop starts in 30 minutes', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].filter(Boolean).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = `${w.id}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
