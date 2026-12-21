// Low glucose screen (PM-1031, Guy 21 Dec 2026): a low push opens a screen with the reading now, the last 2 hours, the
// general rule (care plan first, about 15 g, check again after about 15 minutes), "I took sugar", a check reminder, the
// mentor and the emergency number; once back in range, what happened. A parent sees the child's data without logging.
// Usage: node tools/e2e/low-screen.cjs <web export (EXPO_PUBLIC_API_URL=http://localhost:8000)> <screenshot dir>
// Needs the test server (services/api: uvicorn tests.e2e_server:app) with email sign-up open.
const http = require('http'); const fs = require('fs'); const path = require('path');
const { chromium } = require('playwright');
const root = process.argv[2]; const out = process.argv[3]; fs.mkdirSync(out, { recursive: true });
const API = 'http://localhost:8000';
const types = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.ttf': 'font/ttf', '.json': 'application/json', '.jpg': 'image/jpeg' };
const results = []; const ok = (name, cond, extra = '') => results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);
const api = async (p, { method = 'GET', body, token } = {}) => {
  const r = await fetch(API + p, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const ANSWERS = { version: 1, consent: { service: true, training: false, at: new Date().toISOString() }, ageGate: 'adult', diabetesType: 'type1', birth: { day: '', month: '', year: '' }, units: 'mgdl', body: { height: '', heightUnit: 'cm', weight: '', weightUnit: 'kg', measured: 'today' }, rapid: [], basal: [], insulinOther: false, insulinUnknown: false, pumpOther: '', sensorOther: '', ratios: { unknown: true, periods: [], correction: '', target: '70-180' }, history: { notes: '' }, routine: { checkInTimes: [] }, companion: { avatar: 'sage', name: 'Stedio', style: 'warm' }, checkIns: { frequency: 'moreAtFirst' } };
const PW = 'correct horse battery';
const run = Date.now().toString(36);
const DOWN = [131, 128, 124, 118, 113, 106, 101, 97, 92, 88, 85, 83, 82, 80, 78, 75, 73, 70, 66, 63, 61, 61];
const UP = [64, 67, 71, 75, 79, 84];

const server = http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, 'index.html');
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
}).listen(8090, async () => {
  const browser = await chromium.launch();
  const errors = [];
  try {
    const signUp = async (email, lang, name) => {
      await api('/auth/sign-up', { method: 'POST', body: { email, password: PW } });
      const tk = (await api('/auth/sign-in', { method: 'POST', body: { email, password: PW } })).json.access_token;
      const docs = (await api('/consent?supports=health', { token: tk })).json;
      await api('/consent/accept', { method: 'POST', token: tk, body: { versions: Object.fromEntries(docs.documents.map((x) => [x.kind, x.version])), at: new Date().toISOString() } });
      await api('/consent/ai', { method: 'POST', token: tk, body: { at: new Date().toISOString() } });
      await api('/profile', { method: 'PUT', token: tk, body: { locale: lang, answers: { ...ANSWERS, companion: { ...ANSWERS.companion, callMe: name } } } });
      return tk;
    };
    const readings = async (tk, values, endMinAgo, tag, step = 5) => {
      const items = values.map((v, i) => ({ sample_id: `low-${tag}-${run}-${i}`, measured_at: new Date(Date.now() - (endMinAgo + (values.length - 1 - i) * step) * 60000).toISOString(), value: v, unit: 'mg/dL', method: 'sensor' }));
      return api('/glucose/import', { method: 'POST', token: tk, body: { store: 'health_connect', items } });
    };
    // AXE=1: axe-core WCAG 2.0-2.2 A and AA rules on each state (PM-866).
    const axe = async (page, name) => {
      if (!process.env.AXE) return;
      await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
      const res = await page.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
      ok(`axe ${name}`, !res.violations.length, res.violations.map((v) => `${v.id} ${v.nodes.length}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' , ')}`).join(' / '));
    };
    const open = async (email, lang, scheme, at) => {
      const signed = (await api('/auth/sign-in', { method: 'POST', body: { email, password: PW } })).json;
      const stored = { refreshToken: signed.refresh_token, email, hasProfile: true, access: { token: signed.access_token, until: Date.now() + 10 * 60000 } };
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, locale: lang === 'he' ? 'he-IL' : 'en-US', deviceScaleFactor: 2 });
      await ctx.addInitScript(([st, prefs]) => {
        if (sessionStorage.getItem('seeded')) return;
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem('steady.session', JSON.stringify(st));
        localStorage.setItem('steady.preferences', JSON.stringify(prefs));
      }, [stored, { locale: lang, takeBreak: false, appearance: scheme === 'dark' ? 'night' : 'day' }]);
      const page = await ctx.newPage(); page.on('pageerror', (e) => !/findNodeHandle/.test(e.message) && errors.push(e.message)); page.setDefaultTimeout(10000);
      await page.goto(`http://localhost:8090${at}`);
      await page.waitForTimeout(4000);
      return { page, ctx };
    };
    for (const [lang, scheme] of [['en', 'light'], ['he', 'dark'], ['en', 'dark'], ['he', 'light']]) {
      const tag = `${lang}-${scheme}`;
      const email = `low-${tag}-${run}@example.com`;
      const tk = await signUp(email, lang, 'Guy');
      ok(`${tag}: readings stored`, (await readings(tk, DOWN, 1, tag)).status < 300);
      const alertAt = new Date(Date.now() - 6 * 60000).toISOString();
      const { page, ctx } = await open(email, lang, scheme, `/low?at=${encodeURIComponent(alertAt)}`);
      const text = await page.evaluate(() => document.body.innerText);
      ok(`${tag}: reading and below-range badge`, /61/.test(text) && (lang === 'en' ? /Below range/.test(text) : /מתחת לטווח/.test(text)), text.slice(0, 120).replace(/\n/g, ' | '));
      ok(`${tag}: general rule`, lang === 'en' ? /About 15 g of fast-acting sugar/.test(text) && /care plan and care team come first/.test(text) : /כ-15 גרם סוכר מהיר/.test(text));
      ok(`${tag}: emergency number`, lang === 'en' ? /Call\W*911/.test(text) : /101|911|112/.test(text), text.slice(-240).replace(/\n/g, ' | '));
      await page.screenshot({ path: path.join(out, `${tag}-a-low.png`), fullPage: true });
      await axe(page, `${tag} low`);
      // I took sugar -> sheet -> save 20 g of juice.
      await page.getByText(lang === 'en' ? 'I took sugar' : 'לקחתי סוכר', { exact: true }).click();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(out, `${tag}-b-took-empty.png`) });
      await page.getByRole('textbox').first().fill('20');
      await page.screenshot({ path: path.join(out, `${tag}-b-took.png`) });
      await axe(page, `${tag} took sheet`);
      await page.getByText(lang === 'en' ? 'Save' : 'שמירה', { exact: true }).last().click();
      await page.waitForTimeout(2500);
      const meals = (await api(`/records?kind=meal&since=${encodeURIComponent(new Date(Date.now() - 3600000).toISOString())}&until=${encodeURIComponent(new Date(Date.now() + 60000).toISOString())}`, { token: tk })).json;
      const m = Array.isArray(meals) ? meals[0] : meals?.items?.[0];
      ok(`${tag}: juice saved as a meal`, m && m.data.carbs_total_g === 20 && m.data.items[0].name === (lang === 'en' ? 'Juice' : 'מיץ'), JSON.stringify(m?.data ?? meals).slice(0, 160));
      // Back in range: newer readings above the person's low.
      await readings(tk, UP.slice(-2), 0, `${tag}-up`, 0.25);
      await page.reload();
      await page.waitForTimeout(4000);
      const back = await page.evaluate(() => document.body.innerText);
      ok(`${tag}: back in range shows what happened`, lang === 'en' ? /Back in your range at/.test(back) && /What happened/.test(back) && /20 g/.test(back) : /חזרת לטווח שלך/.test(back) && /מה קרה/.test(back) && /20/.test(back), back.slice(0, 160).replace(/\n/g, ' | '));
      await page.screenshot({ path: path.join(out, `${tag}-c-back.png`), fullPage: true });
      await axe(page, `${tag} back in range`);
      await ctx.close();
      // A parent viewing their child's low: no logging buttons, the child's name.
      if (scheme === 'dark') {
        const kidMail = `low-kid-${tag}-${run}@example.com`; const kid = await signUp(kidMail, lang, 'Yonatan');
        const inv = (await api('/sharing/invites', { method: 'POST', token: kid, body: { scopes: ['glucose', 'insights', 'journal', 'profile'], consent: true, relation: 'family' } })).json;
        await api('/sharing/accept', { method: 'POST', token: tk, body: { code: inv.code } });
        await readings(kid, DOWN.slice(0, -2).concat([59, 58]), 1, `${tag}-kid`);
        const kidId = (await api('/auth/me', { token: kid })).json.id;
        const p2 = await open(email, lang, scheme, `/view-as?id=${kidId}&name=Yonatan&scopes=glucose,insights,journal,profile`);
        await p2.page.waitForURL(/overview/, { timeout: 15000 }).catch(() => {});
        await p2.page.waitForTimeout(3000);
        await p2.page.evaluate(() => { window.history.pushState({}, '', '/low'); window.dispatchEvent(new PopStateEvent('popstate')); });
        await p2.page.waitForTimeout(4000);
        const pt = await p2.page.evaluate(() => document.body.innerText);
        ok(`${tag}: parent sees the child's low without logging`, /Yonatan|יונתן/.test(pt) && /58/.test(pt) && !/I took sugar|לקחתי סוכר/.test(pt), pt.slice(0, 160).replace(/\n/g, ' | '));
        await p2.page.screenshot({ path: path.join(out, `${tag}-d-parent.png`), fullPage: true });
        await axe(p2.page, `${tag} parent`);
        await p2.ctx.close();
      }
    }
  } catch (e) {
    ok('run', false, e.stack);
  } finally {
    ok('no page errors', errors.length === 0, errors.slice(0, 3).join(' / '));
    console.log(results.join('\n'));
    await browser.close();
    server.close();
  }
});
