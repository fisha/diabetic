// PM-854 (Guy, 12 Dec 2026): medical appointments imported from the phone calendar on Clinic & tests. The web build
// cannot read a calendar, so the appointments are sent to the test server as the phone would send them (only medical
// events, the event id hashed), then the screens are checked and shot: the list, All appointments, a row swiped open,
// a removed row that stays removed after the next sync, and turning the import off.
// Runs against the test server (services/api: uvicorn tests.e2e_server:app), from an empty database.
// Run with TZ set to the browser's zone (America/New_York for en, Asia/Jerusalem for he) so the hours read as written.
// Tapping an appointment opens its details (place and notes come only from the phone's calendar).
// Usage: node tools/e2e/calendar-import.cjs <web export built with EXPO_PUBLIC_API_URL=http://localhost:8000> <screenshot dir> <he|en> <day|night>
const http = require('http'); const fs = require('fs'); const path = require('path'); const crypto = require('crypto');
const { chromium } = require('playwright');
const [root, out, lang = 'en', theme = 'day'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const API = 'http://localhost:8000';
const tag = `${lang}-${theme}`;
const he = lang === 'he';
const L = he
  ? { h: 'תורים', all: 'כל התורים', sw: 'ייבוא מהיומן שלי', remove: 'מחיקה', stop: 'להפסיק ולמחוק', del: 'מחיקה', past: 'בשנה האחרונה' }
  : { h: 'Appointments', all: 'All appointments', sw: 'Import from my calendar', remove: 'Remove', stop: 'Stop and remove', del: 'Delete', past: 'Past year' };
// [title, days from now, hour, kind, remote]
const EVENTS = he
  ? [['ד״ר לוי, אנדוקרינולוג', 5, 10.5, 'doctor'], ['בדיקות דם בצום, כללית', 9, 8, 'lab'], ['תור טלפוני עם רופאת המשפחה', 16, 15, 'doctor', true], ['בדיקת עיניים, קרקעית', 34, 9.25, 'eye'], ['מעבדה, ספירת דם ו-A1c', -20, 7.5, 'lab'], ['אחות סוכרת, הדרכת חיישן', -45, 12, 'nurse']]
  : [['Dr. Patel, endocrinology', 5, 10.5, 'doctor'], ['Blood work (fasting), Quest', 9, 8, 'lab'], ['Telehealth with Dr. Kim', 16, 15, 'doctor', true], ['Dilated eye exam', 34, 9.25, 'eye'], ['Labcorp, A1c and lipid panel', -20, 7.5, 'lab'], ['Nurse visit, CGM training', -45, 12, 'nurse']];
const types = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.ttf': 'font/ttf', '.json': 'application/json', '.css': 'text/css' };
const results = []; const ok = (name, cond, extra = '') => results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);
const api = async (p, { method = 'GET', body, token } = {}) => {
  const r = await fetch(API + p, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const ANSWERS = { version: 1, consent: { service: true, training: false, at: new Date().toISOString() }, ageGate: 'adult', diabetesType: 'type1', birth: { day: '', month: '', year: '' }, units: 'mgdl', body: { height: '', heightUnit: 'cm', weight: '', weightUnit: 'kg', measured: 'today' }, rapid: [], basal: [], insulinOther: false, insulinUnknown: false, pumpOther: '', sensorOther: '', ratios: { unknown: true, periods: [], correction: '', target: '' }, history: { notes: '' }, routine: { checkInTimes: [] }, companion: { avatar: 'sage', name: 'Noa', style: 'warm' }, checkIns: { frequency: 'moreAtFirst' } };
const email = `pm854-${tag}-${Date.now()}@example.com`; const pw = 'correct horse battery';
const DAY = 86400000;
const items = () => EVENTS.map(([title, days, hour, kind, remote]) => {
  const d = new Date(Date.now() + days * DAY); d.setHours(Math.floor(hour), (hour % 1) * 60, 0, 0);
  return { key: crypto.createHash('sha256').update(`e2e:${title}`).digest('hex'), title, kind, remote: !!remote, starts_at: d.toISOString(), ends_at: new Date(d.getTime() + 30 * 60000).toISOString(), all_day: false };
});
const sync = (token) => api('/appointments/sync', { method: 'POST', token, body: { window_from: new Date(Date.now() - 365 * DAY).toISOString(), window_to: new Date(Date.now() + 365 * DAY).toISOString(), items: items() } });

const server = http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, 'index.html');
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
}).listen(8090, async () => {
  const base = 'http://localhost:8090';
  const browser = await chromium.launch();
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 2, colorScheme: theme === 'night' ? 'dark' : 'light', locale: he ? 'he-IL' : 'en-US', timezoneId: he ? 'Asia/Jerusalem' : 'America/New_York' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = (name) => page.screenshot({ path: path.join(out, `${tag}-${name}.png`) });
  try {
    await api('/auth/sign-up', { method: 'POST', body: { email, password: pw } });
    const ti = (await api('/auth/sign-in', { method: 'POST', body: { email, password: pw } })).json;
    const token = ti.access_token;
    await api('/profile', { method: 'PUT', token, body: { locale: lang, answers: ANSWERS } });
    // The phone sends its time zone after launch; set it first so the next visit from the calendar reads as on the phone.
    await api('/settings', { method: 'PATCH', token, body: { timezone: he ? 'Asia/Jerusalem' : 'America/New_York' } });
    const docs = (await api('/consent', { token })).json;
    await api('/consent/accept', { method: 'POST', token, body: { versions: Object.fromEntries(docs.documents.map((x) => [x.kind, x.version])), at: new Date().toISOString() } });
    await api('/consent/ai', { method: 'POST', token, body: { at: new Date().toISOString() } });
    const r = await sync(token);
    ok('sync takes the medical events', r.status === 200 && r.json.length === EVENTS.length, `${r.status}`);

    const signed = (await api('/auth/sign-in', { method: 'POST', body: { email, password: pw } })).json;
    const stored = { refreshToken: signed.refresh_token, email, hasProfile: true, access: { token: signed.access_token, until: Date.now() + 10 * 60000 } };
    await ctx.addInitScript(([st, prefs]) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('steady.session', JSON.stringify(st));
      localStorage.setItem('steady.preferences', JSON.stringify(prefs));
    }, [stored, { locale: lang, takeBreak: false, appearance: theme === 'night' ? 'dark' : 'light', textSize: 'default' }]);
    await page.goto(`${base}/settings/clinic`); await page.waitForTimeout(6000);
    await page.getByText(he ? 'אחר כך' : 'Later', { exact: true }).first().click({ timeout: 1500 }).catch(() => {});
    ok('heading shown', (await page.getByText(L.h, { exact: true }).count()) >= 1);
    ok('three coming appointments', (await page.getByText(EVENTS[0][0]).count()) === 1 && (await page.getByText(EVENTS[2][0]).count()) === 1 && (await page.getByText(EVENTS[3][0]).count()) === 0);
    ok('past appointment not on the main list', (await page.getByText(EVENTS[4][0]).count()) === 0);
    await page.waitForTimeout(2500); // let the swipe hint finish
    await shot('clinic');
    await page.mouse.wheel(0, 800); await page.waitForTimeout(600);
    await shot('clinic-bottom');
    await page.mouse.wheel(0, -2000); await page.waitForTimeout(400);

    // Tapping an appointment opens it (Guy, 12 Dec 2026): what Stedio keeps, then what the phone's calendar holds.
    // The web build has no calendar, so it says where the place and notes are; DETAILS=demo shoots the phone's look.
    await page.getByText(EVENTS[0][0]).first().click(); await page.waitForTimeout(2500);
    ok('tap opens the appointment', page.url().includes('/settings/appointment/') && (await page.getByText(he ? 'מתי' : 'When', { exact: true }).count()) === 1);
    await shot('detail');
    await page.mouse.wheel(0, 800); await page.waitForTimeout(600);
    await shot('detail-bottom');
    await page.goBack(); await page.waitForTimeout(2500);
    await page.getByText(EVENTS[2][0]).first().click(); await page.waitForTimeout(2500);
    await shot('detail-remote');
    await page.goBack(); await page.waitForTimeout(2500);

    // Swipe the first row open (toward the start of the reading direction).
    const row = page.getByText(EVENTS[0][0]).first();
    const b = await row.boundingBox();
    const y = b.y + b.height / 2; const x0 = he ? 60 : 340; const x1 = he ? 170 : 230;
    await page.mouse.move(x0, y); await page.mouse.down(); for (let i = 1; i <= 10; i++) await page.mouse.move(x0 + ((x1 - x0) * i) / 10, y); await page.mouse.up();
    await page.waitForTimeout(700);
    await shot('swiped');
    const delBtn = page.getByRole('button', { name: new RegExp(`^${L.del}`) }).first();
    ok('Delete uncovered', (await delBtn.count()) >= 1);
    await delBtn.click().catch(() => {}); await page.waitForTimeout(800);
    await shot('remove-ask');
    await page.getByRole('button', { name: L.remove, exact: true }).last().click().catch(() => {}); await page.waitForTimeout(2000);
    ok('removed from the list', (await page.getByText(EVENTS[0][0]).count()) === 0);
    const again = await sync(token);
    ok('a removed appointment does not come back on the next sync', again.json.every((x) => x.title !== EVENTS[0][0]) && again.json.length === EVENTS.length - 1);

    await page.getByText(L.all, { exact: true }).first().click(); await page.waitForTimeout(2500);
    ok('All appointments lists the past year', (await page.getByText(L.past, { exact: true }).count()) >= 1 && (await page.getByText(EVENTS[5][0]).count()) === 1);
    await shot('all');
    await page.goBack(); await page.waitForTimeout(2000);

    // Turning it off asks, then removes what was imported.
    await page.getByRole('switch', { name: L.sw }).first().click(); await page.waitForTimeout(800);
    await shot('off-ask');
    await page.getByRole('button', { name: L.stop, exact: true }).last().click(); await page.waitForTimeout(2000);
    ok('turned off: nothing imported is left', (await api('/appointments', { token })).json.length === 0 && (await page.getByText(EVENTS[1][0]).count()) === 0);
    await shot('off-web');
    // The phone's look of the switch while off (the web build cannot read a calendar, so it shows it greyed with
    // "Turn this on in the Stedio app on your phone"): for the design picture only.
    await page.evaluate(([web, phone]) => {
      for (const el of document.querySelectorAll('div')) if (el.childElementCount === 0 && el.textContent === web) el.textContent = phone;
      for (const el of document.querySelectorAll('[role="switch"]')) { el.style.opacity = '1'; let n = el.parentElement; for (let i = 0; i < 4 && n; i++, n = n.parentElement) n.style.opacity = '1'; }
    }, he ? ['אפשר להפעיל את זה באפליקציית Stedio בטלפון', 'רק תורים לרופא, לאחות, למעבדה ולבדיקות'] : ['Turn this on in the Stedio app on your phone', 'Doctor, nurse, lab and test appointments only']);
    await page.waitForTimeout(300);
    await shot('off');
  } catch (e) {
    ok('run', false, e.message);
  }
  ok('no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  console.log(`${tag}\n${results.join('\n')}`);
  await browser.close(); server.close();
  process.exit(results.some((x) => x.startsWith('FAIL')) ? 1 : 0);
});
