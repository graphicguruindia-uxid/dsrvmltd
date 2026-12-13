#!/usr/bin/env node
/**
 * DSRVM Ltd site static checks (zero dependencies).
 * Run: node scripts/check-site.mjs  (or npm test)
 *
 * Verifies:
 *   - CNAME is exactly the canonical domain (no embedded credentials)
 *   - no plaintext "password" in committed site files
 *   - robots.txt points at sitemap.xml
 *   - sitemap.xml parses; every <loc> maps to an existing file and, for anchors,
 *     to a real element id in that page
 *   - every local href/src in every page resolves to an existing file
 *   - every inline JSON-LD block parses as JSON
  *   - the HR Automation offer is present on the site
 *   - Cloudflare Pages deploy files present (_headers, wrangler.toml)
 *   - contact form wiring intact (fields, EmailJS SDK, _headers CSP allows EmailJS)
 *   - CDN SRI pins match the expected digests for pinned versions (offline)
 */
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DOMAIN = 'dsrvmltd.co.uk';
const CANONICAL = `www.${DOMAIN}`;

const read = (p) => readFileSync(p, 'utf8');
const htmlFiles = readdirSync(ROOT).filter((f) => f.endsWith('.html'));
const assets = readdirSync(ROOT).filter((f) => !f.endsWith('.html'));

const failures = [];
const check = (label, fn) => {
  try {
    fn();
    console.log(`  ok  ${label}`);
  } catch (err) {
    failures.push(`${label}: ${err.message}`);
    console.error(`FAIL  ${label}: ${err.message}`);
  }
};

// CDN pins: url -> expected sha384 digest (verified against live CDN 2026-12-13, GRA-34).
// If a CDN file changes content, update here deliberately — never delete the pin silently.
const CDN_SRI_PINS = [
  ['https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css', 'sha384-QWTKZyjpPEjISv5WaRU9OFeRpok6YctnYmDr5pNlyT2bRjXh0JMhjY6hW+ALEwIH'],
  ['https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js', 'sha384-YvpcrYf0tY3lHB60NNkmXc5s9fDVZLESaAA55NDzOxhy9GkcIdslK1eN7N6jIeHz'],
  ['https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js', 'sha384-SALc35EccAf6RzGw4iNsyj7kTPr33K7RoGzYu+7heZhT8s0GZouafRiCg1qy44AS'],
  ['https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css', 'sha384-PPIZEGYM1v8zp5Py7UjFb79S58UeqCL9pYVnVPURKEqvioPROaVAJKKLzvH2rDnI'],
];

console.log('DSRVM site static checks');

// 1. CNAME
check('CNAME is canonical domain only', () => {
  const cname = read(join(ROOT, 'CNAME')).trim();
  assert.strictEqual(cname, DOMAIN, `expected "${DOMAIN}", got "${cname}"`);
});

// 2. no embedded credentials
check('no plaintext password in tracked site files', () => {
  const scanned = ['CNAME', 'robots.txt', 'sitemap.xml', 'BingSiteAuth.xml', ...htmlFiles];
  for (const f of scanned) {
    const t = read(join(ROOT, f));
    assert.ok(!/password/i.test(t), `${f} contains "password"`);
  }
});

// 3. robots.txt -> sitemap
check('robots.txt references sitemap.xml', () => {
  const robots = read(join(ROOT, 'robots.txt'));
  assert.ok(/Sitemap:\s*https:\/\/www\.dsrvmltd\.co\.uk\/sitemap\.xml/.test(robots), 'missing Sitemap line');
});

// 4. sitemap
const sitemapLocs = (() => {
  const sm = read(join(ROOT, 'sitemap.xml'));
  assert.ok(sm.trim().startsWith('<?xml'), 'sitemap.xml is not XML');
  return [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
})();
check(`sitemap.xml parses and lists ${sitemapLocs.length} URLs`, () => {
  assert.ok(sitemapLocs.length >= 10, 'sitemap has too few URLs');
  for (const loc of sitemapLocs) {
    assert.ok(loc.startsWith(`https://${CANONICAL}/`), `unexpected host: ${loc}`);
    const rel = loc.replace(`https://${CANONICAL}/`, '');
    const [file, anchor] = rel.split('#');
    const target = file === '' ? 'index.html' : file;
    assert.ok(existsSync(join(ROOT, target)), `sitemap target missing: ${rel}`);
    if (anchor) {
      const pageHtml = read(join(ROOT, target));
      assert.ok(new RegExp(`id=["']${anchor}["']`).test(pageHtml), `anchor #${anchor} not found in ${target}`);
    }
  }
});

// 5. local links and assets
const pageAnchors = new Map(htmlFiles.map((f) => [f, [...read(join(ROOT, f)).matchAll(/id=["']([^"']+)["']/g)].map((m) => m[1])]));
check('every local href/src resolves to an existing file', () => {
  for (const f of htmlFiles) {
    const html = read(join(ROOT, f));
    const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
    for (const ref of refs) {
      if (/^(https?:|mailto:|tel:|data:|javascript:|#|\/\/)/.test(ref)) continue;
      const [pathPart, anchor] = ref.split('#');
      if (!pathPart) {
        assert.ok(pageAnchors.get(f).includes(anchor), `${f}: unresolved anchor #${anchor}`);
        continue;
      }
      const file = pathPart.replace(/^\//, '');
      assert.ok(existsSync(join(ROOT, file)), `${f}: missing target "${ref}"`);
    }
  }
});

// 6. JSON-LD parses
check('inline JSON-LD blocks parse', () => {
  for (const f of htmlFiles) {
    const html = read(join(ROOT, f));
    const blocks = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/g)];
    for (const [, body] of blocks) {
      if (!body.trim()) continue;
      assert.ok(JSON.parse(body), `${f}: invalid JSON-LD`);
    }
    assert.ok(blocks.length >= 1, `${f}: no JSON-LD found`);
  }
});

// 7. HR Automation offer present
check('HR Automation offer is present', () => {
  const services = read(join(ROOT, 'services.html'));
  assert.ok(/id="hr-automation"/.test(services), 'services.html missing #hr-automation section');
  assert.ok(/HR Automation/.test(services), 'services.html missing HR Automation mention');
  const index = read(join(ROOT, 'index.html'));
  assert.ok(/HR Automation/.test(index), 'index.html missing HR Automation mention');
  assert.ok(sitemapLocs.some((l) => l.includes('#hr-automation')), 'sitemap missing #hr-automation');
});

// 8. contact form wiring (GRA-34): every name contact.js relies on must exist,
//    the EmailJS SDK script must load, and _headers CSP must allow the EmailJS API.
check('contact form wiring intact', () => {
  const contact = read(join(ROOT, 'contact.html'));
  const contactJs = read(join(ROOT, 'js/contact.js'));
  assert.ok(/<form[^>]*id="contactForm"/.test(contact), 'contact.html missing #contactForm');
  for (const name of ['firstName', 'lastName', 'email', 'company', 'phone', 'service', 'budget', 'message', 'howFound', 'gdprConsent', 'marketingConsent']) {
    assert.ok(new RegExp(`name="${name}"`).test(contact), `contact.html missing form field name="${name}"`);
    assert.ok(contactJs.includes(`'${name}'`) || contactJs.includes(`"${name}"`) || contactJs.includes(name), `js/contact.js does not reference ${name}`);
  }
  assert.ok(/@emailjs\/browser@4\/dist\/email\.min\.js/.test(contact), 'contact.html missing EmailJS SDK script');
  assert.ok(/js\/contact\.js/.test(contact), 'contact.html missing js/contact.js script');
  const headers = read(join(ROOT, '_headers'));
  assert.ok(/connect-src[^;]*https:\/\/api\.emailjs\.com/.test(headers), '_headers CSP connect-src must allow https://api.emailjs.com');
});

// 9. CDN SRI pins: every pinned CDN resource must carry integrity + crossorigin,
//    the digest must match the known-good pin (catches GRA-34 wrong-hash regression),
//    and no integrity hash may appear without its pin being listed here.
check('CDN SRI pins match known-good digests', () => {
  const pinned = new Map(CDN_SRI_PINS);
  for (const f of htmlFiles) {
    const html = read(join(ROOT, f));
    for (const [, tag] of html.matchAll(/<(script|link)\b[^>]*>/gi)) void tag;
    for (const m of html.matchAll(/<[^>]*(?:src|href)="(https?:\/\/[^"]+)"[^>]*>/g)) {
      const tag = m[0];
      const url = m[1];
      if (!pinned.has(url)) continue;
      assert.ok(/integrity="sha384-[^"]+"/.test(tag), `${f}: ${url} missing integrity`);
      assert.ok(/crossorigin=/.test(tag), `${f}: ${url} missing crossorigin`);
      const actual = tag.match(/integrity="(sha384-[^"]+)"/)[1];
      assert.strictEqual(actual, pinned.get(url), `${f}: SRI mismatch for ${url}\n  pinned ${pinned.get(url)}\n  actual ${actual}`);
    }
    for (const m of html.matchAll(/integrity="(sha384-[^"]+)"/g)) {
      const url = (html.slice(Math.max(0, m.index - 200), m.index).match(/(?:src|href)="(https?:\/\/[^"]+)"/) || [])[1];
      if (url && pinned.has(url)) continue;
      assert.fail(`${f}: unmanaged SRI integrity found near ${url || 'unknown url'}: ${m[1]}`);
    }
  }
});

// 10. expected files present
check('expected deploy files present', () => {
  for (const f of ['robots.txt', 'sitemap.xml', 'CNAME', 'BingSiteAuth.xml', '_headers', 'wrangler.toml']) {
    assert.ok(existsSync(join(ROOT, f)), `missing ${f}`);
  }
});

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log(`\nAll checks passed (${htmlFiles.length} pages, ${assets.length} static files, ${sitemapLocs.length} sitemap URLs).`);
