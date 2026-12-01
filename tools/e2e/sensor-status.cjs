// Sensor and pump status instead of a stale reading (PM-742, Guy 1 Dec 2026): the pump says "Change sensor" and the
// Overview's glucose tile shows that message in red instead of the last value; a meter reading shows for 10 minutes;
// the pump suspended shows a red bar above the tiles. End-to-end against the test server (services/api: uvicorn
// tests.e2e_server:app on port 8000), with the pump's state put in the database with psql as the CareLink sync stores it.
// Usage: PGURL=postgresql://steady@/steady?host=/tmp/pg node tools/e2e/sensor-status.cjs <web export built with EXPO_PUBLIC_API_URL=http://localhost:8000> <screenshot dir>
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
    const num = (n) => new RegExp(`^[\\u200e\\u200f\\u2066-\\u2069]*${n}[\\u200e\\u200f\\u2066-\\u2069]*$`);
    const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
    // Sensor readings every 5 minutes until an hour ago (122 the last), as in Guy's photo.
    const vals = [];
    for (let m = 240, i = 0; m >= 60; m -= 5, i++) vals.push(`(gen_random_uuid(), '${uid}', 'cl-e2e-g${i}', '${ago(m)}', '${ago(m)}', 'carelink', 'sensor', ${m === 60 ? 122 : 110 + (i % 9) * 4}, 'mg/dL', ${m === 60 ? 122 : 110 + (i % 9) * 4}, 1, false)`);
    sql(`insert into glucose_records (id, user_id, idempotency_key, measured_at, entered_at, source, method, value, unit, value_mgdl, revision, hidden) values ${vals.join(',')}`);
    const status = (extra) => JSON.stringify({ status: { at: new Date().toISOString(), ...extra } });
    sql(`insert into device_links (id, user_id, kind, region, sealed, status, device) values (gen_random_uuid(), '${uid}', 'carelink', 'eu', 'x', 'connected', '${status({ sensor_state: 'CHANGE_SENSOR', suspended: false })}')`);
    sql(`insert into device_events (id, user_id, idempotency_key, source, occurred_at, kind, code) values (gen_random_uuid(), '${uid}', 'cl-e2e-777', 'carelink', '${ago(55)}', 'alert', '777')`);

    // The test server's sync can't reach CareLink with the sealed placeholder and marks the link failed: set it back.
    const setDevice = (extra) => sql(`update device_links set status = 'connected', device = '${status(extra)}' where user_id = '${uid}'`);
    const L = {
      en: { have: 'I already have an account', email: 'Email', pw: 'Password', go: 'Sign in', change: 'Change sensor', stopped: 'Pump suspended', meter: 'Meter' },
      he: { have: 'כבר יש לי חשבון', email: 'אימייל', pw: 'סיסמה', go: 'כניסה', change: 'החלף חיישן', stopped: 'המשאבה נעצרה', meter: 'מד סוכר' },
    };
    const runs = process.env.ONLY ? [process.env.ONLY.split(':')] : [['en', 'light'], ['he', 'light'], ['en', 'dark'], ['he', 'dark']];
    let first = true;
    for (const [lang, scheme] of runs) {
      await api('/profile', { method: 'PUT', token: tk, body: { locale: lang, answers: ANSWERS } });
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, locale: 'en-US', deviceScaleFactor: 2 });
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(e.message));
      page.setDefaultTimeout(6000);
      const shot = (name) => page.screenshot({ path: path.join(out, `${lang}-${scheme}-${name}.png`), clip: { x: 0, y: 0, width: 390, height: 420 } });
      const t = L[lang];
      const show = async () => { sql(`update device_links set status = 'connected' where user_id = '${uid}'`); await page.reload(); await page.waitForTimeout(4500); };
      // 1. Change sensor: the pump's message in red, no stale value.
      setDevice({ sensor_state: 'CHANGE_SENSOR', suspended: false });
      // On the web the app signs in through the website (PM-593): its handoff session in this tab, as the website leaves it.
      const sess = (await api('/auth/sign-in', { method: 'POST', body: { email: 's@example.com', password: 'correct horse battery' } })).json;
      const handoff = JSON.stringify({ email: 's@example.com', access_token: sess.access_token, refresh_token: sess.refresh_token, expires_in: sess.expires_in, at: Date.now() });
      // The app's language is a choice saved on the device (Settings > Language), as the person leaves it.
      await page.addInitScript(([h, lc]) => { localStorage.setItem('steady.preferences', JSON.stringify({ locale: lc })); if (!sessionStorage.getItem('e2e.used')) { sessionStorage.setItem('steady.app-handoff', h); sessionStorage.setItem('e2e.used', '1'); } }, [handoff, lang]);
      await page.goto(base); await page.waitForTimeout(6000);
      await shot('1-change-sensor');
      ok(`${lang}-${scheme} change sensor shown`, (await page.getByText(t.change, { exact: true }).count()) > 0);
      ok(`${lang}-${scheme} no stale 122`, (await page.getByText(num(122)).count()) === 0);
      // 2. A meter reading 3 minutes ago: shown with the message on a chip.
      if (first) sql(`insert into glucose_records (id, user_id, idempotency_key, measured_at, entered_at, source, method, value, unit, value_mgdl, revision, hidden) values (gen_random_uuid(), '${uid}', 'cl-e2e-meter', '${ago(3)}', '${ago(3)}', 'carelink', 'meter', 134, 'mg/dL', 134, 1, false)`);
      else sql(`update glucose_records set measured_at = '${ago(3)}' where idempotency_key = 'cl-e2e-meter'`);
      await show();
      await shot('2-meter-reading');
      ok(`${lang}-${scheme} meter reading 134 with the message`, (await page.getByText(num(134)).count()) > 0 && (await page.getByText(t.change, { exact: true }).count()) > 0);
      // 3. Its 10 minutes over: the message again.
      sql(`update glucose_records set measured_at = '${ago(11)}' where idempotency_key = 'cl-e2e-meter'`);
      await show();
      ok(`${lang}-${scheme} message back after 10 minutes`, (await page.getByText(num(134)).count()) === 0 && (await page.getByText(t.change, { exact: true }).count()) > 0);
      // 4. Pump suspended with both: red bar and red tile.
      setDevice({ sensor_state: 'CHANGE_SENSOR', suspended: true });
      sql(`insert into device_events (id, user_id, idempotency_key, source, occurred_at, kind, code) values (gen_random_uuid(), '${uid}', 'cl-e2e-susp', 'carelink', '${ago(18)}', 'alert', 'c.suspend') on conflict do nothing`);
      await show();
      await shot('3-both');
      ok(`${lang}-${scheme} pump suspended bar`, (await page.getByText(t.stopped, { exact: true }).count()) > 0);
      // 5. Pump suspended while the sensor reads: the bar and the value.
      setDevice({ sensor_state: 'NO_ERROR_MESSAGE', suspended: true });
      sql(`insert into glucose_records (id, user_id, idempotency_key, measured_at, entered_at, source, method, value, unit, value_mgdl, revision, hidden) values (gen_random_uuid(), '${uid}', 'cl-e2e-fresh-${lang}-${scheme}', '${ago(2)}', '${ago(2)}', 'carelink', 'sensor', 118, 'mg/dL', 118, 1, false)`);
      await show();
      await shot('4-pump-suspended');
      ok(`${lang}-${scheme} value with the bar`, (await page.getByText(num(118)).count()) > 0 && (await page.getByText(t.stopped, { exact: true }).count()) > 0);
      // Back to the start for the next run.
      sql(`delete from glucose_records where idempotency_key like 'cl-e2e-fresh-%'`);
      sql(`delete from device_events where idempotency_key = 'cl-e2e-susp'`);
      await ctx.close();
      first = false;
    }
  } catch (e) {
    results.push(`FAIL exception — ${e.message}`);
  } finally {
    ok('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
    console.log(results.join('\n'));
    await browser.close(); server.close();
  }
});
