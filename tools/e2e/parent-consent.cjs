// A confirmed parent approves the updated documents on their child's behalf (Guy, 12 Dec 2026: "a child must be
// linked to a parent, so why does the child have to sign?"). While the child has terms or a privacy version to accept,
// the parent sees an approval card in the child's Clinic & tests and test results, and next to the child in
// Settings > Sharing; approving records it on the child's account as the parent's, and the ways to read a report come back.
// Usage: node tools/e2e/parent-consent.cjs <web export (EXPO_PUBLIC_API_URL=http://localhost:8000)> <screenshot dir>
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
    await api('/consent/ai', { method: 'POST', token: kid, body: { at: new Date().toISOString() } }); await consent(mom); await consent(aunt);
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
    ok('API: the child has documents to accept', viewing.parent_acts === true && viewing.child_pending.includes('privacy'), JSON.stringify(viewing.child_pending));
    ok('API: another follower is not offered it', (await api('/sharing', { token: aunt })).json.viewing[0].child_pending.length === 0);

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

    const kidId = (await api('/auth/me', { token: kid })).json.id;
    const kidDocs = async () => (await api('/consent', { token: kid })).json.pending;
    for (const [lang, scheme] of [['en', 'light'], ['en', 'dark'], ['he', 'light'], ['he', 'dark']]) {
      const he = lang === 'he';
      const T = he
        ? { row: 'מרפאה ובדיקות', results: 'הבדיקות של Noam', card: 'אישור המסמכים המעודכנים עבור Noam', ok: 'אני ההורה של Noam ומאשר/ת בשמו/ה', choose: 'בחירת תמונות', settings: 'הגדרות', sharing: 'שיתוף' }
        : { row: 'Clinic & tests', results: "Noam's test results", card: 'Approve the updated documents for Noam', ok: "I'm Noam's parent and I approve", choose: 'Choose photos', settings: 'Settings', sharing: 'Sharing' };
      for (const tk of [kid, mom, aunt]) {
        const prof = (await api('/profile', { token: tk })).json;
        await api('/profile', { method: 'PUT', token: tk, body: { locale: lang, answers: prof.answers } });
      }
      const shot = (page, name, full = true) => page.screenshot({ path: path.join(out, `${lang}-${scheme}-${name}.png`), fullPage: full });
      // Settings > Sharing, as the parent themselves.
      const { ctx: c0, page: p0 } = await open(momMail, lang, scheme, '/settings/sharing');
      await p0.waitForTimeout(2000);
      ok(`${lang}-${scheme} Sharing shows the approval next to the child`, (await p0.getByText(T.card, { exact: true }).count()) > 0);
      await shot(p0, '01-sharing');
      await c0.close();
      // The child's Clinic & tests and test results, while viewing the child.
      const { ctx: c1, page: p1 } = await open(momMail, lang, scheme);
      await viewNoamSettings(p1, he);
      await p1.getByText(T.row, { exact: true }).first().click(); await p1.waitForTimeout(2500);
      ok(`${lang}-${scheme} Clinic & tests shows the approval`, (await p1.getByText(T.card, { exact: true }).count()) > 0);
      await shot(p1, '02-clinic');
      await p1.getByText(T.results, { exact: true }).first().click(); await p1.waitForTimeout(3000);
      ok(`${lang}-${scheme} test results show the approval instead of the ways in`, (await p1.getByText(T.card, { exact: true }).count()) > 0 && (await p1.getByText(T.choose, { exact: true }).count()) === 0);
      await shot(p1, '03-labs');
      if (lang === 'he' && scheme === 'dark') {
        // The last round approves: the child is asked nothing more, and the record says a parent gave it.
        await p1.getByRole('button', { name: T.ok }).first().click(); await p1.waitForTimeout(3500);
        ok('approved: the child has nothing left to accept', (await kidDocs()).length === 0);
        ok('approved: the ways to read a report come back', (await p1.getByText(T.choose, { exact: true }).count()) > 0);
        await shot(p1, '04-after');
      }
      await c1.close();
    }
  } catch (e) {
    results.push(`FAIL crashed — ${e.message}`);
  }
  ok('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(results.join('\n'));
  await browser.close(); server.close();
  process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0);
});
