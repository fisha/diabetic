// Other doctor (PM-1060) end-to-end check against the test server (services/api: uvicorn tests.e2e_server:app).
// Usage: node tools/e2e/other-doctor.cjs <web export built with EXPO_PUBLIC_API_URL=http://localhost:8000> <screenshot dir>
// Signs up od-owner@example.com, imports a cardiologist appointment from the calendar and checks the Next visit card,
// the "Other doctor" choice with its "Which doctor?" field and the one-page PDF, in English and Hebrew, day and night.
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

const DAY = 86400000;
const crypto = require('crypto');
const server = http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, 'index.html');
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
}).listen(8091, async () => {
  browser = await chromium.launch();
  try {
    const tk = await account('od-owner@example.com');
    await api('/profile', { method: 'PUT', token: tk, body: { locale: 'en', answers: ANSWERS } });
    for (let d = 0; d < 20; d++) {
      const at = new Date(Date.now() - d * DAY - 2 * 3600000).toISOString();
      await api('/records', { method: 'POST', token: tk, body: { idempotency_key: `od-walk-${d}`, kind: 'activity', occurred_at: at, entered_at: at, source: 'manual', data: { type: 'walk', minutes: 30, intensity: 'light' } } });
      if (d % 2) await api('/records', { method: 'POST', token: tk, body: { idempotency_key: `od-med-${d}`, kind: 'habit', occurred_at: at, entered_at: at, source: 'manual', data: { habit: 'meds_taken', name: 'Metformin', done: true } } });
    }
    // A cardiologist appointment from the phone's calendar, 9 days ahead.
    const d = new Date(Date.now() + 9 * DAY); d.setHours(17, 45, 0, 0);
    const item = { key: crypto.createHash('sha256').update('e2e:cardio').digest('hex'), title: 'תור לקרדיולוג - ד"ר שטיין', kind: 'doctor', remote: false, starts_at: d.toISOString(), ends_at: new Date(d.getTime() + 30 * 60000).toISOString(), all_day: false };
    const s = await api('/appointments/sync', { method: 'POST', token: tk, body: { window_from: new Date(Date.now() - 30 * DAY).toISOString(), window_to: new Date(Date.now() + 365 * DAY).toISOString(), items: [item] } });
    ok('calendar sync', s.status === 200, String(s.status));
    const v = (await api('/visit', { token: tk })).json;
    ok('next visit from the calendar is another doctor: cardiology', v && v.with_all[0] === 'other_doctor' && v.specialty === 'cardiology', JSON.stringify(v));

    for (const [lang, scheme] of [['he', 'light'], ['en', 'light'], ['he', 'dark'], ['en', 'dark']]) {
      const he = lang === 'he';
      await api('/profile', { method: 'PUT', token: tk, body: { locale: lang, answers: ANSWERS } });
      const { ctx, page } = await open('od-owner@example.com', lang, scheme, '/settings/clinic-report');
      const shot = (name) => page.screenshot({ path: path.join(out, `${lang}-${scheme}-${name}.png`), fullPage: true });
      await page.waitForTimeout(1500);
      await shot('01-form-from-calendar');
      ok(`${lang} ${scheme}: next visit names the cardiologist`, (await page.getByText(he ? 'אצל קרדיולוג/ית' : 'with Cardiologist', { exact: false }).count()) > 0);
      ok(`${lang} ${scheme}: the form starts on Other doctor`, (await page.getByText(he ? 'איזה רופא/ה? (לא חובה)' : 'Which doctor? (optional)', { exact: true }).count()) > 0);
      const field = page.getByTestId('visit-specialty');
      ok(`${lang} ${scheme}: the field shows the specialty`, (await field.inputValue().catch(() => '')) === (he ? 'קרדיולוג/ית' : 'Cardiologist'));
      await axe(page, `${lang} ${scheme} other doctor form`);
      if (scheme === 'light') {
        // Typed in the person's own words; then the page.
        await field.fill(he ? 'רופאת שינה' : 'Sleep doctor');
        await page.waitForTimeout(400);
        const made = page.waitForResponse((r) => r.url().endsWith('/reports/clinic') && r.request().method() === 'POST');
        await page.getByText(he ? 'להכין את העמוד' : 'Make the page', { exact: true }).last().click();
        const job = await (await made).json().catch(() => ({}));
        ok(`${lang}: asked for the other-doctor page`, JSON.parse((await made).request().postData() || '{}').layout === 'other');
        await page.waitForTimeout(6000);
        await shot('02-ready');
        let last = null;
        for (let i = 0; job.id && i < 20 && last?.status !== 'ready'; i++) {
          last = (await api(`/exports/${job.id}`, { token: tk })).json;
          if (last?.status !== 'ready') await new Promise((r) => setTimeout(r, 500));
        }
        if (last?.id) {
          const r = await fetch(`${API}/exports/${last.id}/file`, { headers: { authorization: `Bearer ${tk}` } });
          const file = path.join(out, `${lang}-page.pdf`); fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
          const text = execFileSync('pdftotext', ['-layout', file, '-']).toString();
          ok(`${lang}: PDF titled with the typed doctor`, text.includes(he ? 'שינה' : 'Sleep doctor') && text.includes(he ? 'סיכום בריאות' : 'Health summary'), text.slice(0, 200));
          ok(`${lang}: PDF filename`, (last.filename || '').startsWith('stedio-doctor-visit-'), last.filename);
        } else ok(`${lang}: export made`, false, JSON.stringify(job).slice(0, 200));
      }
      await ctx.close();
    }
    // Saving a visit by hand with Other doctor and a typed specialty.
    {
      const { ctx, page } = await open('od-owner@example.com', 'he', 'light', '/settings/clinic-report');
      await page.getByText('שינוי', { exact: true }).first().click(); await page.waitForTimeout(800);
      await page.screenshot({ path: path.join(out, 'he-light-03-next-visit-edit.png'), fullPage: true });
      ok('edit: Other doctor chip and field shown', (await page.getByTestId('visit-specialty').count()) > 0);
      await axe(page, 'he next visit edit');
      await ctx.close();
    }
  } catch (e) {
    ok('no exception', false, e.stack);
  }
  ok('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(results.join('\n'));
  await browser.close(); server.close();
});
