// Visit summaries (DAP-49, DAP-41, PM-1017) end-to-end check against the test server (services/api: uvicorn tests.e2e_server:app,
// with visit_summary.FOLLOWER_POLICY set to the current privacy version so a follower's page can be turned on).
// Usage: node tools/e2e/visit-summary.cjs <web export built with EXPO_PUBLIC_API_URL=http://localhost:8000> <screenshot dir>
// Start from an empty database: it signs up vs-owner@example.com (the parent) and vs-daughter@example.com (who follows).
const http = require('http'); const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const root = process.argv[2]; const out = process.argv[3]; fs.mkdirSync(out, { recursive: true });
const API = 'http://localhost:8000';
const types = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.ttf': 'font/ttf', '.json': 'application/json' };
// AXE=1: axe-core (WCAG 2.0-2.2 A and AA rules) on each form, each violation printed (PM-866).
const axe = async (page, name) => {
  if (!process.env.AXE) return;
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const res = await page.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
  for (const v of res.violations) console.log('axe', name, v.id, v.impact, v.nodes.length, v.nodes.slice(0, 3).map((n) => n.html.slice(0, 300)).join(' | '));
  ok(`axe ${name}`, res.violations.length === 0, res.violations.map((v) => v.id).join(', '));
};
const results = []; const ok = (name, cond, extra = '') => { results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); };
const api = async (p, { method = 'GET', body, token, as } = {}) => {
  const r = await fetch(API + p, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...(as ? { 'x-view-as': as } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const ANSWERS = { version: 1, consent: { service: true, training: false, at: new Date().toISOString() }, ageGate: 'adult', diabetesType: 'type2', birth: { day: '', month: '', year: '' }, units: 'mgdl', body: { height: '', heightUnit: 'cm', weight: '', weightUnit: 'kg', measured: 'today' }, rapid: [], basal: [], insulinOther: false, insulinUnknown: false, pumpOther: '', sensorOther: '', ratios: { unknown: true, periods: [], correction: '', target: '' }, history: { notes: '' }, routine: { checkInTimes: [] }, companion: { avatar: 'sage', name: 'Sol', style: 'warm', callMe: 'Moshe' }, checkIns: { frequency: 'moreAtFirst' }, meds: { list: ['metformin'], items: [] } };
const PW = 'correct horse battery';
const account = async (email) => {
  await api('/auth/sign-up', { method: 'POST', body: { email, password: PW } });
  const tk = (await api('/auth/sign-in', { method: 'POST', body: { email, password: PW } })).json.access_token;
  const docs = (await api('/consent?supports=health', { token: tk })).json;
  await api('/consent/accept', { method: 'POST', token: tk, body: { versions: Object.fromEntries(docs.documents.map((x) => [x.kind, x.version])), at: new Date().toISOString() } });
  return tk;
};
let browser;
const errors = [];
// A signed-in phone (the session as the app keeps it), in a language and look.
async function open(email, lang, scheme, at) {
  const signed = (await api('/auth/sign-in', { method: 'POST', body: { email, password: PW } })).json;
  const stored = { refreshToken: signed.refresh_token, email, hasProfile: true, access: { token: signed.access_token, until: Date.now() + 10 * 60000 } };
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, locale: lang === 'he' ? 'he-IL' : 'en-US', deviceScaleFactor: 2, acceptDownloads: true });
  await ctx.addInitScript(([st, prefs]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('steady.session', JSON.stringify(st));
    localStorage.setItem('steady.preferences', JSON.stringify(prefs));
  }, [stored, { locale: lang, takeBreak: false, appearance: scheme }]);
  const page = await ctx.newPage(); page.on('pageerror', (e) => !/findNodeHandle/.test(e.message) && errors.push(e.message)); page.setDefaultTimeout(8000);
  await page.goto('http://localhost:8091' + at); await page.waitForTimeout(6000);
  await page.getByText(lang === 'he' ? 'אחר כך' : 'Later', { exact: true }).first().click({ timeout: 1500 }).catch(() => {});
  return { ctx, page };
}

const server = http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, 'index.html');
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
}).listen(8091, async () => {
  const base = 'http://localhost:8091';
  browser = await chromium.launch();
  try {
    const tk = await account('vs-owner@example.com');
    await api('/profile', { method: 'PUT', token: tk, body: { locale: 'en', answers: ANSWERS } });
    for (let d = 0; d < 20; d++) {
      for (const [h, kcal, name] of [[8, 350, 'Oatmeal'], [13, 700, 'Greek salad']]) {
        const at = new Date(Date.now() - d * 86400000 - (14 - h) * 3600000).toISOString();
        const items = [{ name, unit: 'g', qty: 200, carbs_g: 40, prov: 'est' }];
        await api('/records', { method: 'POST', token: tk, body: { idempotency_key: `vs-meal-${d}-${h}`, kind: 'meal', occurred_at: at, entered_at: at, source: 'manual', data: { items, ate: 'all', carbs_total_g: 40, kcal_total: kcal, protein_total_g: 20, any_unknown: false } } });
      }
      const at = new Date(Date.now() - d * 86400000 - 2 * 3600000).toISOString();
      await api('/records', { method: 'POST', token: tk, body: { idempotency_key: `vs-walk-${d}`, kind: 'activity', occurred_at: at, entered_at: at, source: 'manual', data: { type: 'walk', minutes: 30, intensity: 'light' } } });
      if (d % 2) await api('/records', { method: 'POST', token: tk, body: { idempotency_key: `vs-med-${d}`, kind: 'habit', occurred_at: at, entered_at: at, source: 'manual', data: { habit: 'meds_taken', name: 'Metformin', done: true } } });
    }

    // 1. The person's own page for the family doctor and the dietitian.
    for (const [lang, scheme, who, want] of [['en', 'light', 'Family doctor', 'Health summary for the family doctor'], ['he', 'dark', 'דיאטנ/ית', 'אוכל']]) {
      await api('/profile', { method: 'PUT', token: tk, body: { locale: lang, answers: ANSWERS } });
      const { ctx, page } = await open('vs-owner@example.com', lang, scheme, '/settings/clinic-report');
      const he = lang === 'he';
      const shot = (name) => page.screenshot({ path: path.join(out, `own-${lang}-${scheme}-${name}.png`), fullPage: true });
      await shot('01-full-report');
      await page.getByText(who, { exact: true }).first().click(); await page.waitForTimeout(800);
      await shot('02-summary-form');
      await axe(page, `own ${lang} ${scheme} form`);
      const make = he ? 'להכין את העמוד' : 'Make the page';
      ok(`${lang}: picking ${who} shows the one-page form`, (await page.getByText(make, { exact: true }).count()) > 0 && (await page.getByText(he ? 'בעמוד' : 'On the page', { exact: true }).count()) > 0);
      ok(`${lang}: habits off by default`, (await page.getByRole('switch', { name: he ? 'הרגלים' : 'Habits' }).getAttribute('aria-checked').catch(() => null)) !== 'true');
      await page.getByText(make, { exact: true }).last().click(); await page.waitForTimeout(5000);
      const download = page.waitForEvent('download', { timeout: 20000 });
      await page.getByText(he ? 'שיתוף הדוח' : 'Share report', { exact: true }).last().click();
      const dl = await download;
      const file = path.join(out, `own-${lang}-page.pdf`);
      await dl.saveAs(file);
      await page.waitForTimeout(1000);
      await shot('03-ready');
      const text = execFileSync('pdftotext', ['-layout', file, '-']).toString();
      ok(`${lang}: PDF is the one-page summary`, text.includes(want), dl.suggestedFilename());
      ok(`${lang}: one page`, execFileSync('pdfinfo', [file]).toString().includes('Pages:           1'));
      await ctx.close();
    }

    // 2. The daughter makes her father's page once he allows it (DAP-41).
    const inv = (await api('/sharing/invites', { method: 'POST', token: tk, body: { scopes: ['glucose', 'journal'], consent: true, consent_version: 'share-2026-12-13', relation: 'family' } })).json;
    const dk = await account('vs-daughter@example.com');
    await api('/sharing/accept', { method: 'POST', token: dk, body: { code: inv.code } });
    const sid = (await api('/sharing', { token: tk })).json.viewers[0].id;
    {
      await api('/profile', { method: 'PUT', token: tk, body: { locale: 'he', answers: ANSWERS } });
      const { ctx, page } = await open('vs-owner@example.com', 'he', 'light', '/settings/sharing');
      await page.getByText('vs-daughter@example.com', { exact: false }).first().click().catch(() => {});
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(out, 'owner-he-01-sharing.png'), fullPage: true });
      await axe(page, 'owner he sharing');
      const sw = page.getByRole('switch', { name: 'להכין עמוד לביקור אצל רופא המשפחה שלך' });
      ok('owner: the switch is on the person\'s row', (await sw.count()) > 0);
      if (await sw.count()) { await sw.first().click(); await page.waitForTimeout(1500); }
      ok('owner: turning it on is saved', (await api('/sharing', { token: tk })).json.viewers[0].may_report === true);
      await ctx.close();
    }
    if (!(await api('/sharing', { token: tk })).json.viewers[0].may_report) await api(`/sharing/${sid}`, { method: 'PATCH', token: tk, body: { may_report: true } });
    {
      await api('/profile', { method: 'PUT', token: dk, body: { locale: 'he', answers: { ...ANSWERS, diabetesType: 'none', meds: { list: [], items: [] }, companion: { ...ANSWERS.companion, callMe: 'Noa' } } } });
      const ownerId = (await api('/sharing', { token: dk })).json.viewing[0].owner_id;
      const { ctx, page } = await open('vs-daughter@example.com', 'he', 'light', `/view-as?id=${ownerId}&name=Moshe`);
      const shot = (name) => page.screenshot({ path: path.join(out, `follower-he-${name}.png`), fullPage: true });
      await shot('01-viewing');
      await page.goto(`${base}/settings/clinic-report`); await page.waitForTimeout(3000);
      await shot('02-form');
      await axe(page, 'follower he form');
      ok('follower: the family doctor page form', (await page.getByText('עמוד לרופא המשפחה של Moshe', { exact: true }).count()) > 0);
      await page.getByText('להכין את העמוד', { exact: true }).last().click(); await page.waitForTimeout(5000);
      const download = page.waitForEvent('download', { timeout: 20000 });
      await page.getByText('שיתוף הדוח', { exact: true }).last().click();
      const dl = await download;
      const file = path.join(out, 'follower-he-page.pdf');
      await dl.saveAs(file);
      await page.waitForTimeout(1000);
      await shot('03-ready');
      const text = execFileSync('pdftotext', ['-layout', file, '-']).toString();
      ok('follower: PDF made with permission, no medicines (profile not shared)', text.includes('באישור') && !text.includes('Metformin'));
      ok('owner sees when it was made', Boolean((await api('/sharing', { token: tk })).json.viewers[0].last_report_at));
      await ctx.close();
    }
  } catch (e) {
    ok('no exception', false, e.stack);
  }
  ok('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(results.join('\n'));
  await browser.close(); server.close();
});
