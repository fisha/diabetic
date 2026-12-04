// Insight card mini chart (PM-766, Guy 3 Dec 2026): the open insight card on the Overview draws the insight's own chart
// small when it has one, and "More info" opens the insight's full screen (kept as a learning event, home_more).
// End-to-end against the test server (services/api: uvicorn tests.e2e_server:app). Synthetic readings for this check only.
// Usage: node tools/e2e/main-top.cjs <web export built with EXPO_PUBLIC_API_URL=http://localhost:8000> <screenshot dir>
// Each run signs up its own account (a card seen once is read and leaves the main screen).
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
const ANSWERS = { version: 1, consent: { service: true, training: false, at: new Date().toISOString() }, ageGate: 'adult', diabetesType: 'type1', birth: { day: '', month: '', year: '' }, units: 'mgdl', body: { height: '', heightUnit: 'cm', weight: '', weightUnit: 'kg', measured: 'today' }, rapid: [], basal: [], insulinOther: false, insulinUnknown: false, pumpOther: '', sensorOther: '', ratios: { unknown: true, periods: [], correction: '', target: '70-180' }, history: { notes: '' }, routine: { checkInTimes: [] }, companion: { avatar: 'sage', name: 'Noa', style: 'warm', classic: true }, checkIns: { frequency: 'moreAtFirst' } };
const SIZES = { small: { width: 375, height: 667 }, large: { width: 440, height: 956 } };
const PW = 'correct horse battery';

const server = http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, 'index.html');
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
}).listen(8091, async () => {
  const base = 'http://localhost:8091';
  const browser = await chromium.launch();
  const errors = [];
  try {
    const runs = process.env.ONLY ? [process.env.ONLY.split(':')] : [['he', 'dark', 'large'], ['he', 'light', 'large'], ['en', 'light', 'large'], ['en', 'dark', 'small']];
    for (const [lang, scheme, size] of runs) {
      // A fresh account each run: a card seen once is read and leaves the main screen (PM-254).
      const email = `mc-${lang}-${scheme}-${size}-${Date.now()}@example.com`;
      await api('/auth/sign-up', { method: 'POST', body: { email: email, password: PW } });
      const tk = (await api('/auth/sign-in', { method: 'POST', body: { email: email, password: PW } })).json.access_token;
      const docs = (await api('/consent', { token: tk })).json;
      await api('/consent/accept', { method: 'POST', token: tk, body: { versions: Object.fromEntries(docs.documents.map((d) => [d.kind, d.version])), at: new Date().toISOString() } });
      // Fifteen days of 5-minute sensor readings up to 3 minutes ago; evenings above the range on the earlier days.
      const items = []; let n = 0; const sid = String(Date.now()).slice(-7);
      for (let t = Date.now() - 15 * 86400000; t < Date.now() - 180000; t += 5 * 60000) {
        const d = new Date(t); const earlier = t < Date.now() - 2 * 3600000;
        const high = earlier && d.getHours() >= 17; // Evenings above the range: an "above:evening" insight with its days chart.
        items.push({ sample_id: `e2e-mc${sid}-${n}`, measured_at: d.toISOString(), value: high ? 215 + (n % 20) : 105 + ((n * 13) % 60), unit: 'mg/dL', method: 'sensor' }); n++;
      }
      for (let i = 0; i < items.length; i += 1000) await api('/glucose/import', { method: 'POST', token: tk, body: { store: 'health_connect', items: items.slice(i, i + 1000) } });
      // The insights are worked out once the readings are in (the first listing); the screen then reads them.
      await api('/insights?shown=true', { token: tk }); await new Promise((r) => setTimeout(r, 2000));
      await api('/profile', { method: 'PUT', token: tk, body: { locale: lang, answers: ANSWERS } });
      const ctx = await browser.newContext({ viewport: SIZES[size], colorScheme: scheme, locale: 'en-US', deviceScaleFactor: 2 });
      // Signed in as on the phone (the web build sends sign-in to the website).
      const signed = (await api('/auth/sign-in', { method: 'POST', body: { email, password: PW } })).json;
      const stored = { refreshToken: signed.refresh_token, email, hasProfile: true, access: { token: signed.access_token, until: Date.now() + 10 * 60000 } };
      await ctx.addInitScript(([st, l]) => {
        if (sessionStorage.getItem('seeded')) return;
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem('steady.session', JSON.stringify(st));
        localStorage.setItem('steady.preferences', JSON.stringify({ locale: l, takeBreak: false }));
      }, [stored, lang]);
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(e.message));
      page.setDefaultTimeout(6000);
      const he = lang === 'he';
      const L = he
        ? { ins: 'תובנות', next: 'התובנה הבאה', more: 'עוד מידע', read: 'סמן כנקרא', talk: 'לדבר על זה' }
        : { ins: 'Insights', next: 'Next insight', more: 'More info', read: 'Mark as read', talk: 'Talk about this' };
      const tag = `${lang} ${scheme} ${size}`;
      await page.goto(`${base}/overview`); await page.waitForTimeout(7000);
      await page.getByText(he ? 'אחר כך' : 'Later', { exact: true }).first().click({ timeout: 1500 }).catch(() => {});
      const pill = page.getByRole('button', { name: new RegExp(`^${L.ins}(: .*)?, \\d+$`) });
      let count = (await pill.count()) ? Number((await pill.first().getAttribute('aria-label')).split(', ').pop()) : 0;
      ok(`${tag}: insights waiting`, count > 0, `count ${count}`);
      if (!count) { await page.screenshot({ path: path.join(out, `${lang}-${scheme}-${size}-none.png`) }); await ctx.close(); continue; }
      await pill.first().click(); await page.waitForTimeout(800);
      const card = page.getByLabel(he ? 'תובנות לשעה הזאת' : 'Insights for this time of day', { exact: true }).first();
      // Every card with details has More info (PM-771): the first, today so far, too. On the Overview it folds there
      // and the card is read, so it leaves the slider.
      const first = card.getByRole('button', { name: L.more, exact: true });
      ok(`${tag}: the first card (today so far) has More info`, (await first.count()) === 1);
      await page.screenshot({ path: path.join(out, `${lang}-${scheme}-${size}-00-today.png`) });
      if (await first.count()) {
        await first.click(); await page.waitForTimeout(1500);
        ok(`${tag}: its More info stays on the Overview, folded`, page.url().includes('/overview') && (await card.count()) === 0, page.url());
        const left = (await pill.count()) ? Number((await pill.first().getAttribute('aria-label')).split(', ').pop()) : 0;
        ok(`${tag}: and it leaves the slider`, left === count - 1, `${count} -> ${left}`);
        count = left;
        await pill.first().click(); await page.waitForTimeout(800);
      }
      // Step to the first card with a chart (a role=img inside the open card).
      let found = false; let plain = false;
      for (let i = 0; i < count; i++) {
        const charts = await card.getByTestId('insight-mini-chart').locator('svg').count();
        const more = await card.getByRole('button', { name: L.more, exact: true }).count();
        if (charts > 0 && more > 0) { found = true; break; }
        if (more > 0 && charts === 0 && !plain) { plain = true; await page.screenshot({ path: path.join(out, `${lang}-${scheme}-${size}-00-no-chart.png`) }); }
        await page.screenshot({ path: path.join(out, `${lang}-${scheme}-${size}-step${i + 1}.png`) });
        if (i < count - 1) { await page.getByRole('button', { name: L.next, exact: true }).click(); await page.waitForTimeout(500); }
      }
      ok(`${tag}: an insight card draws its chart small`, found);
      ok(`${tag}: mark as read stays beside More info`, (await card.getByRole('button', { name: L.read, exact: true }).count()) === 1);
      await page.screenshot({ path: path.join(out, `${lang}-${scheme}-${size}-01-card.png`) });
      if (found) {
        await page.getByRole('button', { name: L.more, exact: true }).click(); await page.waitForTimeout(3000);
        ok(`${tag}: More info opens the insight`, page.url().includes('/insight/'), page.url());
        await page.screenshot({ path: path.join(out, `${lang}-${scheme}-${size}-02-detail.png`) });
        // Opening its details is reading it (PM-771): back on the Overview the slider holds one card less.
        await page.goto(`${base}/overview`); await page.waitForTimeout(5000);
        const after = (await pill.count()) ? Number((await pill.first().getAttribute('aria-label')).split(', ').pop()) : 0;
        ok(`${tag}: an insight opened through More info leaves the slider`, after < count, `${count} -> ${after}`);
      }
      await ctx.close();
    }
  } catch (e) {
    ok('no exception', false, e.stack);
  }
  ok('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(results.join('\n'));
  await browser.close(); server.close();
});
