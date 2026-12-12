// A confirmed parent manages their child's clinic and tests (PM-852, Guy 12 Dec 2026): on Settings while viewing the
// child, a "Clinic & tests" row opens the child's test results and clinic report. The parent reads a lab report into
// the child's results (marked "Added by a parent", which the child sees too) and makes the child's clinic report.
// Another follower has no row.
// Usage: node tools/e2e/parent-labs.cjs <web export (EXPO_PUBLIC_API_URL=http://localhost:8000)> <screenshot dir>
// Needs the test server (services/api: uvicorn tests.e2e_server:app) with email sign-up open.
const http = require('http'); const fs = require('fs'); const path = require('path');
const { chromium } = require('playwright');
const root = process.argv[2]; const out = process.argv[3]; fs.mkdirSync(out, { recursive: true });
const API = 'http://localhost:8000';
const types = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.ttf': 'font/ttf', '.json': 'application/json' };
const results = []; const ok = (name, cond, extra = '') => results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);
const api = async (p, { method = 'GET', body, token } = {}) => {
  const r = await fetch(API + p, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const ANSWERS = { version: 1, consent: { service: true, training: false, at: new Date().toISOString() }, ageGate: 'adult', diabetesType: 'type1', birth: { day: '', month: '', year: '' }, units: 'mgdl', body: { height: '', heightUnit: 'cm', weight: '', weightUnit: 'kg', measured: 'today' }, rapid: [], basal: [], insulinOther: false, insulinUnknown: false, pumpOther: '', sensorOther: '', ratios: { unknown: true, periods: [], correction: '', target: '70-180' }, history: { notes: '' }, routine: { checkInTimes: [] }, companion: { avatar: 'sage', name: 'Stedio', style: 'warm' }, checkIns: { frequency: 'moreAtFirst' } };
const PW = 'correct horse battery';
const run = Date.now().toString(36);
const d = new Date(); const birth = { day: String(d.getDate()), month: String(d.getMonth() + 1), year: String(d.getFullYear() - 14) };
const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// A tiny valid PNG (1x1), standing in for a photo of a report; the test server's reader returns three results.
const photo = path.join(out, 'report.png');
fs.writeFileSync(photo, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));

const server = http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, 'index.html');
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
}).listen(8090, async () => {
  const base = 'http://localhost:8090';
  const browser = await chromium.launch();
  const errors = [];
  try {
    const consent = async (tk) => {
      const docs = (await api('/consent', { token: tk })).json;
      await api('/consent/accept', { method: 'POST', token: tk, body: { versions: Object.fromEntries(docs.documents.map((x) => [x.kind, x.version])), at: new Date().toISOString() } });
      await api('/consent/ai', { method: 'POST', token: tk, body: { at: new Date().toISOString() } });
    };
    const signUp = async (email) => {
      await api('/auth/sign-up', { method: 'POST', body: { email, password: PW } });
      return (await api('/auth/sign-in', { method: 'POST', body: { email, password: PW } })).json.access_token;
    };
    const kidMail = `pl-kid-${run}@example.com`; const momMail = `pl-mom-${run}@example.com`; const auntMail = `pl-aunt-${run}@example.com`;
    const kid = await signUp(kidMail); const mom = await signUp(momMail); const aunt = await signUp(auntMail);
    await consent(kid); await consent(mom); await consent(aunt);
    await api('/auth/birth', { method: 'PUT', token: kid, body: { birth } });
    const inv = (await api('/sharing/invites', { method: 'POST', token: kid, body: { scopes: ['glucose', 'insights', 'journal', 'profile'], consent: true, relation: 'mom', guardian: true } })).json;
    await api('/sharing/accept', { method: 'POST', token: mom, body: { code: inv.code, guardian_confirm: true } });
    const inv2 = (await api('/sharing/invites', { method: 'POST', token: kid, body: { scopes: ['glucose', 'journal', 'profile'], consent: true, relation: 'family' } })).json;
    await api('/sharing/accept', { method: 'POST', token: aunt, body: { code: inv2.code } });
    await api('/profile', { method: 'PUT', token: kid, body: { locale: 'en', answers: { ...ANSWERS, ageGate: 'under18', birth, companion: { ...ANSWERS.companion, callMe: 'Noam' } } } });
    await api('/profile', { method: 'PUT', token: mom, body: { locale: 'en', answers: { ...ANSWERS, companion: { ...ANSWERS.companion, callMe: 'Dana' } } } });
    await api('/profile', { method: 'PUT', token: aunt, body: { locale: 'en', answers: { ...ANSWERS, companion: { ...ANSWERS.companion, callMe: 'Rina' } } } });
    // A result the child added earlier, so the list has one of each.
    const earlier = { test: 'ldl', name: 'LDL cholesterol', value: 92, unit: 'mg/dL', taken_on: '2026-09-14', source: 'lab_report', range_text: '<100' };
    await api('/records', { method: 'POST', token: kid, body: { idempotency_key: `pl-${run}-k1`, kind: 'lab', occurred_at: '2026-09-14T08:00:00Z', entered_at: new Date().toISOString(), source: 'manual', data: earlier } });
    const viewing = (await api('/sharing', { token: mom })).json.viewing[0];
    ok('API: the confirmed parent may act', viewing.parent_acts === true);
    ok('API: another follower may not', (await api('/sharing', { token: aunt })).json.viewing[0].parent_acts === false);

    // Signed in as on the phone (the web build sends sign-in to the website): the stored session, then the app.
    const open = async (email, lang, scheme, at = '/overview') => {
      const signed = (await api('/auth/sign-in', { method: 'POST', body: { email, password: PW } })).json;
      const stored = { refreshToken: signed.refresh_token, email, hasProfile: true, access: { token: signed.access_token, until: Date.now() + 10 * 60000 } };
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, locale: lang === 'he' ? 'he-IL' : 'en-US', deviceScaleFactor: 2 });
      await ctx.addInitScript(([st, prefs]) => {
        if (sessionStorage.getItem('seeded')) return;
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem('steady.session', JSON.stringify(st));
        localStorage.setItem('steady.preferences', JSON.stringify(prefs));
      }, [stored, { locale: lang, takeBreak: false, appearance: scheme }]);
      const page = await ctx.newPage(); page.on('pageerror', (e) => !/findNodeHandle/.test(e.message) && errors.push(e.message)); page.setDefaultTimeout(8000);
      await page.goto(base + at); await page.waitForTimeout(6000);
      await page.getByText(lang === 'he' ? 'אחר כך' : 'Later', { exact: true }).first().click({ timeout: 1500 }).catch(() => {});
      return { ctx, page };
    };
    const viewNoamSettings = async (page, he, who = 'Noam') => {
      // Sundial: "Me | Noam" at the top of Overview switches the person.
      await page.getByText(who, { exact: true }).first().click(); await page.waitForTimeout(3500);
      const s = he ? 'הגדרות' : 'Settings';
      await page.getByRole('tab', { name: s }).first().click({ timeout: 3000 }).catch(() => page.getByText(s, { exact: true }).last().click());
      await page.waitForTimeout(3000);
    };

    for (const [lang, scheme] of [['en', 'light'], ['en', 'dark'], ['he', 'light'], ['he', 'dark']]) {
      const he = lang === 'he';
      const T = he
        ? { lead: 'כהורה של Noam אפשר להוסיף תוצאות בדיקות', row: 'מרפאה ובדיקות', results: 'הבדיקות של Noam', report: 'דוח למרפאה של Noam', choose: 'בחירת תמונות', review: 'בדיקת התוצאות', save: 'שמירת 3 תוצאות', byParent: 'נוסף על ידי הורה', create: 'ליצור ולשתף' }
        : { lead: "As Noam's parent you can add test results", row: 'Clinic & tests', results: "Noam's test results", report: "Report for Noam's clinic", choose: 'Choose photos', review: 'Check the results', save: 'Save 3 results', byParent: 'Added by a parent', create: 'Create and share' };
      for (const tk of [kid, mom, aunt]) {
        const prof = (await api('/profile', { token: tk })).json;
        await api('/profile', { method: 'PUT', token: tk, body: { locale: lang, answers: prof.answers } });
      }
      // Each round starts without the parent's results of the round before.
      await api(`/labs/day/${ymd}`, { method: 'DELETE', token: kid });
      const shot = (page, name, full = true) => page.screenshot({ path: path.join(out, `${lang}-${scheme}-${name}.png`), fullPage: full });
      const { ctx: c1, page: p1 } = await open(momMail, lang, scheme);
      await viewNoamSettings(p1, he);
      const row = p1.getByText(T.row, { exact: true }).first();
      ok(`${lang}-${scheme} the lead says what the parent can do`, (await p1.getByText(new RegExp(T.lead)).count()) > 0);
      ok(`${lang}-${scheme} Clinic & tests row on the child's Settings`, await row.isVisible().catch(() => false));
      await shot(p1, '00-viewer-lead', false);
      await row.scrollIntoViewIfNeeded(); await p1.mouse.move(195, 500); await p1.mouse.wheel(0, 300); await p1.waitForTimeout(800);
      await shot(p1, '01-viewer-settings', false);
      await row.click(); await p1.waitForTimeout(2500);
      ok(`${lang}-${scheme} clinic page has the child's results and report`, (await p1.getByText(T.results, { exact: true }).count()) > 0 && (await p1.getByText(T.report, { exact: true }).count()) > 0);
      await shot(p1, '02-clinic');
      await p1.getByText(T.results, { exact: true }).first().click(); await p1.waitForTimeout(3000);
      await shot(p1, '03-labs');
      const chooser = p1.waitForEvent('filechooser');
      await p1.getByRole('button', { name: T.choose }).first().click();
      await (await chooser).setFiles(photo);
      await p1.getByText(T.review, { exact: true }).first().waitFor({ timeout: 15000 });
      await p1.waitForTimeout(800);
      await shot(p1, '04-review');
      await p1.getByRole('button', { name: T.save }).first().click();
      await p1.waitForTimeout(3500);
      const labs = (await api('/labs', { token: kid })).json || [];
      ok(`${lang}-${scheme} saved in the child's results, marked as the parent's`, labs.filter((r) => r.by_parent).length === 3 && labs.length === 4, String(labs.length));
      ok(`${lang}-${scheme} nothing saved in the parent's own account`, ((await api('/labs', { token: mom })).json || []).length === 0);
      await shot(p1, '05-labs-after');
      await p1.goto(`${base}/labs/${ymd}`); await p1.waitForTimeout(3500);
      ok(`${lang}-${scheme} the date says a parent added it`, (await p1.getByText(new RegExp(T.byParent, "i")).count()) > 0);
      await shot(p1, '06-day');
      await p1.goto(`${base}/settings/clinic-report`); await p1.waitForTimeout(3500);
      ok(`${lang}-${scheme} report form carries the child's name`, (await p1.getByText(T.report, { exact: true }).count()) > 0);
      await shot(p1, '07-report-form');
      await p1.getByText(T.create, { exact: true }).last().click(); await p1.waitForTimeout(6000);
      await shot(p1, '08-report-ready', false);
      await c1.close();

      // The child sees the results their parent added.
      const { ctx: c3, page: p3 } = await open(kidMail, lang, scheme, `/labs/${ymd}`);
      ok(`${lang}-${scheme} the child sees "added by a parent"`, (await p3.getByText(new RegExp(T.byParent, "i")).count()) > 0);
      await shot(p3, '09-child-day');
      await c3.close();

      if (lang === 'en' && scheme === 'light') {
        const { ctx: c2, page: p2 } = await open(auntMail, 'en', 'light');
        await viewNoamSettings(p2, false);
        ok('another follower sees no Clinic & tests row', !(await p2.getByText(T.row, { exact: true }).count()));
        await c2.close();
      }
    }

    // Before the child accepted the privacy version that covers it (Guy, 12 Dec 2026: his PDF upload for his son "did
    // nothing"), the parent is told so up front, with no file to pick that the server would refuse.
    const talMail = `pl-tal-${run}@example.com`; const dadMail = `pl-dad-${run}@example.com`;
    const tal = await signUp(talMail); const dad = await signUp(dadMail);
    await consent(dad);
    await api('/consent/ai', { method: 'POST', token: tal, body: { at: new Date().toISOString() } });
    await api('/auth/birth', { method: 'PUT', token: tal, body: { birth } });
    const inv3 = (await api('/sharing/invites', { method: 'POST', token: tal, body: { scopes: ['glucose', 'insights', 'journal', 'profile'], consent: true, relation: 'dad', guardian: true } })).json;
    await api('/sharing/accept', { method: 'POST', token: dad, body: { code: inv3.code, guardian_confirm: true } });
    await api('/profile', { method: 'PUT', token: tal, body: { locale: 'en', answers: { ...ANSWERS, ageGate: 'under18', birth, companion: { ...ANSWERS.companion, callMe: 'Tal' } } } });
    await api('/profile', { method: 'PUT', token: dad, body: { locale: 'en', answers: { ...ANSWERS, companion: { ...ANSWERS.companion, callMe: 'Avi' } } } });
    ok('API: the parent is told the child must accept the policy first', (await api('/sharing', { token: dad })).json.viewing[0].parent_wait === 'child_policy');
    const { ctx: c4, page: p4 } = await open(dadMail, 'en', 'light');
    await viewNoamSettings(p4, false, 'Tal');
    await p4.getByText('Clinic & tests', { exact: true }).first().click(); await p4.waitForTimeout(2500);
    await p4.getByText("Tal's test results", { exact: true }).first().click(); await p4.waitForTimeout(3000);
    ok('the parent sees what has to happen first', (await p4.getByText(/Tal needs to open Stedio and accept the updated privacy policy first/).count()) > 0);
    ok('no picker offered while the server would refuse', (await p4.getByRole('button', { name: 'Choose photos' }).count()) === 0);
    await p4.screenshot({ path: path.join(out, 'en-light-10-child-must-accept.png') });
    await consent(tal);
    await p4.reload(); await p4.waitForTimeout(6000);
    ok('once the child accepts, the ways in come back', (await p4.getByText('Choose photos', { exact: true }).count()) > 0);
    await c4.close();
  } catch (e) {
    results.push(`FAIL crashed — ${e.message}`);
  }
  ok('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(results.join('\n'));
  await browser.close(); server.close();
  process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0);
});
