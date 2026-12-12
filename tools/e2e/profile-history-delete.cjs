// Settings > Change history (Guy, 12 Dec 2026, PM-845): each row is deleted by swiping it toward the start, after a
// confirm; the row leaves the list and the server, the answer itself stays. Owner-only rules: tests/test_profile_history_delete.py.
// Usage: node tools/e2e/profile-history-delete.cjs <web export (EXPO_PUBLIC_API_URL=http://localhost:8000)> <screenshot dir>
// Needs the test server (services/api: uvicorn tests.e2e_server:app) and LINK_SQL (a psql command for its database).
const http = require('http'); const fs = require('fs'); const path = require('path'); const { execSync } = require('child_process');
const { chromium } = require('playwright');
const root = process.argv[2]; const out = process.argv[3]; fs.mkdirSync(out, { recursive: true });
const API = 'http://localhost:8000';
const types = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.ttf': 'font/ttf', '.json': 'application/json' };
const results = []; const ok = (name, cond, extra = '') => results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);
const api = async (p, { method = 'GET', body, token } = {}) => {
  const r = await fetch(API + p, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const sql = (q) => execSync(`${process.env.LINK_SQL} "${q}"`);
const body = { height: '172', heightUnit: 'cm', weight: '70', weightUnit: 'kg', measured: 'today' };
const ANSWERS = { version: 1, consent: { service: true, training: false, at: new Date().toISOString() }, ageGate: 'adult', diabetesType: 'type1', sex: 'male', birth: { day: '3', month: '4', year: '1990' }, units: 'mgdl', body, rapid: [], basal: [], insulinOther: false, insulinUnknown: false, pumpOther: '', sensorOther: '', ratios: { unknown: true, periods: [], correction: '', target: '70-180' }, history: { notes: '' }, routine: { checkInTimes: [] }, meds: { list: [], other: '', items: [], more: '' }, companion: { avatar: 'sage', name: 'Stedio', style: 'warm', callMe: 'Dan' }, checkIns: { frequency: 'moreAtFirst' } };
const PW = 'correct horse battery';
const run = Date.now().toString(36);

const server = http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, 'index.html');
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
}).listen(8090, async () => {
  const base = 'http://localhost:8090';
  const browser = await chromium.launch();
  const errors = [];
  try {
    for (const [lang, scheme] of [['en', 'dark'], ['he', 'light']]) {
      const email = `ph-${lang}-${run}@example.com`;
      await api('/auth/sign-up', { method: 'POST', body: { email, password: PW } });
      sql(`UPDATE users SET approved_at = now(), email_verified_at = coalesce(email_verified_at, now()) WHERE email = '${email}'`);
      const tk = (await api('/auth/sign-in', { method: 'POST', body: { email, password: PW } })).json.access_token;
      const docs = (await api('/consent', { token: tk })).json;
      await api('/consent/accept', { method: 'POST', token: tk, body: { versions: Object.fromEntries(docs.documents.map((x) => [x.kind, x.version])), at: new Date().toISOString() } });
      await api('/profile', { method: 'PUT', token: tk, body: { locale: lang, answers: ANSWERS } });
      await api('/profile', { method: 'PUT', token: tk, body: { locale: lang, answers: { ...ANSWERS, habits: { other: ['late reading'] } } } });
      await api('/profile', { method: 'PUT', token: tk, body: { locale: lang, answers: { ...ANSWERS, habits: { other: ['late reading'], alcohol: 'weekly' } } } });
      const before = (await api('/profile/history', { token: tk })).json;
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, locale: 'en-US', deviceScaleFactor: 2 });
      const signed = (await api('/auth/sign-in', { method: 'POST', body: { email, password: PW } })).json;
      const stored = { refreshToken: signed.refresh_token, email, hasProfile: true, access: { token: signed.access_token, until: Date.now() + 10 * 60000 } };
      await ctx.addInitScript(([st, l]) => {
        if (sessionStorage.getItem('seeded')) return;
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem('steady.session', JSON.stringify(st));
        localStorage.setItem('steady.preferences', JSON.stringify({ locale: l, takeBreak: false }));
      }, [stored, lang]);
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(e.message));
      page.setDefaultTimeout(6000);
      const he = lang === 'he';
      const shot = async (name) => page.screenshot({ path: path.join(out, `${lang}-${scheme}-${name}.png`) });
      await page.goto(`${base}/overview`); await page.waitForTimeout(6000);
      await page.goto(`${base}/settings/profile-history`); await page.waitForTimeout(4000);
      await shot('01-list');
      const first = page.getByTestId(`pf-history-${before[0].id}`);
      ok(`${lang} first row shown`, await first.count() === 1);
      // Swipe toward the start of the reading direction: right to left in English, left to right in Hebrew.
      const b = await first.boundingBox();
      const y = b.y + b.height / 2; const from = he ? b.x + 30 : b.x + b.width - 30; const to = he ? from + 110 : from - 110;
      await page.mouse.move(from, y); await page.mouse.down();
      for (let i = 1; i <= 10; i++) { await page.mouse.move(from + ((to - from) * i) / 10, y); await page.waitForTimeout(16); }
      await page.mouse.up(); await page.waitForTimeout(800);
      await shot('02-uncovered');
      await page.getByTestId(`pf-history-${before[0].id}-delete`).click(); await page.waitForTimeout(800);
      const txt = await page.evaluate(() => document.body.innerText);
      ok(`${lang} confirm asked`, txt.includes(he ? 'למחוק את השינוי הזה?' : 'Delete this change?'));
      await shot('03-confirm');
      await page.getByText(he ? 'מחיקה' : 'Delete', { exact: true }).last().click(); await page.waitForTimeout(1500);
      await shot('04-after');
      const after = (await api('/profile/history', { token: tk })).json;
      ok(`${lang} deleted on the server`, after.length === before.length - 1 && !after.some((c) => c.id === before[0].id));
      ok(`${lang} row left the list`, await page.getByTestId(`pf-history-${before[0].id}`).count() === 0);
      const habits = (await api('/profile', { token: tk })).json.answers.habits;
      ok(`${lang} answer kept`, habits.alcohol === 'weekly' && habits.other.length === 1);
      await ctx.close();
    }
  } catch (e) { results.push(`FAIL crashed — ${e.message}`); }
  ok('no page errors', !errors.length, errors.join(' | '));
  console.log(results.join('\n'));
  await browser.close(); server.close();
  process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0);
});
