// PM-743 / PM-746 (Guy, 1 Dec 2026): the meal check after a photo. One roll cut into two slices was read as two rolls;
// the picked answer and the amount disagreed. Checks that an answer about the amount sets the amount, a hand change
// takes its place, the person's own words re-estimate the food and are saved with it, and that a meal can be saved as
// just its photo without carbs (never 0 g). PM-1044: the photo meal that saved itself opens on this check, and Save
// changes that meal. English and Hebrew, day and night.
// Usage: node tools/e2e/meal-check.cjs <web export built with EXPO_PUBLIC_API_URL=http://localhost:8000> <screenshot dir>
// Needs the test server (tests.e2e_server) on an empty database and a photo at /tmp/meal.png.
const http = require('http'); const fs = require('fs'); const path = require('path');
const { chromium } = require('playwright');
const root = process.argv[2]; const out = process.argv[3]; fs.mkdirSync(out, { recursive: true });
const API = 'http://localhost:8000';
const msgs = { en: require('../../packages/i18n/messages/en.json'), he: require('../../packages/i18n/messages/he.json') };
const types = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.ttf': 'font/ttf', '.json': 'application/json' };
const results = []; const ok = (name, cond, extra = '') => { results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); };
const api = async (p, { method = 'GET', body, token } = {}) => {
  const r = await fetch(API + p, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const ANSWERS = { version: 1, consent: { service: true, training: false, at: new Date().toISOString() }, ageGate: 'adult', diabetesType: 'type1', birth: { day: '', month: '', year: '' }, units: 'mgdl', body: { height: '', heightUnit: 'cm', weight: '', weightUnit: 'kg', measured: 'today' }, rapid: [], basal: [], insulinOther: false, insulinUnknown: false, pumpOther: '', sensorOther: '', ratios: { unknown: true, periods: [], correction: '', target: '' }, history: { notes: '' }, routine: { checkInTimes: [] }, companion: { avatar: 'sage', name: 'Noa', style: 'warm' }, checkIns: { frequency: 'moreAtFirst' } };
const range = () => `since=${encodeURIComponent(new Date(Date.now() - 86400000).toISOString())}&until=${encodeURIComponent(new Date(Date.now() + 3600000).toISOString())}`;

const server = http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, 'index.html');
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
}).listen(8090, async () => {
  const base = 'http://localhost:8090';
  const browser = await chromium.launch();
  const errors = [];
  try {
    for (const [lang, scheme] of [['en', 'light'], ['en', 'dark'], ['he', 'light'], ['he', 'dark']]) {
      const T = (k, v = {}) => Object.entries(v).reduce((s, [a, b]) => s.replace(`{${a}}`, b), msgs[lang][k]);
      const tag = `${lang}-${scheme === 'light' ? 'day' : 'night'}`;
      const email = `mc-${tag}@example.com`;
      await api('/auth/sign-up', { method: 'POST', body: { email, password: 'correct horse battery' } });
      const signed = (await api('/auth/sign-in', { method: 'POST', body: { email, password: 'correct horse battery' } })).json;
      const tok = signed.access_token;
      await api('/profile', { method: 'PUT', token: tok, body: { locale: lang, answers: ANSWERS } });
      const docs = (await api('/consent', { token: tok })).json.documents;
      await api('/consent/accept', { method: 'POST', token: tok, body: { versions: Object.fromEntries(docs.map((d) => [d.kind, d.version])), at: new Date().toISOString() } });
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, locale: lang === 'he' ? 'he-IL' : 'en-US', timezoneId: 'Asia/Jerusalem', deviceScaleFactor: 2 });
      // Signed in as on the phone (the web build sends sign-in to the website).
      const stored = { refreshToken: signed.refresh_token, email, hasProfile: true, access: { token: tok, until: Date.now() + 10 * 60000 } };
      await ctx.addInitScript(([st, l]) => {
        if (sessionStorage.getItem('seeded')) return;
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem('steady.session', JSON.stringify(st));
        localStorage.setItem('steady.preferences', JSON.stringify({ locale: l, takeBreak: false }));
      }, [stored, lang]);

      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`));
      const shot = (n) => page.screenshot({ path: path.join(out, `${tag}-${n}.png`) });
      const card = () => page.getByText(lang === 'he' ? /לחמני/ : /Baguette/).first();
      // The photo, with the person's line about it, then the review.
      const photo = async () => {
        await page.goto(`${base}/meal`); await page.waitForTimeout(2500);
        const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByText(T('meal.m_lib'), { exact: true }).click()]);
        await chooser.setFiles('/tmp/meal.png'); await page.waitForTimeout(1500);
      };
      await photo();
      await page.locator('textarea').first().fill(lang === 'he' ? 'לחמנייה עם גבינה' : 'roll with cream cheese');
      await page.getByText(T('meal.use_photo'), { exact: true }).click(); await page.waitForTimeout(3500);
      // PM-1044 (Guy, 22 Dec 2026): the meal saved itself (PM-943 B4), but the check of the amounts opens first, not
      // the saved screen.
      ok(`${tag} opens on the amount check, saved note shown`, await page.getByText(T('meal.auto_saved')).first().isVisible() && !(await page.getByText(T('meal.correct'), { exact: true }).first().isVisible().catch(() => false)));
      ok(`${tag} estimate already saved once`, (await api(`/records?${range()}&kind=meal`, { token: tok })).json.length === 1);
      ok(`${tag} question about the amount`, await page.getByText(lang === 'he' ? 'כמה לחמניות היו?' : 'How many rolls were there?').first().isVisible());
      await card().scrollIntoViewIfNeeded(); await shot('1-question');
      // Picking an answer sets the amount: two pieces, and the answer collapses with Change.
      await page.getByText(lang === 'he' ? 'שתי לחמניות קטנות, כ-150 ג׳' : 'Two small rolls, about 150 g total', { exact: true }).click(); await page.waitForTimeout(2500);
      ok(`${tag} answer collapses with Change`, await page.getByText(T('meal.q_change'), { exact: true }).first().isVisible());
      ok(`${tag} answer sets the amount`, await page.getByText('2', { exact: true }).first().isVisible());
      await card().scrollIntoViewIfNeeded(); await shot('2-answered');
      // The person's own words: one roll cut into two slices.
      await page.getByText(T('meal.describe'), { exact: true }).first().click(); await page.waitForTimeout(600);
      await page.locator('textarea').first().fill(lang === 'he' ? 'לחמנייה אחת חתוכה לשתי פרוסות' : 'one roll cut into two slices');
      await card().scrollIntoViewIfNeeded(); await shot('3-describe');
      await page.getByText(T('meal.describe_go'), { exact: true }).click(); await page.waitForTimeout(2500);
      ok(`${tag} words shown`, await page.getByText(T('meal.you_said', { text: lang === 'he' ? 'לחמנייה אחת חתוכה לשתי פרוסות' : 'one roll cut into two slices' })).first().isVisible());
      await card().scrollIntoViewIfNeeded(); await shot('4-described');
      await page.getByText(new RegExp(`^${T('meal.save')}`)).last().click(); await page.waitForTimeout(2500);
      let meals = (await api(`/records?${range()}&kind=meal`, { token: tok })).json;
      ok(`${tag} save changed that meal, no second one`, meals.length === 1, String(meals.length));
      ok(`${tag} saved screen after Save`, await page.getByText(T('meal.correct'), { exact: true }).first().isVisible());
      const roll = meals[0] && meals[0].data.items.find((i) => i.qty === 1 && i.unit === 'piece');
      ok(`${tag} saved one roll, about 20 g, with the words and the first estimate`, !!roll && Math.round(roll.carbs_g) === 20 && !!roll.said && roll.est_carbs_g === 82.5, JSON.stringify(roll));

      // Just the photo, no carbs (PM-746).
      await photo();
      await shot('5-photo-only-button');
      await page.getByText(T('meal.photo_only'), { exact: true }).click(); await page.waitForTimeout(3000);
      meals = (await api(`/records?${range()}&kind=meal`, { token: tok })).json;
      const only = meals.find((m) => m.data.photo_only);
      ok(`${tag} photo-only meal saved without carbs`, !!only && only.data.carbs_total_g === null && only.data.items.length === 0 && !!only.data.photo_id, JSON.stringify(only && only.data));
      await page.goto(`${base}/journal`); await page.waitForTimeout(6000);
      ok(`${tag} journal shows it without carbs`, await page.getByText(T('jrn.meal_photo_t')).first().isVisible());
      await shot('6-journal');
      await ctx.close();
    }
  } catch (e) {
    results.push(`FAIL exception — ${e.stack}`);
  } finally {
    ok('no page errors', errors.length === 0, errors.join(' | '));
    console.log(results.join('\n'));
    if (results.some((r) => r.startsWith('FAIL'))) process.exitCode = 1;
    await browser.close(); server.close();
  }
});
