// The records behind a pattern (PM-993, DAP-17) end-to-end check against the test server (services/api: uvicorn tests.e2e_server:app), which stands in for the model.
// Usage: node tools/e2e/pattern-records.cjs <web export built with EXPO_PUBLIC_API_URL=http://localhost:8000> <screenshot dir>
// Start from an empty database: it signs up ppr@example.com.
const http = require('http'); const fs = require('fs'); const path = require('path');
const { chromium } = require('playwright');
const root = process.argv[2]; const out = process.argv[3]; fs.mkdirSync(out, { recursive: true });
const API = 'http://localhost:8000';
const types = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.ttf': 'font/ttf', '.json': 'application/json' };
const results = []; const ok = (name, cond, extra = '') => { results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); };
const api = async (p, { method = 'GET', body, token } = {}) => {
  const r = await fetch(API + p, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const ANSWERS = { version: 1, consent: { service: true, training: false, at: new Date().toISOString() }, ageGate: 'adult', diabetesType: 'type1', birth: { day: '', month: '', year: '' }, units: 'mgdl', body: { height: '', heightUnit: 'cm', weight: '', weightUnit: 'kg', measured: 'today' }, rapid: [], basal: [], insulinOther: false, insulinUnknown: false, pumpOther: '', sensorOther: '', ratios: { unknown: true, periods: [], correction: '', target: '' }, history: { notes: '' }, routine: { checkInTimes: [] }, companion: { avatar: 'sage', name: 'Noa', style: 'warm' }, checkIns: { frequency: 'moreAtFirst' } };

const server = http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, 'index.html');
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
}).listen(8090, async () => {
  const base = 'http://localhost:8090';
  const browser = await chromium.launch();
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage(); global.lastPage = page;
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = (n) => page.screenshot({ path: path.join(out, `${n}.png`) });
  const say = async (text) => {
    const box = page.getByLabel('Message Noa', { exact: false }).first();
    await box.fill(text); await page.getByLabel('Send', { exact: true }).first().click(); await page.waitForTimeout(2000);
  };
  const range = `since=${encodeURIComponent(new Date(Date.now() - 86400000).toISOString())}&until=${encodeURIComponent(new Date(Date.now() + 3600000).toISOString())}`;
  try {
    await api('/auth/sign-up', { method: 'POST', body: { email: 'pr@example.com', password: 'correct horse battery' } });
    const tk = (await api('/auth/sign-in', { method: 'POST', body: { email: 'pr@example.com', password: 'correct horse battery' } })).json.access_token;
    await api('/consent/ai', { method: 'POST', token: tk, body: { at: new Date().toISOString() } });
    await api('/profile', { method: 'PUT', token: tk, body: { locale: 'en', answers: { ...ANSWERS, ratios: { ...ANSWERS.ratios, target: '80-140' } } } });
    // Accept the current legal documents, so sign-in doesn't stop at the re-consent screen.
    { const docs = (await api('/consent?supports=health', { token: tk })).json; await api('/consent/accept', { method: 'POST', token: tk, body: { versions: Object.fromEntries(docs.documents.map((d) => [d.kind, d.version])), at: new Date().toISOString() } }); }
    // Pasta lunch on four days: 160 before, 230 two hours later.
    for (let i = 1; i <= 4; i++) {
      const m = new Date(); m.setDate(m.getDate() - i); m.setHours(13, 0, 0, 0);
      const later = new Date(m.getTime() + 2 * 3600_000);
      await api('/records', { method: 'POST', token: tk, body: { idempotency_key: `fd-meal-${i}`, kind: 'meal', occurred_at: m.toISOString(), entered_at: m.toISOString(), source: 'manual', data: { items: [{ name: 'Pasta', unit: 'g', qty: 200, carbs_g: 60, prov: 'user' }], ate: 'all', carbs_total_g: 60, any_unknown: false } } });
      for (const [k, at, v] of [['a', m, 160], ['b', later, 230]]) {
        await api('/glucose', { method: 'POST', token: tk, body: { idempotency_key: `fd-g-${i}-${k}`, measured_at: at.toISOString(), entered_at: at.toISOString(), source: 'manual', method: 'sensor', value: v, unit: 'mg/dL' } });
      }
    }
    const ins = (await api('/insights?kinds=7', { token: tk })).json;
    const food = ins.findings.find((f) => f.key === 'food:pasta');
    ok('server lists the meals behind it', food && food.records.length === 4 && food.records.every((r) => r.kind === 'meal' && r.label === 'Pasta' && r.end_mgdl === 230), JSON.stringify(food && food.records[0]));

    // Signed in as on the phone (the web build sends sign-in to the website).
    const signed = (await api('/auth/sign-in', { method: 'POST', body: { email: 'pr@example.com', password: 'correct horse battery' } })).json;
    const stored = { refreshToken: signed.refresh_token, email: 'pr@example.com', hasProfile: true, access: { token: signed.access_token, until: Date.now() + 10 * 60000 } };
    await ctx.addInitScript(([st]) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('steady.session', JSON.stringify(st));
      localStorage.setItem('steady.preferences', JSON.stringify({ locale: 'en', takeBreak: false }));
    }, [stored]);
    await page.goto(`${base}/overview`); await page.waitForTimeout(5000);
    await page.goto(`${base}/insights`); await page.waitForTimeout(3000);
    await page.getByText('After Pasta: usually above your range').first().click(); await page.waitForTimeout(2000);
    ok('caption says what the value is', await page.getByText('Glucose two hours after each meal, from your readings.').first().isVisible());
    const rows = page.getByRole('button', { name: /^Pasta\./ });
    ok('four record rows', (await rows.count()) === 4, String(await rows.count()));
    await shot('p01-records');
    // AXE=1: axe-core (WCAG 2.0-2.2 A and AA) on the insight with its record rows (PM-993); AXE_PATH: axe.min.js.
    if (process.env.AXE) {
      await page.addScriptTag({ path: process.env.AXE_PATH || require.resolve('axe-core/axe.min.js') });
      const res = await page.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
      for (const v of res.violations) console.log('axe', v.id, v.impact, v.nodes.length, v.nodes.slice(0, 3).map((n) => n.target.join(' ') + ' ' + n.html.slice(0, 300)).join(' | '));
      ok('axe clean', res.violations.length === 0, res.violations.map((v) => v.id).join(','));
    }
    const newest = food.records[0];
    await rows.first().click(); await page.waitForTimeout(2500);
    ok('opens the journal', /\/journal/.test(page.url()), page.url());
    ok('the meal itself is open', await page.getByText('Edit meal', { exact: true }).last().isVisible());
    await shot('p02-journal-entry');
    const ev = (await api('/insights?kinds=7', { token: tk })).status;
    ok('insights still answer', ev === 200);
  } catch (e) {
    results.push('ERROR ' + e.message.split('\n')[0]); await global.lastPage.screenshot({ path: path.join(out, 'zz-fail.png') });
  }
  console.log(results.join('\n')); console.log(errors.length ? 'page errors: ' + errors.join(' | ') : 'no page errors');
  await browser.close(); server.close();
});
