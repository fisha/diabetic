// PM-842 (Guy, 12 Dec 2026, option A): the Sundial Overview card for a check-in shows at most two buttons side by side
// (the main one filled) and a quiet line with "Mark as read" and "All insights". Runs against the test server
// (services/api: uvicorn tests.e2e_server:app), from an empty database.
// Usage: node tools/e2e/insight-card-actions.cjs <web export built with EXPO_PUBLIC_API_URL=http://localhost:8000> <screenshot dir> <he|en> <day|night> [default|larger]
// The follow-up's topic is set with psql (POST /follow-ups takes none): needs PSQL_URL.
const http = require('http'); const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const [root, out, lang = 'en', theme = 'day', size = 'default'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const API = 'http://localhost:8000';
const tag = `${lang}-${theme}-${size}`;
const L = lang === 'he'
  ? { log: 'לרשום ארוחה', answer: 'לענות עכשיו', read: 'סמן כנקרא', all: 'כל התובנות', title: 'אכלת ארוחת בוקר? שלח לי תמונה או הודעה קולית קצרה ואני ארשום אותה' }
  : { log: 'Log meal', answer: 'Answer now', read: 'Mark as read', all: 'All insights', title: "Had breakfast? Send me a photo or a quick voice note and I'll log it" };
const types = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.ttf': 'font/ttf', '.json': 'application/json', '.css': 'text/css' };
const results = []; const ok = (name, cond, extra = '') => results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);
const api = async (p, { method = 'GET', body, token } = {}) => {
  const r = await fetch(API + p, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const ANSWERS = { version: 1, consent: { service: true, training: false, at: new Date().toISOString() }, ageGate: 'adult', diabetesType: 'type1', birth: { day: '', month: '', year: '' }, units: 'mgdl', body: { height: '', heightUnit: 'cm', weight: '', weightUnit: 'kg', measured: 'today' }, rapid: [], basal: [], insulinOther: false, insulinUnknown: false, pumpOther: '', sensorOther: '', ratios: { unknown: true, periods: [], correction: '', target: '' }, history: { notes: '' }, routine: { checkInTimes: [] }, companion: { avatar: 'sage', name: 'Noa', style: 'warm' }, checkIns: { frequency: 'moreAtFirst' } };
const email = `pm842-${tag}-${Date.now()}@example.com`; const pw = 'correct horse battery';

const server = http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, 'index.html');
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
}).listen(8090, async () => {
  const base = 'http://localhost:8090';
  const browser = await chromium.launch();
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 2, colorScheme: theme === 'night' ? 'dark' : 'light', locale: lang === 'he' ? 'he-IL' : 'en-US' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await api('/auth/sign-up', { method: 'POST', body: { email, password: pw } });
    const ti = (await api('/auth/sign-in', { method: 'POST', body: { email, password: pw } })).json;
    await api('/profile', { method: 'PUT', token: ti.access_token, body: { locale: lang, answers: ANSWERS } });
    const docs = (await api('/consent', { token: ti.access_token })).json;
    await api('/consent/accept', { method: 'POST', token: ti.access_token, body: { versions: Object.fromEntries(docs.documents.map((x) => [x.kind, x.version])), at: new Date().toISOString() } });
    await api('/consent/ai', { method: 'POST', token: ti.access_token, body: { at: new Date().toISOString() } });
    const r = await api('/follow-ups', { method: 'POST', token: ti.access_token, body: { idempotency_key: `pm842-${tag}`, title: L.title, due_at: new Date().toISOString(), kind: 'check_in' } });
    if (!r.json?.id) throw new Error(`follow-up ${r.status} ${JSON.stringify(r.json)}`);
    execFileSync('psql', [process.env.PSQL_URL, '-qc', `UPDATE follow_ups SET status='sent', sent_at=now(), topic='meal' WHERE id='${r.json.id}'`]);

    // Signed in as on the phone (the web build sends sign-in to the website).
    const signed = (await api('/auth/sign-in', { method: 'POST', body: { email, password: pw } })).json;
    const stored = { refreshToken: signed.refresh_token, email, hasProfile: true, access: { token: signed.access_token, until: Date.now() + 10 * 60000 } };
    await ctx.addInitScript(([st, prefs]) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('steady.session', JSON.stringify(st));
      localStorage.setItem('steady.preferences', JSON.stringify(prefs));
    }, [stored, { locale: lang, takeBreak: false, appearance: theme === 'night' ? 'dark' : 'light', textSize: size }]);
    await page.goto(`${base}/overview`); await page.waitForTimeout(6000);
    await page.getByText(lang === 'he' ? 'אחר כך' : 'Later', { exact: true }).first().click({ timeout: 1500 }).catch(() => {});
    const text = page.getByText(L.title).first();
    await text.scrollIntoViewIfNeeded(); await page.waitForTimeout(800);
    for (const [k, label] of Object.entries({ answer: L.answer, log: L.log, read: L.read, all: L.all }))
      ok(`${k} reachable`, (await page.getByRole('button', { name: label, exact: true }).count()) >= 1);
    const a = await page.getByRole('button', { name: L.answer, exact: true }).first().boundingBox();
    const b = await page.getByRole('button', { name: L.log, exact: true }).first().boundingBox();
    const m = await page.getByRole('button', { name: L.read, exact: true }).first().boundingBox();
    const al = await page.getByRole('button', { name: L.all, exact: true }).first().boundingBox();
    if (size === 'default') ok('two buttons on one row, same width', Math.abs(a.y - b.y) < 2 && Math.abs(a.width - b.width) < 2, `${a.y},${b.y} ${a.width},${b.width}`);
    else ok('buttons stacked at larger text', b.y > a.y + a.height - 1, `${a.y} ${b.y}`);
    ok('links share one line under the buttons', Math.abs(m.y - al.y) < 2 && m.y > Math.max(a.y, b.y), `${m.y} ${al.y}`);
    ok('links keep a 44 pt hit area', m.height >= 44 && al.height >= 44, `${m.height} ${al.height}`);
    ok('Mark as read at the start', lang === 'he' ? m.x > al.x : m.x < al.x);
    // The card from a little above its top to its bottom.
    const box = await text.evaluate((el) => { let n = el; for (let i = 0; i < 12 && n; i++) { const s = getComputedStyle(n); if (parseFloat(s.borderTopLeftRadius) >= 20) break; n = n.parentElement; } const r = (n || el).getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
    await page.screenshot({ path: path.join(out, `${tag}-card.png`), clip: { x: 0, y: Math.max(0, box.y - 16), width: 402, height: box.height + 32 } });
    await page.screenshot({ path: path.join(out, `${tag}-screen.png`) });
    await page.getByRole('button', { name: L.all, exact: true }).first().click(); await page.waitForTimeout(2000);
    ok('All insights opens the insights list', page.url().includes('/insights'), page.url());
    await page.goBack(); await page.waitForTimeout(2500);
    const read = page.getByRole('button', { name: L.read, exact: true });
    if (await read.count()) { await read.first().click(); await page.waitForTimeout(2500); }
    ok('Mark as read takes the check-in off the card', (await page.getByText(L.title).count()) === 0);
  } catch (e) {
    ok('run', false, e.message);
  }
  ok('no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  console.log(`${tag}\n${results.join('\n')}`);
  await browser.close(); server.close();
  process.exit(results.some((x) => x.startsWith('FAIL')) ? 1 : 0);
});
