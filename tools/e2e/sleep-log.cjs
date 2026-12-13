// Manual sleep log (PM-907) end-to-end check against the test server (services/api: uvicorn tests.e2e_server:app).
// Usage: node tools/e2e/sleep-log.cjs <web export built with EXPO_PUBLIC_API_URL=http://localhost:8000> <screenshot dir>
// Start from an empty database: it signs up s@example.com.
const http = require('http'); const fs = require('fs'); const path = require('path');
const { chromium } = require('playwright');
const root = process.argv[2]; const out = process.argv[3]; fs.mkdirSync(out, { recursive: true });
const API = 'http://localhost:8000';
const types = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.ttf': 'font/ttf', '.json': 'application/json', '.jpg': 'image/jpeg' };
const results = []; const ok = (name, cond, extra = '') => { results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); };
const api = async (p, { method = 'GET', body, token } = {}) => {
  const r = await fetch(API + p, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const ANSWERS = { version: 1, consent: { service: true, training: false, at: new Date().toISOString() }, ageGate: 'adult', diabetesType: 'type1', birth: { day: '', month: '', year: '' }, units: 'mgdl', body: { height: '', heightUnit: 'cm', weight: '', weightUnit: 'kg', measured: 'today' }, rapid: [], basal: [], insulinOther: false, insulinUnknown: false, pumpOther: '', sensorOther: '', ratios: { unknown: true, periods: [], correction: '', target: '80-140' }, history: { notes: '' }, routine: { checkInTimes: [] }, companion: { avatar: 'sage', name: 'Noa', style: 'warm' }, checkIns: { frequency: 'moreAtFirst' } };
const iso = (d) => { const o = -d.getTimezoneOffset(); const p = (n) => String(Math.floor(Math.abs(n))).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:00${o >= 0 ? '+' : '-'}${p(o / 60)}:${p(o % 60)}`; };

const server = http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, 'index.html');
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
}).listen(8090, async () => {
  const base = 'http://localhost:8090';
  const browser = await chromium.launch();
  const errors = [];
  try {
    await api('/auth/sign-up', { method: 'POST', body: { email: 's@example.com', password: 'correct horse battery' } });
    const PW = 'correct horse battery';
    const tk = (await api('/auth/sign-in', { method: 'POST', body: { email: 's@example.com', password: 'correct horse battery' } })).json.access_token;
    const docs = (await api('/consent?supports=health', { token: tk })).json;
    await api('/consent/accept?supports=health', { method: 'POST', token: tk, body: { versions: Object.fromEntries(docs.documents.map((x) => [x.kind, x.version])), at: new Date().toISOString() } });
    await api('/settings', { method: 'PUT', token: tk, body: { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } }).catch(() => null);
    const at = (h, m = 0, dayOff = 0) => { const d = new Date(); d.setDate(d.getDate() - dayOff); d.setHours(h, m, 0, 0); return d; };
    // Apple Health recorded the night before last, 23:25 to 06:31.
    const items = []; let n = 0;
    const bed = at(23, 25, 2); const wake = at(6, 31, 1);
    items.push({ type: 'sleep', sample_id: `sleep-${String(n++).padStart(8, '0')}`, start: bed.toISOString(), end: wake.toISOString(), value: null, unit: null, origin: 'com.apple.health', data: { stage: 'core' } });
    { const r = await api('/health-data/samples', { method: 'POST', token: tk, body: { store: 'apple_health', items } }); ok('health night saved', r.status === 200, JSON.stringify(r.json).slice(0, 200)); }
    // The person also logged that night, 23:10 to 06:40, slept well.
    const logged = await api('/records', { method: 'POST', token: tk, body: { idempotency_key: 'sleep-old-night', kind: 'sleep', occurred_at: iso(at(6, 40, 1)), entered_at: new Date().toISOString(), source: 'manual', data: { bed: iso(at(23, 10, 2)), wake: iso(at(6, 40, 1)), rating: 'well', wakeups: 1, use_mine: false } } });
    ok('logged night saved', logged.status === 200 || logged.status === 201, JSON.stringify(logged.json).slice(0, 120));
    const oldId = logged.json && logged.json.id;
    for (const [lang, scheme] of (process.env.ONLY ? [process.env.ONLY.split(':')] : [['en', 'light'], ['he', 'dark']])) {
      await api('/profile', { method: 'PUT', token: tk, body: { locale: lang, answers: ANSWERS } });
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, locale: 'en-US', deviceScaleFactor: 2 });
      // Signed in as on the phone (the web build sends sign-in to the website).
      const signed = (await api('/auth/sign-in', { method: 'POST', body: { email: 's@example.com', password: PW } })).json;
      const stored = { refreshToken: signed.refresh_token, email: 's@example.com', hasProfile: true, access: { token: signed.access_token, until: Date.now() + 10 * 60000 } };
      await ctx.addInitScript(([st, l]) => {
        if (sessionStorage.getItem('seeded')) return;
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem('steady.session', JSON.stringify(st));
        localStorage.setItem('steady.preferences', JSON.stringify({ locale: l, takeBreak: false }));
      }, [stored, lang]);
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(e.message));
      const shot = async (name) => {
        await page.screenshot({ path: path.join(out, `${lang}-${scheme}-${name}.png`) });
        // axe-core (WCAG 2.0-2.2 A and AA rules) on each screen shot (PM-866).
        await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
        const res = await page.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
        ok(`${lang} ${scheme} ${name}: axe clean`, res.violations.length === 0, res.violations.map((v) => `${v.id} ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')}`).join(' | '));
      };
      page.setDefaultTimeout(6000);
      const he = lang === 'he';
      const T = he ? { sleep: 'שינה', save: 'שמירה', note: 'גם', use: 'להשתמש בשעות שלי', well: 'טוב' } : { sleep: 'Sleep', save: 'Save', note: 'also recorded this night', use: 'Use my times', well: 'Well' };
      await page.goto(base + '/overview'); await page.waitForTimeout(6000);
      await shot('00-after-sign-in');
      await page.goto(base + '/log'); await page.waitForTimeout(7000);
      await shot('01-log');
      ok(`${lang}: sleep tile on the log sheet`, (await page.getByRole('button', { name: T.sleep, exact: true }).count()) > 0);
      await page.getByRole('button', { name: T.sleep, exact: true }).first().click(); await page.waitForTimeout(3000);
      await shot('02-sleep-sheet');
      await page.getByRole('radio', { name: T.well, exact: true }).first().click(); await page.waitForTimeout(500);
      await shot('03-sleep-rated');
      await page.getByRole('button', { name: T.save, exact: true }).last().click(); await page.waitForTimeout(3000);
      const recs = (await api(`/records?since=${encodeURIComponent(at(0, 0, 3).toISOString())}&until=${encodeURIComponent(new Date(Date.now() + 3600e3).toISOString())}&kinds=3&kind=sleep`, { token: tk })).json || [];
      ok(`${lang}: night saved from the sheet`, recs.length >= 2, `${recs.length} sleep records`);
      const old2 = (await api(`/records?since=${encodeURIComponent(at(0, 0, 3).toISOString())}&until=${encodeURIComponent(new Date().toISOString())}&kinds=2`, { token: tk })).json || [];
      ok(`${lang}: older app (kinds=2) does not get sleep`, !old2.some((r) => r.kind === 'sleep'));
      await page.goto(base + '/journal'); await page.waitForTimeout(4000);
      await shot('04-journal');
      await page.goto(base + `/log/sleep?edit=${oldId}`); await page.waitForTimeout(4000);
      await shot('05-edit-health-night');
      ok(`${lang}: health note on an overlapping night`, (await page.getByText(T.use, { exact: true }).count()) > 0);
      const nights = (await api(`/health-data/nights?since=${encodeURIComponent(at(0, 0, 3).toISOString())}&until=${encodeURIComponent(new Date().toISOString())}`, { token: tk })).json || [];
      ok(`${lang}: health night keeps the rating`, nights.some((x) => !x.manual && x.rating === 'well'), JSON.stringify(nights).slice(0, 300));
      // Remove the night logged in this round so the next language starts the same.
      for (const r of recs.filter((r) => r.id !== oldId)) await api(`/records/${r.id}`, { method: 'DELETE', token: tk });
      await ctx.close();
    }
  } catch (e) {
    results.push('ERROR ' + e.message);
  } finally {
    results.push(...[...new Set(errors)].map((e) => 'PAGE ERROR ' + e));
    console.log(results.join('\n'));
    await browser.close(); server.close();
  }
});
