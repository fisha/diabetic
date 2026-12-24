// Parent mode polish for parents of children with type 1 (PM-965, 24 Dec 2026). A confirmed parent viewing their child:
// the below-range notice and the new "readings stopped" notice in their settings for the child, a warning when the
// notice can't reach their phone, and a note that says what they get instead of "Stedio sends no alerts". The parent's
// accept screen and the child's own Sharing screen say the same. At 18 the young adult chooses whether the parent they
// keep still hears about lows, and can change it in Sharing.
// Usage: node tools/e2e/parent-mode.cjs <web export (EXPO_PUBLIC_API_URL=http://localhost:8000)> <screenshot dir>
// Needs the test server (services/api: uvicorn tests.e2e_server:app) with email sign-up open, and psql on /tmp/pg for
// the 18th birthday. AXE=1 runs axe-core on each screen.
const http = require('http'); const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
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
const psql = (sql) => execFileSync('psql', ['-h', '/tmp/pg', '-U', 'steady', 'steady', '-c', sql]);

const server = http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, 'index.html');
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
}).listen(8090, async () => {
  const base = 'http://localhost:8090';
  const browser = await chromium.launch();
  const errors = [];
  try {
    const signUp = async (email, lang, name, answers = ANSWERS) => {
      await api('/auth/sign-up', { method: 'POST', body: { email, password: PW } });
      const tk = (await api('/auth/sign-in', { method: 'POST', body: { email, password: PW } })).json.access_token;
      const docs = (await api('/consent?supports=health', { token: tk })).json;
      await api('/consent/accept', { method: 'POST', token: tk, body: { versions: Object.fromEntries(docs.documents.map((x) => [x.kind, x.version])), at: new Date().toISOString() } });
      await api('/consent/ai', { method: 'POST', token: tk, body: { at: new Date().toISOString() } });
      if (answers) await api('/profile', { method: 'PUT', token: tk, body: { locale: lang, answers: { ...answers, companion: { ...ANSWERS.companion, callMe: name } } } });
      return tk;
    };
    const readings = async (tk, n, endMinAgo, tag) => {
      const items = Array.from({ length: n }, (_, i) => ({ sample_id: `pm-${tag}-${run}-${i}`, measured_at: new Date(Date.now() - (endMinAgo + (n - 1 - i) * 5) * 60000).toISOString(), value: 110 + (i % 7) * 6, unit: 'mg/dL', method: 'sensor' }));
      return api('/glucose/import', { method: 'POST', token: tk, body: { store: 'health_connect', items } });
    };
    const open = async (email, lang, scheme, at) => {
      const signed = (await api('/auth/sign-in', { method: 'POST', body: { email, password: PW } })).json;
      const stored = { refreshToken: signed.refresh_token, email, hasProfile: true, access: { token: signed.access_token, until: Date.now() + 10 * 60000 } };
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, locale: lang === 'he' ? 'he-IL' : 'en-US', deviceScaleFactor: 2 });
      await ctx.addInitScript(([st, prefs]) => {
        if (sessionStorage.getItem('seeded')) return;
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem('steady.session', JSON.stringify(st));
        localStorage.setItem('steady.preferences', JSON.stringify(prefs));
      }, [stored, { locale: lang, takeBreak: false, appearance: scheme === 'dark' ? 'night' : 'day' }]);
      const page = await ctx.newPage(); page.on('pageerror', (e) => !/findNodeHandle/.test(e.message) && errors.push(e.message)); page.setDefaultTimeout(8000);
      await page.goto(base + at); await page.waitForTimeout(6000);
      await page.getByText(lang === 'he' ? 'אחר כך' : 'Later', { exact: true }).first().click({ timeout: 1500 }).catch(() => {});
      return { ctx, page };
    };
    // The Sundial tour on a first Overview: skipped.
    const skipTour = async (page, lang) => {
      await page.getByText(lang === 'he' ? 'דילוג' : 'Skip', { exact: true }).filter({ visible: true }).first().click({ timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(600);
    };
    const shot = async (page, lang, scheme, name, full = true) => {
      await page.screenshot({ path: path.join(out, `${lang}-${scheme}-${name}.png`), fullPage: full });
      if (!process.env.AXE) return;
      await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
      const res = await page.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
      ok(`axe ${lang}-${scheme} ${name}`, !res.violations.length, res.violations.map((v) => `${v.id} ${v.nodes.length}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' , ')}`).join(' / '));
    };
    const tab = async (page, name) => {
      await page.getByRole('tab', { name }).first().click({ timeout: 3000 }).catch(async () => {
        await page.screenshot({ path: path.join(out, `debug-tab-${Date.now()}.png`) });
        await page.getByText(name, { exact: true }).filter({ visible: true }).last().click();
      });
      await page.waitForTimeout(3000);
    };
    const text = (page) => page.evaluate(() => document.body.innerText);

    for (const [lang, scheme] of [['en', 'light'], ['en', 'dark'], ['he', 'light'], ['he', 'dark']]) {
      const he = lang === 'he';
      const tag = `${lang}${scheme[0]}`;
      const mail = (who) => `pm-${who}-${tag}-${run}@example.com`;
      const T = he
        ? { settings: 'הגדרות', sharing: 'שיתוף', gap: 'כשמדידות של Noam מפסיקות להגיע', low: 'כש־Noam מתחת לטווח', alarm: /כהורה של Noam/, noPhone: /עדיין אין טלפון שלך/, keep: 'שאמא ימשיך/תמשיך לעקוב', low18: 'לעדכן גם את', mom: 'אמא' }
        : { settings: 'Settings', sharing: 'Sharing', gap: 'When readings from Noam stop', low: 'When Noam is below range', alarm: /As Noam's parent/, noPhone: /No phone of yours/, keep: 'Keep Mom following', low18: 'Also tell', mom: 'Mom' };

      // Noam (14) and Mom, his confirmed parent; Noam's sensor readings up to 5 minutes ago.
      const kid = await signUp(mail('kid'), lang, 'Noam', null);
      const mom = await signUp(mail('mom'), lang, 'Dana');
      await api('/auth/birth', { method: 'PUT', token: kid, body: { birth } });
      const inv = (await api('/sharing/invites', { method: 'POST', token: kid, body: { scopes: ['glucose', 'insights', 'journal', 'profile'], consent: true, relation: 'mom', guardian: true } })).json;
      // Mom's accept screen says what she will get.
      const acc = await open(mail('mom'), lang, scheme, `/share?code=${inv.code}`);
      const at = await text(acc.page);
      ok(`${tag} parent accept screen says the low notice`, /As .*'s parent|כהורה של/.test(at), at.slice(-260).replace(/\n/g, ' | '));
      await shot(acc.page, lang, scheme, '01-parent-accept');
      await acc.ctx.close();
      await api('/sharing/accept', { method: 'POST', token: mom, body: { code: inv.code, guardian_confirm: true } });
      await api('/profile', { method: 'PUT', token: kid, body: { locale: lang, answers: { ...ANSWERS, ageGate: 'under18', birth, companion: { ...ANSWERS.companion, callMe: 'Noam' } } } });
      await readings(kid, 24, 5, tag);
      const kidId = (await api('/auth/me', { token: kid })).json.id;

      // Mom's settings for Noam, before any phone of hers is signed up for notifications: the warning shows.
      const p1 = await open(mail('mom'), lang, scheme, `/view-as?id=${kidId}&name=Noam&scopes=glucose,insights,journal,profile`);
      await p1.page.waitForURL(/overview/, { timeout: 15000 }).catch(() => {});
      await skipTour(p1.page, lang);
      await tab(p1.page, T.settings);
      let t1 = await text(p1.page);
      ok(`${tag} parent sees the low and the no-readings switches`, t1.includes(T.gap), t1.slice(0, 400).replace(/\n/g, ' | '));
      ok(`${tag} parent note says what they get, not "no alerts"`, T.alarm.test(t1) && !/does not send alerts|לא שולחת התראות/.test(t1));
      ok(`${tag} warning when no phone can get it`, T.noPhone.test(t1));
      await p1.page.getByText(T.gap, { exact: true }).first().scrollIntoViewIfNeeded().catch(() => {});
      await p1.page.waitForTimeout(800);
      await shot(p1.page, lang, scheme, '02-parent-settings-no-phone', false);
      await p1.ctx.close();
      // With a phone signed up: no warning.
      await api('/devices/push-token', { method: 'PUT', token: mom, body: { token: `ExponentPushToken[pm-${tag}-${run}]`, platform: 'ios' } });
      const p2 = await open(mail('mom'), lang, scheme, `/view-as?id=${kidId}&name=Noam&scopes=glucose,insights,journal,profile`);
      await p2.page.waitForURL(/overview/, { timeout: 15000 }).catch(() => {});
      await skipTour(p2.page, lang);
      await tab(p2.page, T.settings);
      t1 = await text(p2.page);
      ok(`${tag} no warning once a phone is signed up`, !T.noPhone.test(t1));
      await p2.page.getByText(T.gap, { exact: true }).first().scrollIntoViewIfNeeded().catch(() => {});
      await p2.page.waitForTimeout(800);
      await shot(p2.page, lang, scheme, '03-parent-settings', false);
      await p2.ctx.close();

      // Noam's own Sharing screen: his parent hears about his lows.
      const k1 = await open(mail('kid'), lang, scheme, '/settings/sharing');
      const kt = await text(k1.page);
      ok(`${tag} child's Sharing says the parent is told`, /Stedio tells your parent too|Stedio שולחת הודעה גם להורה שלך/.test(kt), kt.slice(-200).replace(/\n/g, ' | '));
      await shot(k1.page, lang, scheme, '04-child-sharing');
      await k1.ctx.close();

      // Noam turns 18: the handover sheet asks whether Mom keeps following and, if so, still hears about lows.
      psql(`UPDATE users SET minor_until = current_date - 1 WHERE email = '${mail('kid')}'`);
      const h = await open(mail('kid'), lang, scheme, '/overview');
      await h.page.waitForTimeout(2000);
      await skipTour(h.page, lang);
      const ht = await text(h.page);
      ok(`${tag} handover asks about the low notice`, ht.includes(T.low18), ht.slice(0, 300).replace(/\n/g, ' | '));
      await shot(h.page, lang, scheme, '05-handover', false);
      // The answer through the sheet's own button (keep, with the low notice ticked as it starts).
      await h.page.getByText(T.keep, { exact: true }).last().click();
      await h.page.waitForTimeout(2500);
      await h.ctx.close();
      const v = (await api('/sharing', { token: kid })).json.viewers[0];
      ok(`${tag} kept as a follower who still hears about lows`, v.guardian === false && v.parent_low === true, JSON.stringify({ g: v.guardian, p: v.parent_low }));
      // In Sharing, the young adult sees the switch on Mom's row.
      const k2 = await open(mail('kid'), lang, scheme, '/settings/sharing');
      await skipTour(k2.page, lang);
      await k2.page.getByText(/Dana|pm-mom/).filter({ visible: true }).first().click().catch(() => {});
      await k2.page.waitForTimeout(2000);
      await k2.page.getByText(/You chose this at 18|בחרת בזה בגיל 18/).first().scrollIntoViewIfNeeded().catch(() => {}); await k2.page.mouse.wheel(0, 200);
      await k2.page.waitForTimeout(800);
      await shot(k2.page, lang, scheme, '06-adult-sharing-row', false);
      await k2.ctx.close();
      // And Mom's settings for him say why she still gets it.
      const p3 = await open(mail('mom'), lang, scheme, `/view-as?id=${kidId}&name=Noam&scopes=glucose,insights,journal,profile`);
      await p3.page.waitForURL(/overview/, { timeout: 15000 }).catch(() => {});
      await skipTour(p3.page, lang);
      await tab(p3.page, T.settings);
      const t3 = await text(p3.page);
      ok(`${tag} parent sees the adult's choice`, /chose at 18|בגיל 18/.test(t3));
      await p3.page.getByText(T.gap, { exact: true }).first().scrollIntoViewIfNeeded().catch(() => {});
      await p3.page.waitForTimeout(800);
      await shot(p3.page, lang, scheme, '07-parent-after-18', false);
      await p3.ctx.close();
    }
  } catch (e) {
    ok('run', false, e.stack);
  } finally {
    ok('no page errors', errors.length === 0, errors.slice(0, 3).join(' / '));
    console.log(results.join('\n'));
    await browser.close();
    server.close();
  }
});
