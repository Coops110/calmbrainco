/**
 * Fails the build if any em-dash (U+2014) reaches the built site.
 *
 * Chris's standing rule (2026-12-05): never an em-dash, anywhere on the site.
 * One-page fixes kept letting them back in, so this checks every text file in
 * dist/ (HTML, JS, CSS, XML, TXT, MD, SVG, JSON) after every build, local or
 * Cloudflare. A hit lists the file and the surrounding text, and the build
 * fails, so the old version stays live until the source is fixed. Fix the
 * source with a colon, comma, full stop or brackets; never loosen this check.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname, extname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
// Every form that renders as an em-dash: the character itself, the JS/JSON
// escape, and the HTML entities.
const FORMS = [String.fromCharCode(0x2014), '\\u2014', '\\u{2014}', '&mdash;', '&#8212;', '&#x2014;'];
const TEXT_EXT = new Set(['.html', '.js', '.mjs', '.css', '.xml', '.txt', '.md', '.svg', '.json', '.webmanifest']);

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (TEXT_EXT.has(extname(name).toLowerCase()) || name === '_headers' || name === '_redirects') yield p;
  }
}

const hits = [];
// pagefind/ is the search library's own generated bundle (third-party code,
// regenerated every build). Its only hit is a developer console message that
// no reader ever sees, and it cannot be edited at source. Everything else is
// checked.
const SKIP_DIRS = ['pagefind'];

for (const file of walk(DIST)) {
  if (SKIP_DIRS.includes(relative(DIST, file).split(/[\\/]/)[0])) continue;
  const text = readFileSync(file, 'utf8');
  for (const form of FORMS) {
    let i = text.toLowerCase().indexOf(form);
    while (i !== -1) {
      hits.push(`${relative(DIST, file)}: ...${text.slice(Math.max(0, i - 50), i + 50).replace(/\s+/g, ' ')}...`);
      i = text.toLowerCase().indexOf(form, i + 1);
    }
  }
}

if (hits.length) {
  console.error(`[check-no-emdash] FAILED: ${hits.length} em-dash(es) in dist/. Fix the source (colon, comma, full stop or brackets):`);
  for (const h of hits.slice(0, 50)) console.error('  ' + h);
  if (hits.length > 50) console.error(`  ...and ${hits.length - 50} more`);
  process.exit(1);
}
console.log('[check-no-emdash] OK: no em-dashes in dist/.');
