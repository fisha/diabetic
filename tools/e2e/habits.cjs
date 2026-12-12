// Lifestyle habits in Settings > Diabetes profile (Guy, 10 Dec 2026, PM-802): the "Habits" row after Medicines opens the
// optional question (smoking or vaping, alcohol: how often; other habits as rows, each with its own how-often choice,
// PM-847; cannabis left the list, PM-846), Continue saves it, the row then says Entered. Then the Fitness row: the
// "How do you move?" step as icon tiles, a time bar and compact goal chips (PM-841, option B). A follower never sees it (API test tests/test_habits.py).
// Usage: node tools/e2e/habits.cjs <web export (EXPO_PUBLIC_API_URL=http://localhost:8000)> <screenshot dir>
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
const ANSWERS = { version: 1, consent: { service: true, training: false, at: new Date().toISOString() }, ageGate: 'adult', diabetesType: 'type1', sex: 'male', birth: { day: '3', month: '4', year: '1990' }, units: 'mgdl', body, rapid: [], basal: [], insulinOther: false, insulinUnknown: false, pumpOther: '', sensorOther: '', ratios: { unknown: true, periods: [], correction: '', target: '70-180' }, history: { notes: '' }, routine: { checkInTimes: [] }, meds: { list: [], other: '', items: ['Eltroxin 50'], more: 'Eltroxin 50' }, companion: { avatar: 'sage', name: 'Stedio', style: 'warm', callMe: 'Dan' }, checkIns: { frequency: 'moreAtFirst' } };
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
    const email = `hb-${run}@example.com`;
    await api('/auth/sign-up', { method: 'POST', body: { email, password: PW } });
    sql(`UPDATE users SET approved_at = now(), email_verified_at = coalesce(email_verified_at, now()) WHERE email = '${email}'`);
    const tk = (await api('/auth/sign-in', { method: 'POST', body: { email, password: PW } })).json.access_token;
    const docs = (await api('/consent', { token: tk })).json;
    await api('/consent/accept', { method: 'POST', token: tk, body: { versions: Object.fromEntries(docs.documents.map((x) => [x.kind, x.version])), at: new Date().toISOString() } });
    await api('/consent/ai', { method: 'POST', token: tk, body: { at: new Date().toISOString() } });
    for (const [lang, scheme] of [['en', 'light'], ['en', 'dark'], ['he', 'light'], ['he', 'dark']]) {
      await api('/profile', { method: 'PUT', token: tk, body: { locale: lang, answers: { ...ANSWERS, habits: {} } } });
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, locale: 'en-US', deviceScaleFactor: 2 });
      // Signed in as on the phone (the web build sends sign-in to the website).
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
      const shot = async (name, full) => page.screenshot({ path: path.join(out, `${lang}-${scheme}-${name}.png`), fullPage: !!full });
      await page.goto(`${base}/overview`); await page.waitForTimeout(6000);
      await page.getByText(he ? 'אחר כך' : 'Later', { exact: true }).first().click({ timeout: 1500 }).catch(() => {});
      const st = he ? 'הגדרות' : 'Settings';
      await page.getByRole('tab', { name: st }).first().click({ timeout: 3000 }).catch(() => page.getByText(st, { exact: true }).last().click());
      await page.waitForTimeout(2500);
      await page.getByText(he ? 'פרופיל סוכרת' : 'Diabetes profile', { exact: true }).first().click(); await page.waitForTimeout(3000);
      const row = he ? 'הרגלים' : 'Habits';
      let txt = await page.evaluate(() => document.body.innerText);
      ok(`${lang}-${scheme} Habits row after Medicines`, txt.indexOf(row) > txt.indexOf(he ? 'תרופות' : 'Medicines'));
      await shot('01-profile');
      await page.getByText(row, { exact: true }).first().click(); await page.waitForTimeout(2500);
      txt = await page.evaluate(() => document.body.innerText);
      ok(`${lang}-${scheme} question shown`, txt.includes(he ? 'עישון, אלכוהול והרגלים נוספים' : 'Smoking, alcohol and other habits') && !txt.includes(he ? 'קנאביס' : 'Cannabis'));
      await shot('02-step');
      // Smoking: In the past; alcohol: Every week (the first and second "Every week"/"In the past" chips belong to smoking and alcohol).
      await page.getByText(he ? 'בעבר' : 'In the past', { exact: true }).nth(0).click(); await page.waitForTimeout(300);
      await page.getByText(he ? 'כל שבוע' : 'Every week', { exact: true }).nth(1).click(); await page.waitForTimeout(300);
      await page.getByLabel(he ? 'הוספת הרגל' : 'Add a habit', { exact: true }).fill(he ? 'משקאות אנרגיה' : 'Energy drinks'); await page.waitForTimeout(600);
      // The habit they added gets its own how-often chips (the third group).
      await page.getByText(he ? 'כל יום' : 'Every day', { exact: true }).nth(2).click(); await page.waitForTimeout(300);
      await page.mouse.move(195, 500); await page.mouse.wheel(0, 900); await page.waitForTimeout(800);
      await shot('03-step-filled');
      await page.getByText(he ? 'המשך' : 'Continue', { exact: true }).last().click(); await page.waitForTimeout(3000);
      const got = (await api('/profile', { token: tk })).json.answers.habits || {};
      ok(`${lang}-${scheme} saved`, got.smoking === 'past' && got.alcohol === 'weekly' && !got.cannabis && (got.other || []).length === 1 && Object.values(got.otherFreq || {})[0] === 'daily', JSON.stringify(got));
      txt = await page.evaluate(() => document.body.innerText);
      ok(`${lang}-${scheme} row says Entered`, txt.includes(he ? 'הוזן' : 'Entered'));
      await shot('04-profile-after');
      // How do you move? (PM-841 option B)
      await page.getByText(he ? 'כושר' : 'Fitness', { exact: true }).first().click(); await page.waitForTimeout(2500);
      await shot('05-fitness-empty');
      for (const w of he ? ['הליכה', 'כוח'] : ['Walking', 'Strength']) { await page.getByText(w, { exact: true }).first().click(); await page.waitForTimeout(250); }
      await page.getByText(he ? 'משתנה' : 'It varies', { exact: true }).first().click(); await page.waitForTimeout(250);
      for (const w of he ? ['לשמור על המשקל', 'לבנות שריר', 'כושר ואנרגיה'] : ['Keep my weight', 'Build muscle', 'Fitness and energy']) { await page.getByText(w, { exact: true }).first().click(); await page.waitForTimeout(250); }
      await shot('06-fitness-filled');
      await page.getByText(he ? 'המשך' : 'Continue', { exact: true }).last().click(); await page.waitForTimeout(3000);
      const fit = (await api('/profile', { token: tk })).json.answers.fitness || {};
      ok(`${lang}-${scheme} fitness saved`, fit.kinds?.join() === 'walk,strength' && fit.times?.join() === 'varies' && fit.goals?.length === 3, JSON.stringify(fit));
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
