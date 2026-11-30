// Mentor charts and reports (PM-718, Guy 29 Nov 2026): asking the mentor for a chart or a report shows a card under its reply,
// drawn from the person's own readings, with View PDF and Share; the PDF itself comes from the API. End-to-end against the test
// server (services/api: uvicorn tests.e2e_server:app), which stands in for the model.
// Usage: node tools/e2e/mentor-charts.cjs <web export built with EXPO_PUBLIC_API_URL=http://localhost:8000> <screenshot dir>
// Start from an empty database: it signs up mc@example.com. ONLY=he:dark runs one language and scheme.
const http = require('http'); const fs = require('fs'); const path = require('path');
const { chromium } = require('playwright');
const root = process.argv[2]; const out = process.argv[3]; fs.mkdirSync(out, { recursive: true });
const API = 'http://localhost:8000';
const types = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.ttf': 'font/ttf', '.json': 'application/json' };
const results = []; const ok = (name, cond, extra = '') => { results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); };
const api = async (p, { method = 'GET', body, token } = {}) => {
  const r = await fetch(API + p, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const ANSWERS = { version: 1, consent: { service: true, training: false, at: new Date().toISOString() }, ageGate: 'adult', diabetesType: 'type1', birth: { day: '', month: '', year: '' }, units: 'mgdl', body: { height: '', heightUnit: 'cm', weight: '', weightUnit: 'kg', measured: 'today' }, rapid: [], basal: [], insulinOther: false, insulinUnknown: false, pumpOther: '', sensorOther: '', ratios: { unknown: true, periods: [], correction: '', target: '70-180' }, history: { notes: '' }, routine: { checkInTimes: [] }, companion: { avatar: 'sage', name: 'Noa', style: 'warm' }, checkIns: { frequency: 'moreAtFirst' } };

const server = http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, 'index.html');
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
}).listen(8090, async () => {
  const base = 'http://localhost:8090';
  const browser = await chromium.launch();
  const errors = [];
  try {
    await api('/auth/sign-up', { method: 'POST', body: { email: 'mc@example.com', password: 'correct horse battery' } });
    const tk = (await api('/auth/sign-in', { method: 'POST', body: { email: 'mc@example.com', password: 'correct horse battery' } })).json.access_token;
    const docs = (await api('/consent', { token: tk })).json;
    await api('/consent/accept', { method: 'POST', token: tk, body: { versions: Object.fromEntries(docs.documents.map((d) => [d.kind, d.version])), at: new Date().toISOString() } });
    // 14 days of sensor readings every 15 minutes, highest in the late afternoon.
    let items = []; let n = 0;
    for (let t = Date.now() - 14 * 86400000; t < Date.now(); t += 15 * 60000) {
      const h = new Date(t).getHours() + new Date(t).getMinutes() / 60;
      const v = 120 + 70 * Math.exp(-((h - 16) ** 2) / 6) + ((n * 7) % 13) - 6;
      items.push({ sample_id: `e2e-mc-${n++}`, measured_at: new Date(t).toISOString(), value: Math.round(v), unit: 'mg/dL', method: 'sensor' });
      if (items.length === 1000) { await api('/glucose/import', { method: 'POST', token: tk, body: { store: 'health_connect', items } }); items = []; }
    }
    if (items.length) await api('/glucose/import', { method: 'POST', token: tk, body: { store: 'health_connect', items } });
    // A day and a half of heart rate from a watch, every 10 minutes (Guy, 30 Nov 2026: heart rate on a chart).
    items = []; n = 0;
    for (let t = Date.now() - 36 * 3600000; t < Date.now(); t += 10 * 60000) {
      const at = new Date(t).toISOString();
      items.push({ type: 'heart_rate', sample_id: `e2e-hr-${n}`, start: at, end: at, value: 62 + ((n++ * 7) % 25), unit: 'count/min', origin: 'watch' });
    }
    const hr = await api('/health-data/samples', { method: 'POST', token: tk, body: { store: 'apple_health', items } });
    ok('heart rate import', hr.status < 300, String(hr.status));
    for (const [lang, scheme] of (process.env.ONLY ? [process.env.ONLY.split(':')] : [['en', 'light'], ['he', 'dark']])) {
      await api('/profile', { method: 'PUT', token: tk, body: { locale: lang, answers: ANSWERS } });
      const he = lang === 'he';
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, locale: he ? 'he-IL' : 'en-US', deviceScaleFactor: 2 });
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(e.message));
      const shot = (name) => page.screenshot({ path: path.join(out, `${lang}-${scheme}-${name}.png`) });
      page.setDefaultTimeout(6000);
      // The website signs people in (PM-593); the app takes the session it leaves in this tab.
      const si = (await api('/auth/sign-in', { method: 'POST', body: { email: 'mc@example.com', password: 'correct horse battery' } })).json;
      await page.addInitScript((h) => sessionStorage.setItem('steady.app-handoff', JSON.stringify({ ...h, at: Date.now() })), { email: 'mc@example.com', access_token: si.access_token, refresh_token: si.refresh_token, expires_in: si.expires_in });
      await page.goto(base); await page.waitForTimeout(5000);
      await shot('00-start');
      // A reward unlocked by earlier messages may open over the screen; it is not part of this check.
      const later = page.getByText(he ? 'אחר כך' : 'Later', { exact: true });
      if (await later.count()) { await later.last().click(); await page.waitForTimeout(800); }
      const talk = he ? 'שיחה' : 'Talk';
      await page.getByRole('tab', { name: talk }).first().click({ timeout: 3000 }).catch(() => page.getByText(talk, { exact: true }).last().click());
      await page.waitForTimeout(2000);
      await shot('00-talk');
      const typeInstead = page.getByText(he ? 'כתיבה' : 'Type', { exact: true });
      if (await typeInstead.count()) { await typeInstead.last().click({ force: true }); await page.waitForTimeout(800); }
      else await page.getByLabel(he ? 'מעבר לטקסט' : 'Switch to text', { exact: true }).first().click({ timeout: 3000 }).catch(() => {});
      const say = async (text) => {
        await page.getByLabel(he ? 'הודעה ל' : 'Message ', { exact: false }).first().fill(text);
        await page.getByLabel(he ? 'שליחה' : 'Send', { exact: true }).first().click(); await page.waitForTimeout(3000);
      };
      await say(he ? 'תכין לי גרף של הסוכר שלי לפי שעות' : 'Make me a chart of my glucose by hour');
      ok(`${lang}-${scheme} chart card`, await page.getByText(he ? 'סוכר לפי שעה ביום' : 'Glucose by hour of day', { exact: true }).last().isVisible());
      ok(`${lang}-${scheme} share button`, await page.getByText(he ? 'שיתוף' : 'Share', { exact: true }).last().isVisible());
      ok(`${lang}-${scheme} view button`, await page.getByText(he ? 'צפייה' : 'View PDF', { exact: true }).last().isVisible());
      await shot('01-chart');
      await say(he ? 'תכין לי דוח קצר לרופא' : 'Make me a short report for my doctor');
      ok(`${lang}-${scheme} report card`, await page.getByText(he ? 'הדוח שלך' : 'Your report', { exact: true }).last().isVisible());
      await shot('02-report');
      // Guy's WhatsApp tests (30 Nov 2026): last night only, heart rate, and an hour axis that starts at 14:00.
      await say(he ? 'תן לי גרף של הלילה האחרון' : 'Make me a chart of last night');
      ok(`${lang}-${scheme} night card`, await page.getByText(he ? /^הסוכר בלילה, עד/ : /^Glucose at night, to/).last().isVisible());
      await shot('03-night');
      await say(he ? 'תן לי גרף של הדופק שלי ב 24 שעות האחרונות' : 'Make me a chart of my heart rate in the last 24 hours');
      ok(`${lang}-${scheme} heart rate card`, await page.getByText(he ? 'דופק ב־24 השעות האחרונות' : 'Heart rate, last 24 hours', { exact: true }).last().isVisible());
      await shot('04-heart');
      await say(he ? 'גרף לפי שעה של השבוע שמתחיל ב 14' : 'Chart by hour for the week starting at 14');
      await shot('05-from14');
      // The PDF behind the card opens from the API for this person only.
      const thread = (await api('/conversation/messages', { token: tk })).json.messages;
      const withChart = thread.filter((m) => m.flags && (m.flags.chart || m.flags.report));
      const pdf = await fetch(`${API}/conversation/messages/${withChart[0].id}/chart.pdf?lang=${lang}`, { headers: { authorization: `Bearer ${tk}` } });
      const bytes = Buffer.from(await pdf.arrayBuffer());
      ok(`${lang}-${scheme} pdf`, pdf.status === 200 && bytes.subarray(0, 4).toString() === '%PDF');
      fs.writeFileSync(path.join(out, `${lang}-chart.pdf`), bytes);
      await ctx.close();
    }
  } catch (e) {
    ok('no exception', false, e.stack);
  }
  ok('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(results.join('\n'));
  await browser.close(); server.close();
});
