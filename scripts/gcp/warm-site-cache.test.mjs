// node --test scripts/gcp/warm-site-cache.test.mjs (PM-919)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cannotHit, isHit, pageAssets, parseArgs, sitemapPaths } from './warm-site-cache.mjs';

const BASE = 'https://stedio.io';

test('sitemap: only addresses on the site itself, as paths, once each', () => {
  const xml = `<urlset><url><loc>https://stedio.io/en</loc></url><url><loc> https://stedio.io/he/privacy </loc></url>
    <url><loc>https://stedio.io/en</loc></url><url><loc>https://app.stedio.io/en/signin</loc></url><url><loc>nonsense</loc></url></urlset>`;
  assert.deepEqual(sitemapPaths(xml, BASE), ['/en', '/he/privacy']);
});

test("a page's hashed files and versioned pictures are warmed; other files and other hosts are not", () => {
  const html = `<script src="/_next/static/chunks/a1.js"></script><link rel="stylesheet" href="/_next/static/css/b2.css">
    <img src="/site/hero.webp?v=abc123" srcSet="/site/hero-768.webp?v=d4 768w, /site/hero.webp?v=abc123 1536w">
    <img src="/site/plain.webp"><a href="/en/works-with">x</a><script src="https://www.googletagmanager.com/gtag/js"></script>
    <meta property="og:image" content="https://stedio.io/og.png?v=e5&amp;x=1">`;
  assert.deepEqual(pageAssets(html, BASE), [
    '/_next/static/chunks/a1.js',
    '/_next/static/css/b2.css',
    '/og.png?v=e5&x=1',
    '/site/hero-768.webp?v=d4',
    '/site/hero.webp?v=abc123',
  ]);
});

test('HIT counting, and when another pass cannot help', () => {
  assert.equal(isHit('HIT'), true);
  assert.equal(isHit(' hit '), true);
  assert.equal(isHit('MISS'), false);
  assert.equal(cannotHit([{ cf: 'BYPASS' }, { cf: 'dynamic' }]), true);
  assert.equal(cannotHit([{ cf: 'BYPASS' }, { cf: 'MISS' }]), false);
  assert.equal(cannotHit([]), false);
});

test('arguments are kept in a safe range', () => {
  const o = parseArgs(['--base', 'https://stedio.io/', '--concurrency', '99', '--max-passes', '0']);
  assert.equal(o.base, 'https://stedio.io');
  assert.equal(o.concurrency, 16);
  assert.equal(o.maxPasses, 6);
  assert.equal(parseArgs([]).dryRun, false);
});
