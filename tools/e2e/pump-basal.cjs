// The pump's basal program in Settings > Treatment (PM-739, Guy 1 Dec 2026), end to end against the test server
// (services/api: uvicorn tests.e2e_server:app on port 8000). A Tandem link with an active profile, then a CareLink link
// with its active pattern, are put in the e2e database with psql as the syncs store them. Synthetic values only.
// Usage: PGURL=postgresql://steady:steady@localhost:5432/steady node tools/e2e/pump-basal.cjs <web export> <screenshot dir>
// Start from a database without b@example.com.
const http = require('http'); const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const root = process.argv[2]; const out = process.argv[3]; fs.mkdirSync(out, { recursive: true });
const API = 'http://localhost:8000';
const PG = process.env.PGURL || 'postgresql://steady:steady@localhost:5432/steady_e2e';
const types = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.ttf': 'font/ttf', '.json': 'application/json' };
const results = []; const ok = (name, cond, extra = '') => { results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); };
const api = async (p, { method = 'GET', body, token } = {}) => {
  const r = await fetch(API + p, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const sql = (q) => execFileSync('psql', [PG, '-tAc', q]).toString().trim();
const ANSWERS = { version: 1, consent: { service: true, training: false, at: new Date().toISOString() }, ageGate: 'adult', diabetesType: 'type1', birth: { day: '', month: '', year: '' }, units: 'mgdl', body: { height: '', heightUnit: 'cm', weight: '', weightUnit: 'kg', measured: 'today' }, rapid: [], basal: [], insulinOther: false, insulinUnknown: false, pumpOther: '', sensorOther: '', ratios: { unknown: false, periods: [{ from: '06:00', grams: '9' }], correction: '', target: '' }, history: { notes: '' }, routine: { checkInTimes: [] }, companion: { avatar: 'sage', name: 'Noa', style: 'warm' }, checkIns: { frequency: 'moreAtFirst' } };
const TANDEM = { settings: { profile: { name: 'Weekday', segments: [
  { from: '00:00', grams_per_unit: 10, correction_mgdl: 50, target_mgdl: 110, basal_u_h: 0.8 },
  { from: '04:00', grams_per_unit: 10, correction_mgdl: 50, target_mgdl: 110, basal_u_h: 0.95 },
  { from: '07:00', grams_per_unit: 8, correction_mgdl: 50, target_mgdl: 110, basal_u_h: 0.95 },
  { from: '12:00', grams_per_unit: 9, correction_mgdl: 50, target_mgdl: 110, basal_u_h: 0.85 },
  { from: '20:00', grams_per_unit: 10, correction_mgdl: 50, target_mgdl: 110, basal_u_h: 0.75 },
] } } };
const CARELINK = { status: { basal_pattern: 'PATTERN_1', basal_u_h: 0.85, smartguard: 'auto', at: new Date().toISOString() } };
const MANUAL = { status: { ...CARELINK.status, smartguard: 'manual' } };
// CareLink with its Device Settings report read (made-up values): the carb ratio and the active pattern's rates.
const REPORT = { status: CARELINK.status, settings: { carb_ratio: [{ from: '00:00', grams: 12 }, { from: '07:00', grams: 10 }, { from: '12:00', grams: 10 }], patterns: [
  { name: 'Basal 1', active: true, segments: [{ from: '00:00', u_h: 0.7 }, { from: '04:00', u_h: 0.6 }, { from: '07:00', u_h: 1.0 }, { from: '16:00', u_h: 0.9 }, { from: '22:00', u_h: 0.8 }] },
  { name: 'Basal 2', active: false, segments: [] },
] } };

const server = http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, 'index.html');
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
}).listen(8090, async () => {
  const base = 'http://localhost:8090';
  const browser = await chromium.launch();
  const errors = [];
  try {
    await api('/auth/sign-up', { method: 'POST', body: { email: 'b@example.com', password: 'correct horse battery' } });
    const tk = (await api('/auth/sign-in', { method: 'POST', body: { email: 'b@example.com', password: 'correct horse battery' } })).json.access_token;
    const uid = sql("select id from users where email = 'b@example.com'");
    sql(`update users set approved_at = now() where id = '${uid}'`);
    const docs = (await api('/consent', { token: tk })).json;
    if (docs && docs.documents) await api('/consent/accept', { method: 'POST', token: tk, body: { versions: Object.fromEntries(docs.documents.map((d) => [d.kind, d.version])), at: new Date().toISOString() } });
    const link = (kind, device) => {
      sql(`delete from device_links where user_id = '${uid}'`);
      sql(`insert into device_links (id, user_id, kind, region, sealed, status, last_sync_at, last_attempt_at, device) values (gen_random_uuid(), '${uid}', '${kind}', 'us', 'x', 'connected', now(), now(), '${JSON.stringify(device)}')`);
    };
    const runs = [['tandem', 'en', 'light'], ['tandem', 'he', 'dark'], ['carelink', 'en', 'light'], ['carelink', 'he', 'dark'], ['carelink', 'he', 'light'], ['manual', 'en', 'light'], ['manual', 'he', 'dark'], ['report', 'en', 'light'], ['report', 'he', 'dark'], ['report', 'he', 'light']];
    const KIND = { manual: 'carelink', report: 'carelink' };
    for (const [kind, lang, scheme] of runs) {
      link(KIND[kind] || kind, { tandem: TANDEM, carelink: CARELINK, manual: MANUAL, report: REPORT }[kind]);
      const prof = (await api('/profile', { method: 'PUT', token: tk, body: { locale: lang, answers: ANSWERS } })).json;
      ok(`${kind} api device_basal`, prof && prof.device_basal && prof.device_basal.source === (KIND[kind] || kind), JSON.stringify(prof && prof.device_basal));
      if (kind === 'report') ok('report api ratio and rates', prof.device_ratios && prof.device_ratios.source === 'carelink' && prof.device_basal.segments.length === 5, JSON.stringify(prof.device_ratios));
      const he = lang === 'he';
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, locale: he ? 'he-IL' : 'en-US', deviceScaleFactor: 2 });
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(e.message));
      page.setDefaultTimeout(6000);
      const L = { title: he ? 'תוכנית בזאלית' : 'Basal program' };
      // Signed in the way the website's sign-in page hands a session to the app (PM-593).
      const signin = (await api('/auth/sign-in', { method: 'POST', body: { email: 'b@example.com', password: 'correct horse battery' } })).json;
      await page.addInitScript((h) => sessionStorage.setItem('steady.app-handoff', JSON.stringify({ ...h, at: Date.now() })), { email: 'b@example.com', access_token: signin.access_token, refresh_token: signin.refresh_token, expires_in: signin.expires_in });
      await page.goto(base + '/'); await page.waitForTimeout(5000);
      await page.goto(base + '/settings/treatment'); await page.waitForTimeout(3500);
      await page.screenshot({ path: path.join(out, `${kind}-${lang}-${scheme}-top.png`) });
      if (kind === 'report') ok(`${kind}-${lang}-${scheme} pump ratio shown`, (await page.getByText(he ? 'MiniMed' : 'your MiniMed pump (CareLink)', { exact: false }).count()) >= 1);
      const card = page.getByText(L.title, { exact: true });
      ok(`${kind}-${lang}-${scheme} basal card shown`, (await card.count()) === 1);
      await card.scrollIntoViewIfNeeded(); await page.mouse.wheel(0, 300); await page.waitForTimeout(800);
      await page.screenshot({ path: path.join(out, `${kind}-${lang}-${scheme}-basal.png`) });
      await ctx.close();
    }
  } catch (e) {
    results.push('ERROR ' + e.message);
  } finally {
    ok('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
    console.log(results.join('\n'));
    await browser.close(); server.close();
    if (results.some((r) => /^(FAIL|ERROR)/.test(r))) process.exitCode = 1;
  }
});
