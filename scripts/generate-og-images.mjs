// Generates one 1200x630 PNG per page into public/og/ before `astro build`
// runs (HANDOFF.md problem #6: the live site has one portrait 850x1100
// og-default.png for every page). Hand-built SVG + @resvg/resvg-js rather
// than satori. The site's variable woff2 files can't be loaded by resvg, so
// scripts/fonts holds static TTF cuts of the same font (Instrument Sans, OFL).
// System fonts are switched off, so the images come out identical on any
// machine, including Cloudflare's build servers.
import { Resvg } from '@resvg/resvg-js';
import { mkdir, writeFile, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'public', 'og');

const FONT = 'Instrument Sans';
const fontDir = path.join(__dirname, 'fonts');
const fontOptions = {
  loadSystemFonts: false,
  fontFiles: ['Medium', 'SemiBold', 'Bold'].map((w) => path.join(fontDir, `InstrumentSans-${w}.ttf`)),
  defaultFontFamily: FONT,
};

const COLORS = {
  cream: '#FAF6EE',
  ink: '#3F5750',
  inkSoft: '#5A6B65',
  sage: '#5C7A70',
  sageDeep: '#48615A',
  sand: '#EFE9DC',
};

function escapeXml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

const W = 1200;
const H = 630;
const LEFT = 96;
const MAX_TEXT_WIDTH = W - LEFT * 2;
const MAX_LINES = 3;
const TITLE_SIZES = [72, 68, 64, 60, 56, 52, 48];

// Real rendered width of a line of title text, in pixels.
function textWidth(text, fontSize) {
  const svg = `<svg width="4000" height="200" xmlns="http://www.w3.org/2000/svg"><text x="0" y="120" font-family="${FONT}" font-size="${fontSize}" font-weight="700">${escapeXml(text)}</text></svg>`;
  const box = new Resvg(svg, { font: fontOptions }).getBBox();
  if (!box || !box.width) throw new Error(`Could not measure "${text}": is ${fontDir} missing its fonts?`);
  return box.x + box.width;
}

// Every way to split the words into exactly `count` lines.
function splits(words, count) {
  if (count === 1) return [[words.join(' ')]];
  const out = [];
  for (let i = 1; i <= words.length - count + 1; i++) {
    for (const rest of splits(words.slice(i), count - 1)) out.push([words.slice(0, i).join(' '), ...rest]);
  }
  return out;
}

// Largest size at which the whole title fits, on as few lines as possible,
// broken where the lines come out most even. Never drops words: a title that
// can't fit stops the build instead.
function fitTitle(title) {
  const words = title.split(/\s+/);
  const widths = new Map();
  const width = (line) => {
    if (!widths.has(line)) widths.set(line, textWidth(line, 100) / 100);
    return widths.get(line);
  };
  const widest = (lines) => Math.max(...lines.map(width));
  const best = [];
  for (let count = 1; count <= Math.min(MAX_LINES, words.length); count++) {
    best.push(splits(words, count).reduce((a, b) => (widest(b) < widest(a) ? b : a)));
  }
  for (const size of TITLE_SIZES) {
    const lines = best.find((candidate) => widest(candidate) * size <= MAX_TEXT_WIDTH);
    if (lines) return { lines, size };
  }
  throw new Error(`Title too long for a share image: "${title}"`);
}

function card({ eyebrow, title, caption }) {
  const { lines, size: titleFontSize } = fitTitle(title);
  const lineHeight = titleFontSize * 1.14;
  // The label and title are stacked as one block and centred together in the
  // space under the logo, so the label can never touch the title.
  const labelSize = 24;
  const labelGap = 30;
  const capHeight = 0.7;
  const labelHeight = eyebrow ? labelSize * capHeight + labelGap : 0;
  const blockHeight = labelHeight + titleFontSize * capHeight + (lines.length - 1) * lineHeight;
  const areaTop = 180;
  const areaBottom = caption ? 510 : 570;
  const blockTop = (areaTop + areaBottom - blockHeight) / 2;
  const labelY = blockTop + labelSize * capHeight;
  const titleStartY = blockTop + labelHeight + titleFontSize * capHeight;

  const titleTspans = lines
    .map((line, i) => `<tspan x="${LEFT}" y="${titleStartY + i * lineHeight}">${escapeXml(line)}</tspan>`)
    .join('');

  return `
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${W}" height="${H}" fill="${COLORS.cream}" />
  <rect x="0" y="0" width="${W}" height="${H}" fill="${COLORS.sand}" opacity="0.55" />
  <rect x="24" y="24" width="${W - 48}" height="${H - 48}" fill="${COLORS.cream}" rx="18" />

  <circle cx="120" cy="120" r="28" fill="${COLORS.sage}" />
  <circle cx="120" cy="120" r="16" fill="${COLORS.cream}" />
  <circle cx="120" cy="120" r="7" fill="${COLORS.sage}" />
  <text x="164" y="130" font-family="${FONT}" font-size="30" font-weight="700" fill="${COLORS.ink}">Calm Brain Co</text>

  ${eyebrow ? `<text x="${LEFT}" y="${labelY}" font-family="${FONT}" font-size="${labelSize}" font-weight="600" letter-spacing="2" fill="${COLORS.inkSoft}">${escapeXml(eyebrow.toUpperCase())}</text>` : ''}

  <text font-family="${FONT}" font-size="${titleFontSize}" font-weight="700" fill="${COLORS.ink}">${titleTspans}</text>

  ${caption ? `<text x="${LEFT}" y="${H - 72}" font-family="${FONT}" font-size="26" font-weight="500" fill="${COLORS.sageDeep}">${escapeXml(caption)}</text>` : ''}
</svg>`;
}

async function renderCard(name, opts) {
  const svg = card(opts);
  const resvg = new Resvg(svg, {
    font: fontOptions,
    background: COLORS.cream,
  });
  const png = resvg.render().asPng();
  await writeFile(path.join(outDir, `${name}.png`), png);
  console.log(`og/${name}.png`);
}

async function main() {
  await mkdir(outDir, { recursive: true });

  await renderCard('default', { title: 'Printable planners for ADHD brains', caption: 'calmbrainco.pages.dev' });
  await renderCard('home', { title: 'Plan the day you actually have.', caption: 'Printable planners for ADHD brains' });
  await renderCard('shop', { eyebrow: 'Shop', title: 'Printable ADHD planners, instant PDF', caption: 'Every planner $3.99, undated, US Letter and A4' });
  await renderCard('budget-planner', { eyebrow: 'Planner', title: 'ADHD-Friendly Budget Planner', caption: '9 pages, $3.99, undated PDF' });
  await renderCard('adhd-home-reset-planner', { eyebrow: 'Planner', title: 'ADHD Home Reset Planner', caption: '11 pages, $3.99, undated PDF' });
  await renderCard('adhd-student-planner', { eyebrow: 'Planner', title: 'ADHD Student Planner', caption: '10 pages, $3.99, undated PDF' });
  await renderCard('adhd-work-focus-planner', { eyebrow: 'Planner', title: 'ADHD Work and Focus Planner', caption: '10 pages, $3.99, undated PDF' });
  await renderCard('adhd-family-household-planner', { eyebrow: 'Planner', title: 'ADHD Family and Household Planner', caption: '10 pages, $3.99, undated PDF' });
  await renderCard('holiday-gift-budget-tracker', { eyebrow: 'Digital', title: 'Holiday Gift & Budget Tracker', caption: 'Instant PDF download, $3.99' });
  await renderCard('new-year-no-resolutions', { eyebrow: 'Digital', title: 'New Year, No Resolutions', caption: 'Instant PDF download, $3.99' });
  await renderCard('blog', { eyebrow: 'Blog', title: 'Planning guides for ADHD brains' });

  const blogDir = path.join(root, 'src', 'content', 'blog');
  const files = (await readdir(blogDir)).filter((f) => f.endsWith('.md'));
  for (const file of files) {
    const slug = file.replace(/\.md$/, '');
    const raw = await readFile(path.join(blogDir, file), 'utf-8');
    const titleMatch = raw.match(/title:\s*"(.*?)"/);
    const title = titleMatch ? titleMatch[1] : slug;
    await renderCard(`blog-${slug}`, { eyebrow: 'Blog', title });
  }

}

await main();
