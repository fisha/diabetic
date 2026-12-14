#!/usr/bin/env node
/**
 * Warm Cloudflare's cache of the public website after a deploy (PM-919; Guy, 14 Dec 2026, after the warm-up script of
 * his other project). `stedio-gcp deploy-web` runs it right after purging the public pages, so the first visitor
 * after a deploy gets a cached page (HIT) instead of waiting for Cloud Run to start and render it.
 *
 * 1. Reads the live sitemap (every public page, English and Hebrew) and adds /llms.txt.
 * 2. GETs each page as a plain visitor would (no cookie, no RSC headers), a few at a time, and fetches again the
 *    ones that were not a HIT, until at least 95% are HITs or the passes run out.
 * 3. Fetches once every script, style and versioned picture those pages load (/_next/static/..., ?v= pictures), so
 *    they are at the edge too.
 *
 * It only reads public addresses and never fails a deploy: it prints what it found and exits 0, unless --strict.
 *
 * Usage: node scripts/gcp/warm-site-cache.mjs [--base https://stedio.io] [--concurrency 6] [--max-passes 6]
 *        [--dry-run] [--strict]
 */
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const UA = 'stedio-deploy-cache-warmer/1.0';
const ACCEPT_HTML = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';
/** Cloudflare never turns these into a HIT on another try. */
const UNCACHEABLE = new Set(['BYPASS', 'DYNAMIC']);
/** Fetched besides the sitemap's pages. robots.txt and sitemap.xml are not: they say max-age=0, must-revalidate. */
const EXTRA_PATHS = ['/llms.txt'];

export function parseArgs(argv) {
  const opts = { base: 'https://stedio.io', concurrency: 6, maxPasses: 6, hitRatio: 0.95, timeoutMs: 30_000, dryRun: false, strict: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--base') opts.base = argv[++i];
    else if (a === '--concurrency') opts.concurrency = Number(argv[++i]);
    else if (a === '--max-passes') opts.maxPasses = Number(argv[++i]);
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--strict') opts.strict = true;
  }
  opts.base = String(opts.base).replace(/\/$/, '');
  opts.concurrency = Math.max(1, Math.min(16, opts.concurrency || 6));
  opts.maxPasses = Math.max(1, Math.min(10, opts.maxPasses || 6));
  return opts;
}

/** The sitemap's addresses on `base`'s own host, as paths. */
export function sitemapPaths(xml, base) {
  const origin = new URL(base).origin;
  const out = new Set();
  for (const m of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)) {
    try {
      const u = new URL(m[1]); // a sitemap lists full addresses only
      if (u.origin === origin) out.add(u.pathname + u.search);
    } catch {
      // not an address
    }
  }
  return [...out].sort();
}

/** The same-site files a page loads that Cloudflare keeps: Next.js's hashed files and versioned pictures. */
export function pageAssets(html, base) {
  const origin = new URL(base).origin;
  const out = new Set();
  for (const m of html.matchAll(/(?:src|href|srcSet|srcset|imageSrcSet|content)="([^"]+)"/g)) {
    for (const part of m[1].split(',')) {
      const ref = part.trim().split(/\s+/)[0]?.replace(/&amp;/g, '&');
      if (!ref) continue;
      let u;
      try {
        u = new URL(ref, base);
      } catch {
        continue;
      }
      if (u.origin !== origin) continue;
      if (u.pathname.startsWith('/_next/static/') || (/\.(?:webp|png|jpe?g|avif|gif|svg|ico)$/i.test(u.pathname) && u.searchParams.has('v'))) {
        out.add(u.pathname + u.search);
      }
    }
  }
  return [...out].sort();
}

export const isHit = (cf) => String(cf || '').trim().toUpperCase() === 'HIT';

/** True when no further pass can make the remaining pages HITs. */
export const cannotHit = (rows) => rows.length > 0 && rows.every((r) => UNCACHEABLE.has(String(r.cf).toUpperCase()));

async function get(base, path, timeoutMs, wantText) {
  const started = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(base + path, { redirect: 'manual', signal: ctrl.signal, headers: { Accept: ACCEPT_HTML, 'User-Agent': UA } });
    const text = wantText ? await res.text() : (await res.arrayBuffer(), '');
    return { path, status: res.status, cf: res.headers.get('cf-cache-status') || '-', ms: Date.now() - started, text };
  } catch (err) {
    return { path, status: 0, cf: '-', ms: Date.now() - started, text: '', error: err?.message || String(err) };
  } finally {
    clearTimeout(timer);
  }
}

async function pool(items, concurrency, work) {
  const out = new Array(items.length);
  let next = 0;
  const run = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await work(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, run));
  return out;
}

const line = (r) => `  ${r.status >= 200 && r.status < 300 ? '✓' : '✗'} ${String(r.status).padStart(3)} cf=${String(r.cf).padEnd(9)} ${String(r.ms).padStart(5)}ms ${r.path}${r.error ? ` (${r.error})` : ''}`;

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  console.log(`==> warming Cloudflare's cache of ${opts.base}`);
  const map = await get(opts.base, '/sitemap.xml', opts.timeoutMs, true);
  if (map.status !== 200) {
    console.log(`==> sitemap answered ${map.status || map.error}: nothing warmed`);
    process.exit(opts.strict ? 1 : 0);
  }
  const pages = [...sitemapPaths(map.text, opts.base), ...EXTRA_PATHS];
  console.log(`==> ${pages.length} public addresses`);
  if (opts.dryRun) {
    for (const p of pages) console.log(`  ${opts.base}${p}`);
    return;
  }

  const latest = new Map();
  const assets = new Set();
  let pending = pages;
  for (let pass = 1; pass <= opts.maxPasses && pending.length; pass++) {
    const rows = await pool(pending, opts.concurrency, (p) => get(opts.base, p, opts.timeoutMs, pass === 1));
    for (const r of rows) {
      latest.set(r.path, r);
      if (r.text) for (const a of pageAssets(r.text, opts.base)) assets.add(a);
      console.log(line(r));
    }
    const all = [...latest.values()];
    const cold = all.filter((r) => !isHit(r.cf));
    console.log(`    pass ${pass}: HIT ${all.length - cold.length}/${all.length}`);
    if ((all.length - cold.length) / all.length >= opts.hitRatio || cannotHit(cold)) break;
    pending = cold.map((r) => r.path);
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  const files = [...assets];
  const fileRows = await pool(files, opts.concurrency, (p) => get(opts.base, p, opts.timeoutMs, false));
  const fileFails = fileRows.filter((r) => r.status !== 200);
  for (const r of fileFails) console.log(line(r));

  const all = [...latest.values()];
  const hits = all.filter((r) => isHit(r.cf)).length;
  const failed = all.filter((r) => r.status !== 200);
  console.log(`==> warm done: pages HIT ${hits}/${all.length}, failed ${failed.length}; files ${files.length - fileFails.length}/${files.length} fetched`);
  if (opts.strict && (failed.length || fileFails.length || hits / all.length < opts.hitRatio)) process.exit(1);
}

const self = (p) => {
  try {
    return realpathSync(p);
  } catch {
    return p;
  }
};
if (process.argv[1] && self(process.argv[1]) === self(fileURLToPath(import.meta.url))) {
  main().catch((err) => {
    console.error('cache warm crashed:', err?.stack || err);
    process.exit(0);
  });
}
