// The pump-stopped card never covers the person pill (PM-926, Guy 14 Dec 2026): while viewing a followed person whose
// pump stopped, the red card sat over the pill on Overview, so there was no way back to one's own data. Now the card
// sits under the pill: both are on screen, they do not overlap, the pill comes first in reading order, and a tap on
// "Me" switches back. Also the person's own Overview (no pill) with the card under the status bar.
// Usage: PGURL=postgresql://steady@/steady?host=/tmp/pg node tools/e2e/pump-stop-pill.cjs <web export built with
// EXPO_PUBLIC_API_URL=http://localhost:8000 and EXPO_PUBLIC_WEBSITE_URL=http://localhost:8090> <screenshot dir>
// Against the test server (services/api: uvicorn tests.e2e_server:app) from an empty database, with
// STEADY_CORS_ORIGINS=["http://localhost:8090"], STEADY_ALLOW_EMAIL_SIGN_UP=true, STEADY_REQUIRE_EMAIL_VERIFICATION=false,
// STEADY_REQUIRE_APPROVAL=false. Signs up kid@example.com and parent@example.com. ONLY=he:light runs one look.
const http = require('http'); const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const root = process.argv[2]; const out = process.argv[3]; fs.mkdirSync(out, { recursive: true });
const API = 'http://localhost:8000';
const PG = process.env.PGURL || 'postgresql://steady:steady@localhost:5432/steady_e2e';
const types = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.ttf': 'font/ttf', '.json': 'application/json' };
const results = []; const ok = (name, cond, extra = '') => { results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); };
const api = async (p, { method = 'GET', body, token } = {}) => {
  const r = await fetch(API + p, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const sql = (q) => execFileSync('psql', [PG, '-tAc', q]).toString().trim();
const ANSWERS = { version: 1, consent: { service: true, training: false, at: new Date().toISOString() }, ageGate: 'adult', diabetesType: 'type1', birth: { day: '', month: '', year: '' }, units: 'mgdl', body: { height: '', heightUnit: 'cm', weight: '', weightUnit: 'kg', measured: 'today' }, rapid: [], basal: [], insulinOther: false, insulinUnknown: false, pumpOther: '', sensorOther: '', ratios: { unknown: true, periods: [], correction: '', target: '70-180' }, history: { notes: '' }, routine: { checkInTimes: [] }, companion: { avatar: 'sage', name: 'Noa', style: 'warm' }, checkIns: { frequency: 'moreAtFirst' } };
const PW = 'correct horse battery';
const tab = (page, name) => page.getByRole('tab', { name }).last().click({ timeout: 3000 }).catch(() => page.getByText(name, { exact: true }).last().click());

const server = http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, 'index.html');
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
}).listen(8090, async () => {
  const base = 'http://localhost:8090';
  const browser = await chromium.launch();
  const errors = [];
  try {
    const accept = async (tk) => {
      const docs = (await api('/consent?supports=health', { token: tk })).json;
      await api('/consent/accept?supports=health', { method: 'POST', token: tk, body: { versions: Object.fromEntries(docs.documents.map((d) => [d.kind, d.version])), at: new Date().toISOString() } });
      await api('/consent/ai', { method: 'POST', token: tk, body: { at: new Date().toISOString() } });
    };
    const account = async (email, name) => {
      await api('/auth/sign-up', { method: 'POST', body: { email, password: PW } });
      const tk = (await api('/auth/sign-in', { method: 'POST', body: { email, password: PW } })).json.access_token;
      await api('/profile', { method: 'PUT', token: tk, body: { locale: 'en', answers: { ...ANSWERS, companion: { ...ANSWERS.companion, callMe: name } } } });
      await accept(tk);
      return tk;
    };
    const kid = await account('kid@example.com', 'Yonatan');
    const parent = await account('parent@example.com', 'Guy');
    const kidId = sql("select id from users where email = 'kid@example.com'");
    // The kid's sensor readings every 5 minutes for 4 hours, and the pump suspended (as the CareLink sync stores it).
    const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
    const vals = [];
    for (let m = 240, i = 0; m >= 5; m -= 5, i++) vals.push(`(gen_random_uuid(), '${kidId}', 'cl-pz-g${i}', '${ago(m)}', '${ago(m)}', 'carelink', 'sensor', ${180 + (i % 9) * 12}, 'mg/dL', ${180 + (i % 9) * 12}, 1, false)`);
    sql(`insert into glucose_records (id, user_id, idempotency_key, measured_at, entered_at, source, method, value, unit, value_mgdl, revision, hidden) values ${vals.join(',')}`);
    const status = JSON.stringify({ status: { at: new Date().toISOString(), sensor_state: 'NO_ERROR_MESSAGE', suspended: true } });
    sql(`insert into device_links (id, user_id, kind, region, sealed, status, device) values (gen_random_uuid(), '${kidId}', 'carelink', 'eu', 'x', 'connected', '${status}')`);
    // The test server's sync can't reach CareLink with the sealed placeholder and marks the link failed: set it back.
    const fix = () => sql(`update device_links set status = 'connected', device = '${status}' where user_id = '${kidId}'`);
    // The pump-stop bar reaches a follower only with the journal shared (PM-742).
    const code = (await api('/sharing/invites', { method: 'POST', token: kid, body: { scopes: ['glucose', 'journal'], relation: 'family', consent: true } })).json.code;
    const acc = await api('/sharing/accept', { method: 'POST', token: parent, body: { code } });
    ok('parent follows the kid with the journal shared', acc.status === 200, String(acc.status));

    const runs = process.env.ONLY ? [process.env.ONLY.split(':')] : [['he', 'light'], ['he', 'dark'], ['en', 'light'], ['en', 'dark']];
    for (const [lang, scheme] of runs) {
      const he = lang === 'he';
      for (const tk of [kid, parent]) await api('/profile', { method: 'PUT', token: tk, body: { locale: lang, answers: { ...ANSWERS, companion: { ...ANSWERS.companion, callMe: tk === kid ? 'Yonatan' : 'Guy' } } } });
      const L = he ? { overview: 'סקירה', stopped: 'המשאבה נעצרה' } : { overview: 'Overview', stopped: 'Pump suspended' };
      for (const who of ['parent', 'kid']) {
        fix();
        const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, locale: he ? 'he-IL' : 'en-US', deviceScaleFactor: 2 });
        // Signed in as on the phone (the web build sends sign-in to the website).
        const signed = (await api('/auth/sign-in', { method: 'POST', body: { email: `${who}@example.com`, password: PW } })).json;
        const stored = { refreshToken: signed.refresh_token, email: `${who}@example.com`, hasProfile: true, access: { token: signed.access_token, until: Date.now() + 10 * 60000 } };
        await ctx.addInitScript(([st, l]) => {
          if (sessionStorage.getItem('seeded')) return;
          sessionStorage.setItem('seeded', '1');
          localStorage.setItem('steady.session', JSON.stringify(st));
          localStorage.setItem('steady.preferences', JSON.stringify({ locale: l, takeBreak: false }));
        }, [stored, lang]);
        const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message)); p.setDefaultTimeout(6000);
        const shot = async (name) => {
          await p.screenshot({ path: path.join(out, `${lang}-${scheme}-${name}.png`) });
          // axe-core (WCAG 2.0-2.2 A and AA rules) on each screen shot (PM-866).
          await p.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
          const res = await p.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
          // Known on web before this change, logged and not failed here (PM-926 notes): label-content-name-mismatch on the
          // pill segment and the red card (web joins title and line without a space; the spoken name starts with the
          // visible title), target-size on the dial's 2-hour arcs.
          const known = ['label-content-name-mismatch', 'target-size'];
          for (const v of res.violations.filter((x) => known.includes(x.id))) results.push(`NOTE ${lang} ${scheme} ${name}: known ${v.id} (${v.nodes.length})`);
          res.violations = res.violations.filter((x) => !known.includes(x.id));
          ok(`${lang} ${scheme} ${name}: axe clean`, res.violations.length === 0, res.violations.map((v) => `${v.id} ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')}`).join(' | '));
        };
        await p.goto(base + '/overview'); await p.waitForTimeout(5000);
        const card = () => p.getByText(L.stopped, { exact: true }).first();
        if (who === 'parent') {
          // Viewing the kid: the pill's red segment names him; switch from the pill's own segment.
          await p.getByRole('tab', { name: /Yonatan/ }).first().click(); await p.waitForTimeout(2500);
          fix();
          await tab(p, L.overview); await p.waitForTimeout(3500);
          await shot('1-viewing-kid');
          const pill = p.getByRole('tablist').first();
          const pb = await pill.boundingBox(); const cb = await card().boundingBox().catch(() => null);
          ok(`${lang} ${scheme}: red card shows while viewing`, !!cb);
          ok(`${lang} ${scheme}: pill visible`, !!pb && pb.y >= 0 && pb.height > 0, JSON.stringify(pb));
          ok(`${lang} ${scheme}: card is under the pill, no overlap`, !!pb && !!cb && cb.y >= pb.y + pb.height, `pill ${pb && Math.round(pb.y + pb.height)} card text ${cb && Math.round(cb.y)}`);
          // Reading (and VoiceOver) order: the pill before the card in the document.
          const order = await p.evaluate((txt) => {
            const tl = document.querySelector('[role="tablist"]');
            const c = [...document.querySelectorAll('*')].find((e) => e.childElementCount === 0 && e.textContent === txt);
            return tl && c ? Boolean(tl.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING) : null;
          }, L.stopped);
          ok(`${lang} ${scheme}: pill comes before the card in reading order`, order === true, String(order));
          // The "Me" segment is tappable: back to one's own data.
          await pill.getByRole('tab').first().click(); await p.waitForTimeout(3000);
          await tab(p, L.overview); await p.waitForTimeout(2500);
          await shot('2-back-to-mine');
          ok(`${lang} ${scheme}: back on own data, no red card`, (await p.getByText(L.stopped, { exact: true }).count()) === 0);
        } else {
          // Already on Overview (opened at /overview).
          await shot('3-own-view');
          // No pill on one's own Overview without followers: the card opens the page (the status bar inset above it on a
          // phone; none on web) and the dial's islands start under it.
          const cb = await card().boundingBox().catch(() => null);
          const ib = await p.getByText(he ? 'ממוצע היום' : 'Average today', { exact: true }).first().boundingBox().catch(() => null);
          ok(`${lang} ${scheme}: own view shows the card above the islands, no overlap`, !!cb && !!ib && cb.y >= 0 && ib.y > cb.y + 40, `card ${JSON.stringify(cb)} island ${JSON.stringify(ib)}`);
        }
        await ctx.close();
      }
    }
  } catch (e) {
    results.push(`ERROR ${e.stack}`);
  }
  if (errors.length) results.push(`PAGE ERRORS: ${[...new Set(errors)].slice(0, 5).join(' | ')}`);
  console.log(results.join('\n'));
  await browser.close(); server.close();
  process.exit(results.some((r) => !r.startsWith('PASS') && !r.startsWith('NOTE')) ? 1 : 0);
});
