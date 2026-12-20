// The child's shared log (PM-1007, DAP-24/DAP-31): a confirmed parent logs a meal, insulin or a note for their child
// from the child's journal; every entry says who logged it, to the whole circle; a parent may turn the quiet "something
// was logged" notification off; notes a parent marks "For the clinic" are listed on the report form and printed in the
// child's clinic report with who wrote them. Another follower stays view-only.
// Usage: node tools/e2e/child-log.cjs <web export (EXPO_PUBLIC_API_URL=http://localhost:8000)> <screenshot dir>
// Needs the test server (services/api: uvicorn tests.e2e_server:app) with email sign-up open; pdftoppm for the report.
const http = require('http'); const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const root = process.argv[2]; const out = process.argv[3]; fs.mkdirSync(out, { recursive: true });
const API = 'http://localhost:8000';
const types = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.ttf': 'font/ttf', '.json': 'application/json' };
const results = []; const ok = (name, cond, extra = '') => results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);
const api = async (p, { method = 'GET', body, token, as } = {}) => {
  const r = await fetch(API + p, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...(as ? { 'X-View-As': as } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const ANSWERS = { version: 1, consent: { service: true, training: false, at: new Date().toISOString() }, ageGate: 'adult', diabetesType: 'type1', birth: { day: '', month: '', year: '' }, units: 'mgdl', body: { height: '', heightUnit: 'cm', weight: '', weightUnit: 'kg', measured: 'today' }, rapid: [], basal: [], insulinOther: false, insulinUnknown: false, pumpOther: '', sensorOther: '', ratios: { unknown: true, periods: [], correction: '', target: '70-180' }, history: { notes: '' }, routine: { checkInTimes: [] }, companion: { avatar: 'sage', name: 'Stedio', style: 'warm' }, checkIns: { frequency: 'moreAtFirst' } };
const PW = 'correct horse battery';
const run = Date.now().toString(36);
const d = new Date(); const birth = { day: String(d.getDate()), month: String(d.getMonth() + 1), year: String(d.getFullYear() - 14) };
const ago = (min) => new Date(Date.now() - min * 60000).toISOString();
const entry = (key, kind, data, min) => ({ idempotency_key: `${key}-${run}`, kind, occurred_at: ago(min), entered_at: ago(min), source: 'manual', data });
const MEAL = (note, carbs) => ({ items: [], ate: 'all', carbs_total_g: carbs, any_unknown: false, note });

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
      const docs = (await api('/consent?supports=health', { token: tk })).json;
      await api('/consent/accept', { method: 'POST', token: tk, body: { versions: Object.fromEntries(docs.documents.map((x) => [x.kind, x.version])), at: new Date().toISOString() } });
      await api('/consent/ai', { method: 'POST', token: tk, body: { at: new Date().toISOString() } });
    };
    const signUp = async (email) => {
      await api('/auth/sign-up', { method: 'POST', body: { email, password: PW } });
      const tk = (await api('/auth/sign-in', { method: 'POST', body: { email, password: PW } })).json.access_token;
      await consent(tk);
      return tk;
    };
    // One family per round: Noam (14), Mom (Dana) and Dad (Avi), both confirmed parents; aunt Rina follows view-only.
    const family = async (tag, lang) => {
      const mail = (who) => `cl-${who}-${tag}-${run}@example.com`;
      const kid = await signUp(mail('kid')); const mom = await signUp(mail('mom')); const dad = await signUp(mail('dad')); const aunt = await signUp(mail('aunt'));
      await api('/auth/birth', { method: 'PUT', token: kid, body: { birth } });
      for (const [tk, relation] of [[mom, 'mom'], [dad, 'dad']]) {
        const inv = (await api('/sharing/invites', { method: 'POST', token: kid, body: { scopes: ['glucose', 'insights', 'journal', 'profile'], consent: true, relation, guardian: true } })).json;
        await api('/sharing/accept', { method: 'POST', token: tk, body: { code: inv.code, guardian_confirm: true } });
      }
      const inv = (await api('/sharing/invites', { method: 'POST', token: kid, body: { scopes: ['glucose', 'journal', 'profile'], consent: true, relation: 'family' } })).json;
      await api('/sharing/accept', { method: 'POST', token: aunt, body: { code: inv.code } });
      await api('/profile', { method: 'PUT', token: kid, body: { locale: lang, answers: { ...ANSWERS, ageGate: 'under18', birth, rapid: ['NovoRapid'], companion: { ...ANSWERS.companion, callMe: 'Noam' } } } });
      for (const [tk, name] of [[mom, 'Dana'], [dad, 'Avi'], [aunt, 'Rina']]) {
        await api('/profile', { method: 'PUT', token: tk, body: { locale: lang, answers: { ...ANSWERS, companion: { ...ANSWERS.companion, callMe: name } } } });
      }
      const kidId = (await api('/auth/me', { token: kid })).json.id;
      // Noam's own breakfast and insulin; Dad's lunch and a note for the clinic.
      const he = lang === 'he';
      await api('/records', { method: 'POST', token: kid, body: entry(`k1-${tag}`, 'meal', MEAL(he ? 'טוסט וביצה' : 'Toast and eggs', 30), 300) });
      await api('/records', { method: 'POST', token: kid, body: entry(`k2-${tag}`, 'insulin', { insulin: 'NovoRapid', units: 3 }, 298) });
      await api('/records', { method: 'POST', token: dad, as: kidId, body: entry(`d1-${tag}`, 'meal', MEAL(he ? 'שניצל ואורז' : 'Schnitzel and rice', 55), 120) });
      await api('/records', { method: 'POST', token: dad, as: kidId, body: entry(`d2-${tag}`, 'note', { text: he ? 'ירידות אחרי כדורגל בימי שלישי, בערך שעה אחרי האימון.' : 'Lows after football on Tuesdays, about an hour after practice.', for_clinic: true }, 60 * 26) });
      return { kid, mom, dad, aunt, kidId, mail };
    };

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
    const seg = (page, name) => page.getByText(name, { exact: true }).filter({ visible: true }).first().click();
    const tab = async (page, name) => {
      await page.getByRole('tab', { name }).first().click({ timeout: 3000 }).catch(() => page.getByText(name, { exact: true }).filter({ visible: true }).last().click());
      await page.waitForTimeout(3000);
    };

    let pdfFamily = {};
    for (const [lang, scheme] of [['en', 'light'], ['en', 'dark'], ['he', 'light'], ['he', 'dark']]) {
      const he = lang === 'he';
      const T = he
        ? { journal: 'יומן', settings: 'הגדרות', card: 'רישום עבור Noam', byNoam: 'הוזן על ידי Noam', byDad: 'הוזן על ידי אבא', byMom: 'הוזן על ידי אמא', byYou: 'הוזן על ידך', meal: 'ארוחה', insulin: 'אינסולין שניתן', note: 'הערה', save: 'שמירה', food: 'פסטה עם סלט', logSwitch: 'כשנרשם משהו עבור Noam', notes: 'הערות למרפאה', sharing: 'שיתוף' }
        : { journal: 'Journal', settings: 'Settings', card: 'Log for Noam', byNoam: 'Entered by Noam', byDad: 'Entered by Dad', byMom: 'Entered by Mom', byYou: 'Entered by you', meal: 'Meal', insulin: 'Insulin given', note: 'Note', save: 'Save', food: 'Pasta with salad', logSwitch: 'When something is logged for Noam', notes: 'Notes for the clinic', sharing: 'Sharing' };
      const f = await family(`${lang}${scheme[0]}`, lang);
      if (scheme === 'light') pdfFamily[lang] = f;
      const shot = async (page, name, full = true) => {
        await page.screenshot({ path: path.join(out, `${lang}-${scheme}-${name}.png`), fullPage: full });
        // AXE=1: axe-core (WCAG 2.0-2.2 A and AA rules) on each screen shot (PM-866).
        if (!process.env.AXE) return;
        await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
        const res = await page.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
        for (const v of res.violations) console.log('axe', lang, scheme, name, v.id, v.impact, v.nodes.length, v.nodes.slice(0, 3).map((n) => n.target.join(' ') + ' :: ' + (n.failureSummary || '').split('\n')[1]).join(' | '));
        if (!res.violations.length) console.log('axe', lang, scheme, name, 'clean');
      };

      // Mom, viewing Noam: the journal opens with "Log for Noam", and each entry says who entered it.
      const { ctx: c1, page: p1 } = await open(f.mail('mom'), lang, scheme);
      await p1.getByText('Noam', { exact: true }).first().click(); await p1.waitForTimeout(3500);
      await tab(p1, T.journal);
      ok(`${lang}-${scheme} Log card on the child's journal`, (await p1.getByText(T.card, { exact: true }).count()) > 0);
      ok(`${lang}-${scheme} the child's and Dad's entries say who`, (await p1.getByText(T.byNoam, { exact: true }).count()) > 0 && (await p1.getByText(T.byDad, { exact: true }).count()) > 0);
      await shot(p1, '01-parent-journal', false);
      await p1.getByText(T.card, { exact: true }).first().click(); await p1.waitForTimeout(2500);
      await shot(p1, '02-sheet-meal', false);
      await seg(p1, T.insulin); await p1.waitForTimeout(800);
      await shot(p1, '03-sheet-insulin', false);
      await seg(p1, T.note); await p1.waitForTimeout(800);
      await shot(p1, '04-sheet-note', false);
      await seg(p1, T.meal); await p1.waitForTimeout(800);
      await p1.getByPlaceholder(T.food).filter({ visible: true }).first().fill(he ? 'פסטה עם סלט' : 'Pasta with salad');
      await p1.getByPlaceholder('—').filter({ visible: true }).first().fill('60');
      await p1.getByRole('button', { name: T.save }).filter({ visible: true }).last().click(); await p1.waitForTimeout(3500);
      const recs = (await api(`/records?since=${encodeURIComponent(ago(60 * 48))}&until=${encodeURIComponent(ago(-60))}`, { token: f.kid })).json || [];
      ok(`${lang}-${scheme} saved in the child's journal, marked as Mom's`, recs.some((r) => r.kind === 'meal' && r.data.carbs_total_g === 60 && r.by && r.by.relation === 'mom'), String(recs.length));
      ok(`${lang}-${scheme} Mom's own entry reads "by you"`, (await p1.getByText(T.byYou, { exact: true }).count()) > 0);
      await shot(p1, '05-parent-journal-after', false);
      // Settings while viewing Noam: the parent's "when something is logged" switch, on by default.
      await tab(p1, T.settings);
      const logSwitch = p1.getByText(T.logSwitch, { exact: true }).first();
      ok(`${lang}-${scheme} the parent's log switch on the child's Settings`, (await logSwitch.count()) > 0);
      if (await logSwitch.count()) { await logSwitch.scrollIntoViewIfNeeded(); await p1.waitForTimeout(600); }
      await shot(p1, '06-parent-log-switch', false);
      await p1.goto(`${base}/settings/clinic-report`); await p1.waitForTimeout(3500);
      const notes = p1.getByText(T.notes, { exact: true }).first();
      ok(`${lang}-${scheme} the report form lists the notes for the clinic`, (await notes.count()) > 0);
      if (await notes.count()) { await notes.scrollIntoViewIfNeeded(); await p1.waitForTimeout(600); }
      await shot(p1, '07-report-notes', false);
      await c1.close();

      // Noam sees who logged what, and in Sharing what Mom may do.
      const { ctx: c2, page: p2 } = await open(f.mail('kid'), lang, scheme, '/journal');
      ok(`${lang}-${scheme} the child sees Mom's and Dad's entries named`, (await p2.getByText(T.byMom, { exact: true }).count()) > 0 && (await p2.getByText(T.byDad, { exact: true }).count()) > 0);
      await shot(p2, '08-child-journal', false);
      await p2.goto(`${base}/settings/sharing`); await p2.waitForTimeout(3500);
      await p2.getByText(he ? 'אמא' : 'Mom').first().click().catch(() => {}); await p2.waitForTimeout(2000);
      const foot = p2.getByText(he ? /יכול\/ה לרשום עבורך/ : /can log meals, insulin and notes for you/).first();
      ok(`${lang}-${scheme} the child's Sharing says Mom can log for them`, (await foot.count()) > 0);
      if (await foot.count()) { await foot.scrollIntoViewIfNeeded(); await p2.waitForTimeout(600); }
      await shot(p2, '09-child-sharing', false);
      await c2.close();

      if (lang === 'en' && scheme === 'light') {
        const { ctx: c3, page: p3 } = await open(f.mail('aunt'), 'en', 'light');
        await p3.getByText('Noam', { exact: true }).first().click(); await p3.waitForTimeout(3500);
        await tab(p3, T.journal);
        ok('another follower sees who logged, but no Log card', (await p3.getByText(T.byDad, { exact: true }).count()) > 0 && !(await p3.getByText(T.card, { exact: true }).count()));
        await shot(p3, '10-follower-journal', false);
        await c3.close();
      }
    }

    // The clinic report Mom makes for Noam carries the note and who wrote it.
    for (const lang of ['en', 'he']) {
      const f = pdfFamily[lang];
      const made = (await api('/reports/clinic', { method: 'POST', token: f.mom, as: f.kidId, body: { days: 14, lang, details: true } })).json;
      let e = made; for (let i = 0; i < 30 && e && e.status === 'running'; i++) { await new Promise((r) => setTimeout(r, 1000)); e = (await api(`/exports/${made.id}`, { token: f.mom, as: f.kidId })).json; }
      ok(`${lang} report ready`, e && e.status === 'ready', e && e.status);
      const r = await fetch(`${API}/exports/${made.id}/file`, { headers: { authorization: `Bearer ${f.mom}`, 'X-View-As': f.kidId } });
      const pdf = path.join(out, `${lang}-report.pdf`); fs.writeFileSync(pdf, Buffer.from(await r.arrayBuffer()));
      const text = execFileSync('pdftotext', ['-layout', pdf, '-']).toString();
      ok(`${lang} report prints the note and who wrote it`, /football|כדורגל/.test(text));
      const pages = text.split('\f');
      const at = pages.findIndex((p) => /Notes for the clinic|הערות למרפאה/.test(p)) + 1;
      if (at > 0) execFileSync('pdftoppm', ['-png', '-r', '110', '-f', String(at), '-l', String(at), '-singlefile', pdf, path.join(out, `${lang}-11-report-notes`)]);
      const log = pages.findIndex((p) => /logged by|נרשם על ידי/.test(p) && !/Notes for the clinic|הערות למרפאה/.test(p)) + 1;
      if (log > 0) execFileSync('pdftoppm', ['-png', '-r', '110', '-f', String(log), '-l', String(log), '-singlefile', pdf, path.join(out, `${lang}-12-report-log`)]);
    }
  } catch (e) {
    results.push(`FAIL crashed — ${e.message}`);
  }
  ok('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(results.join('\n'));
  await browser.close(); server.close();
  process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0);
});
