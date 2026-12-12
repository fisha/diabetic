// Nutrition targets: who set them (Guy, 12 Dec 2026, PM-843). Settings > Diabetes profile > Nutrition targets asks
// first who set the targets (care team, dietitian, me, someone else), with the new intro; choosing "Someone else" saves
// source `other` on every target typed there. en/he, light/dark.
// Usage: node tools/e2e/nutrition-targets-source.cjs <web export (EXPO_PUBLIC_API_URL=http://localhost:8000)> <screenshot dir>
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
const TARGETS = { carbs: { amount: '45', per: 'meal', source: 'dietitian', setOn: '2026-11-20' }, kcal: { amount: '1800', per: 'day', source: 'dietitian', setOn: '2026-11-20' }, fiber: { amount: '25', per: 'day', source: 'dietitian', setOn: '2026-11-20' } };
const FOOD = { style: [], allergies: [], allergiesOther: '', intolerances: [], intolerancesOther: '', protein: 'yes', proteinTarget: { amount: '90', unit: 'g_day', source: 'dietitian', setOn: '2026-11-20' }, targets: TARGETS };
const ANSWERS = { version: 1, consent: { service: true, training: false, at: new Date().toISOString() }, ageGate: 'adult', diabetesType: 'type1', sex: 'male', birth: { day: '3', month: '4', year: '1985' }, units: 'mgdl', body: { height: '178', heightUnit: 'cm', weight: '80', weightUnit: 'kg' }, rapid: [], basal: [], insulinOther: false, insulinUnknown: false, pumpOther: '', sensorOther: '', ratios: { unknown: true, periods: [], correction: '', target: '70-180' }, history: { notes: '' }, routine: { checkInTimes: [] }, meds: { list: [], other: '', more: '' }, food: FOOD, companion: { avatar: 'sage', name: 'Stedio', style: 'warm', callMe: 'Dan' }, checkIns: { frequency: 'moreAtFirst' } };
const PW = 'correct horse battery';
const run = Date.now().toString(36);
const item = (name, carbs, extra) => ({ name, unit: 'g', qty: 100, carbs_g: carbs, protein_g: 12, fat_g: 9, fiber_g: 4, kcal: 320, sugar_g: 6, sat_fat_g: 3, sodium_mg: 480, prov: 'est', weighed: false, ...extra });
const meal = (key, at, name, carbs) => ({ kind: 'meal', occurred_at: at.toISOString(), entered_at: at.toISOString(), source: 'manual', idempotency_key: key, data: { items: [item(name, carbs)], ate: 'all', carbs_total_g: carbs, any_unknown: false, protein_total_g: 12, fat_total_g: 9, fiber_total_g: 4, kcal_total: 320, sugar_total_g: 6, sat_fat_total_g: 3, sodium_total_mg: 480 } });

const server = http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, 'index.html');
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
}).listen(8090, async () => {
  const base = 'http://localhost:8090';
  const browser = await chromium.launch();
  const errors = [];
  try {
    const email = `nts-${run}@example.com`;
    await api('/auth/sign-up', { method: 'POST', body: { email, password: PW } });
    sql(`UPDATE users SET approved_at = now(), email_verified_at = coalesce(email_verified_at, now()) WHERE email = '${email}'`);
    const tk = (await api('/auth/sign-in', { method: 'POST', body: { email, password: PW } })).json.access_token;
    const docs = (await api('/consent', { token: tk })).json;
    await api('/consent/accept', { method: 'POST', token: tk, body: { versions: Object.fromEntries(docs.documents.map((x) => [x.kind, x.version])), at: new Date().toISOString() } });
    await api('/consent/ai', { method: 'POST', token: tk, body: { at: new Date().toISOString() } });
    await api('/settings', { method: 'PATCH', token: tk, body: { timezone: 'UTC' } });
    const p = await api('/profile', { method: 'PUT', token: tk, body: { locale: 'en', answers: ANSWERS } });
    ok('profile with targets saved', p.status === 200, String(p.status));
    for (const [lang, scheme] of [['en', 'dark'], ['he', 'dark'], ['en', 'light'], ['he', 'light']]) {
      await api('/profile', { method: 'PUT', token: tk, body: { locale: lang, answers: ANSWERS } });
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, locale: lang === 'he' ? 'he-IL' : 'en-US', timezoneId: 'UTC', deviceScaleFactor: 2 });
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(e.message));
      page.setDefaultTimeout(6000);
      const he = lang === 'he';
      const shot = async (name, full) => page.screenshot({ path: path.join(out, `${lang}-${scheme}-${name}.png`), fullPage: !!full });
      // Signed in as the website's sign-in page leaves it for the app (PM-593 handoff in sessionStorage).
      const ses = (await api('/auth/sign-in', { method: 'POST', body: { email, password: PW } })).json;
      await page.addInitScript((h) => sessionStorage.setItem('steady.app-handoff', JSON.stringify({ ...h, at: Date.now() })), { email, access_token: ses.access_token, refresh_token: ses.refresh_token, expires_in: ses.expires_in });
      await page.goto(base + '/settings/nutrition-targets'); await page.waitForTimeout(3500);
      const txt = await page.evaluate(() => document.body.innerText);
      ok(`${lang}-${scheme} new intro`, txt.includes(he ? 'שקיבלת ממישהו אחר' : 'got them from someone else'));
      ok(`${lang}-${scheme} who set them first`, txt.indexOf(he ? 'מי קבע אותם' : 'Who set them') < txt.indexOf(he ? 'פחמימות' : 'Carbs'));
      await shot('01-targets');
      await page.getByRole('radio', { name: he ? 'מישהו אחר' : 'Someone else' }).first().click(); await page.waitForTimeout(3000);
      const prof = (await api('/profile', { token: tk })).json;
      const f = prof.answers.food;
      ok(`${lang}-${scheme} someone else saved`, f.targets.carbs.source === 'other' && f.proteinTarget.source === 'other', JSON.stringify(f.targets.carbs));
      await shot('02-someone-else');
      await shot('03-full', true);
      await ctx.close();
    }
  } catch (e) {
    ok('run', false, String(e && e.stack || e).slice(0, 400));
  } finally {
    await browser.close(); server.close();
    console.log(results.join('\n'));
    if (errors.length) console.log('page errors:', [...new Set(errors)].slice(0, 5).join(' | '));
    process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0);
  }
});
