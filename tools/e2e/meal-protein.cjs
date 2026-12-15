// PM-937 / PM-939 (Guy, 15 Dec 2026): protein, fat and calories are typed on the meal check like the carbs; each line
// carries the pencil.
// Usage: node tools/e2e/meal-protein.cjs <web export built with EXPO_PUBLIC_API_URL=http://localhost:8000> <screenshot dir>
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
      const email = `mp-${tag}@example.com`;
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
      await page.getByText(T('meal.use_photo'), { exact: true }).click(); await page.waitForTimeout(3500);
      const prot = page.getByText(T('meal.protein_none'), { exact: false }).first();
      ok(`${tag} protein line shown`, await prot.isVisible());
      await prot.scrollIntoViewIfNeeded(); await shot('1-review');
      await prot.click(); await page.waitForTimeout(600);
      await page.keyboard.type('12'); await shot('2-typing');
      await page.keyboard.press('Enter'); await page.waitForTimeout(600);
      ok(`${tag} typed protein shown`, (await page.locator('body').innerText()).replace(/[\u2066-\u2069\u200e\u200f]/g, '').includes(T('meal.protein_v', { grams: '12' })));
      for (const [k, v] of [['fat', '7'], ['kcal', '250']]) {
        await page.getByText(T(`meal.${k}_none`)).first().click(); await page.waitForTimeout(600);
        await page.keyboard.type(v); await page.keyboard.press('Enter'); await page.waitForTimeout(600);
      }
      await shot('3-typed');
      await page.getByText(new RegExp(`^${T('meal.save')}`)).last().click(); await page.waitForTimeout(2500);
      const meals = (await api(`/records?${range()}&kind=meal`, { token: tok })).json;
      const rice = meals[0] && meals[0].data.items.find((i) => i.name === 'Rice');
      ok(`${tag} saved with the typed protein, fat and calories`, !!rice && rice.protein_g === 12 && meals[0].data.protein_total_g === 12 && rice.fat_g === 7 && rice.kcal === 250 && meals[0].data.kcal_total === 250, JSON.stringify(meals[0] && meals[0].data));
      await ctx.close();
    }
  } catch (e) { results.push(`FAIL error — ${e.message}`); }
  await browser.close(); server.close();
  console.log(results.join('\n')); if (errors.length) console.log('page errors:\n' + errors.join('\n'));
  process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0);
});
