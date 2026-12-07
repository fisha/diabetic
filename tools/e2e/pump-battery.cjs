// The pump's battery low as an orange badge on the glucose tile until the battery is replaced (PM-783, Guy 7 Dec 2026).
// The pump's "Battery low pump" alert (104) an hour ago, already acknowledged: the badge shows beside a fresh value;
// a battery change seen after it ends it. End-to-end against the test server (services/api: uvicorn
// tests.e2e_server:app on port 8000), with the pump's state put in the database with psql as the CareLink sync stores it.
// Usage: PGURL=postgresql://steady@/steady?host=/tmp/pg node tools/e2e/pump-battery.cjs <web export built with EXPO_PUBLIC_API_URL=http://localhost:8000> <screenshot dir>
// Start from an empty database: it signs up s@example.com.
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
const ANSWERS = { version: 1, consent: { service: true, training: false, at: new Date().toISOString() }, ageGate: 'adult', diabetesType: 'type1', birth: { day: '', month: '', year: '' }, units: 'mgdl', body: { height: '', heightUnit: 'cm', weight: '', weightUnit: 'kg', measured: 'today' }, rapid: [], basal: [], insulinOther: false, insulinUnknown: false, pumpOther: '', sensorOther: '', ratios: { unknown: true, periods: [], correction: '', target: '' }, history: { notes: '' }, routine: { checkInTimes: [] }, companion: { avatar: 'sage', name: 'Noa', style: 'warm' }, checkIns: { frequency: 'moreAtFirst' } };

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
    const tk = (await api('/auth/sign-in', { method: 'POST', body: { email: 's@example.com', password: 'correct horse battery' } })).json.access_token;
    const uid = sql("select id from users where email = 's@example.com'");
    sql(`update users set approved_at = now() where id = '${uid}'`);
    const docs = (await api('/consent', { token: tk })).json;
    if (docs && docs.documents) await api('/consent/accept', { method: 'POST', token: tk, body: { versions: Object.fromEntries(docs.documents.map((d) => [d.kind, d.version])), at: new Date().toISOString() } });
    const _num = (n) => new RegExp(`^[\\u200e\\u200f\\u2066-\\u2069]*${n}[\\u200e\\u200f\\u2066-\\u2069]*$`);
    const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
    const vals = [];
    for (let m = 120, i = 0; m >= 2; m -= 5, i++) vals.push(`(gen_random_uuid(), '${uid}', 'cl-e2e-g${i}', '${ago(m)}', '${ago(m)}', 'carelink', 'sensor', ${110 + (i % 9) * 4}, 'mg/dL', ${110 + (i % 9) * 4}, 1, false)`);
    sql(`insert into glucose_records (id, user_id, idempotency_key, measured_at, entered_at, source, method, value, unit, value_mgdl, revision, hidden) values ${vals.join(',')}`);
    const status = (extra) => JSON.stringify({ status: { at: new Date().toISOString(), ...extra } });
    sql(`insert into device_links (id, user_id, kind, region, sealed, status, device) values (gen_random_uuid(), '${uid}', 'carelink', 'eu', 'x', 'connected', '${status({ battery_percent: 25 })}')`);
    sql(`insert into device_events (id, user_id, idempotency_key, source, occurred_at, kind, code) values (gen_random_uuid(), '${uid}', 'cl-e2e-104', 'carelink', '${ago(60)}', 'alert', '104')`);
    // The test server's sync can't reach CareLink with the sealed placeholder and marks the link failed: set it back.
    const connected = () => sql(`update device_links set status = 'connected', device = '${status({ battery_percent: 25 })}' where user_id = '${uid}'`);
    const L = {
      en: { low: 'Low battery', stopped: 'Insert battery' },
      he: { low: 'סוללה חלשה', stopped: 'החלף סוללה' },
    };
    const runs = process.env.ONLY ? [process.env.ONLY.split(':')] : [['en', 'light'], ['he', 'light'], ['en', 'dark'], ['he', 'dark']];
    for (const [lang, scheme] of runs) {
      await api('/profile', { method: 'PUT', token: tk, body: { locale: lang, answers: ANSWERS } });
      sql(`delete from device_events where idempotency_key like 'cl-e2e-change%' or idempotency_key = 'cl-e2e-6'`);
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, locale: 'en-US', deviceScaleFactor: 2 });
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(e.message));
      page.setDefaultTimeout(6000);
      const shot = (name) => page.screenshot({ path: path.join(out, `${lang}-${scheme}-${name}.png`), clip: { x: 0, y: 0, width: 390, height: 420 } });
      const t = L[lang];
      const show = async () => { connected(); await page.reload(); await page.waitForTimeout(4500); };
      connected();
      const sess = (await api('/auth/sign-in', { method: 'POST', body: { email: 's@example.com', password: 'correct horse battery' } })).json;
      const handoff = JSON.stringify({ email: 's@example.com', access_token: sess.access_token, refresh_token: sess.refresh_token, expires_in: sess.expires_in, at: Date.now() });
      await page.addInitScript(([h, lc]) => { localStorage.setItem('steady.preferences', JSON.stringify({ locale: lc })); if (!sessionStorage.getItem('e2e.used')) { sessionStorage.setItem('steady.app-handoff', h); sessionStorage.setItem('e2e.used', '1'); } }, [handoff, lang]);
      await page.goto(base); await page.waitForTimeout(6000);
      await shot('1-low-battery');
      ok(`${lang}-${scheme} orange badge with the value`, (await page.getByText(t.low, { exact: true }).count()) > 0);
      // A new battery seen: the badge goes.
      sql(`insert into device_events (id, user_id, idempotency_key, source, occurred_at, kind, code) values (gen_random_uuid(), '${uid}', 'cl-e2e-change-${lang}-${scheme}', 'carelink', '${ago(1)}', 'event', 'battery_change')`);
      await show();
      await shot('2-replaced');
      ok(`${lang}-${scheme} badge gone after a new battery`, (await page.getByText(t.low, { exact: true }).count()) === 0);
      await ctx.close();
    }
  } catch (e) {
    results.push(`FAIL exception — ${e.message}`);
  } finally {
    ok('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
    console.log(results.join('\n'));
    await browser.close(); server.close();
  }
});
