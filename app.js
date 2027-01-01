'use strict';
const C = window.Core, { fa, MONTHS, WEEK } = C, $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const KEY = 'heart-report-v1';
let store = {}, meta = {};
// Records are only ever added, so copies are joined, never replaced: every icon tap opens another tab, and a tab
// opened earlier must not write its old list over what a later one read. Kept twice, in localStorage and IndexedDB.
const kept = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
function pull() {
  const x = kept(), n = Object.keys(store).length;
  C.merge(store, Object.values(x.store || {}));
  const rev = m => m.rev || m.read || 0; // time of the last change
  if (x.meta && rev(x.meta) > rev(meta)) meta = { ...x.meta, extra: [...new Set([...(x.meta.extra || []), ...(meta.extra || [])])] };
  return Object.keys(store).length !== n;
}
let db = null, dbOk = false;
const opened = new Promise(done => {
  try {
    const q = indexedDB.open('heart-report', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('day');
    q.onsuccess = () => { db = q.result; db.onversionchange = () => db.close(); done(); };
    q.onerror = q.onblocked = () => done();
  } catch (e) { done(); }
});
const put = () => opened.then(() => new Promise(done => {
  if (!db) return done();
  try {
    const t = db.transaction('day', 'readwrite'), o = t.objectStore('day'), g = o.getAll();
    g.onsuccess = () => { C.merge(store, g.result); for (const k in store) o.put(store[k], k); };
    t.oncomplete = () => { dbOk = true; done(); }; t.onerror = t.onabort = () => done();
  } catch (e) { done(); }
}));
const save = () => { pull(); put(); try { localStorage.setItem(KEY, JSON.stringify({ store, meta })); return true; } catch (e) { return false; } };
pull();

const svg = (p, s = 20) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${p}"/></svg>`;
const HEART = 'M12 20S4 15 4 9.2A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.2C20 15 12 20 12 20z', PULSE = 'M2 12h5l2-6 4 12 3-8 1.5 2H22';
const HP = 'M50 90C20 68 4 50 4 29A24 24 0 0 1 50 19A24 24 0 0 1 96 29C96 50 80 68 50 90z';
const LOOK = {
  clinic: ['#257de0', 'M6 3v6a4 4 0 0 0 8 0V3M10 13v3a4 4 0 0 0 8 0v-3M18 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4'],
  files: ['#f47230', 'M4 6h6l2 2h8v11H4zM12 11v5M9.5 13.5h5'], consult: ['#00b894', 'M4 5h16v11H11l-4 4v-4H4zM8 9h8M8 12h5'],
  proc: ['#f2a600', 'M12 4v16M4 12h16'], ecg: ['#ee7fac', PULSE],
  echo: ['#008a17', 'M12 4L4 17a14 14 0 0 0 16 0zM8.5 10.5a7 7 0 0 0 7 0M6.5 14a11 11 0 0 0 11 0'] };
const ORDER = Object.keys(LOOK), EXTRA = ['#6a4ce2', '#ec4647'], STAR = 'M12 4l2.4 5 5.6.8-4 3.9 1 5.5-5-2.7-5 2.7 1-5.5-4-3.9 5.6-.8z';
let DAYS = [], KEYS = [];
function refresh() {
  DAYS = C.days(store);
  meta.extra = meta.extra || [];
  DAYS.forEach(d => { for (const k in d.v) if (!LOOK[k] && !meta.extra.includes(k)) meta.extra.push(k); });
  KEYS = ORDER.concat(meta.extra);
}
const color = k => LOOK[k] ? LOOK[k][0] : EXTRA[meta.extra.indexOf(k)] || '#77718a';
const name = k => C.NAMES[k] || k;
const ic = k => `<span class="ic" style="background:${color(k)}${k === 'proc' ? ';color:#0b0b0b' : ''}">${svg(LOOK[k] ? LOOK[k][1] : STAR)}</span>`;

const G = { d: 'linear-gradient(135deg,#8f0d2c,#d0193f 55%,#c93a1c)', w: 'linear-gradient(135deg,#b5123e,#6b2bb8)', m: 'linear-gradient(135deg,#5a2bb5,#1f5fc4)', r: 'linear-gradient(135deg,#b8390c,#c2184b)', a: 'linear-gradient(135deg,#1b57b0,#0b7078)' };
const TABS = [['d', 'روزانه', HEART], ['w', 'هفتگی', PULSE], ['m', 'ماهانه', 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4'], ['r', 'رکوردها', 'M8 4h8v6a4 4 0 0 1-8 0zM8 6H4c0 3 1 5 4 5M16 6h4c0 3-1 5-4 5M12 14v5M8 20h8'], ['a', 'پیامک‌ها', 'M4 5h16v11H11l-4 4v-4H4z']];
const beat = 'h22 q5 -9 10 0 h8 l5 7 l9 -52 l10 68 l7 -23 h9 q8 -15 16 0 h22';
const ECG = `<svg class="ecg" aria-hidden="true" viewBox="0 0 390 90" preserveAspectRatio="none" fill="none" stroke="#ffffff52" stroke-width="2.5" stroke-linejoin="round"><path d="M0 58 ${beat} ${beat} ${beat} ${beat}"/></svg>`;

const st = { tab: 'm', day: 0, week: 0, month: 0 }; // day/week: serial, month: y*12+m-1
const mk = s => { const j = C.fromSerial(s); return j.y * 12 + j.m - 1; };
const dm = s => { const j = C.fromSerial(s); return fa(j.d) + ' ' + MONTHS[j.m - 1]; };
const full = s => WEEK[C.weekday(s)] + ' ' + dm(s) + ' ' + fa(C.fromSerial(s).y);
const range = (a, b) => DAYS.filter(d => d.s >= a && d.s <= b);
const mrange = k => { const y = Math.floor(k / 12), m = k % 12 + 1, a = C.serial(y, m, 1); return [a, a + C.mlen(y, m) - 1]; };
const best = ds => ds.reduce((a, d) => !a || d.t > a.t ? d : a, null);
const delta = (a, b, l) => a === b ? `برابر با ${l}` : `${a > b ? '▲' : '▼'} ${fa(Math.abs(a - b))} ${a > b ? 'بیشتر' : 'کمتر'} از ${l}`;
const avg = ds => ds.length ? Math.round(C.total(ds) / ds.length) : 0;
const arrows = (p, n) => `<div class="arw"><button data-go="${p ?? ''}" ${p == null ? 'disabled' : ''} aria-label="قبلی">${svg('M9 5l7 7-7 7', 22)}</button><button data-go="${n ?? ''}" ${n == null ? 'disabled' : ''} aria-label="بعدی">${svg('M15 5l-7 7 7 7', 22)}</button></div>`;
const top_ = (k, h, s, nav, extra) => `<header class="top" style="background:${G[k]}">${ECG}<div class="row"><div><h1>${h}</h1>${'dwm'.includes(k) ? `<button class="pick" data-act="pick" aria-haspopup="dialog" aria-label="انتخاب تاریخ، ${s}">${svg('M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', 17)}${s}${svg('M7 10l5 5 5-5', 15)}</button>` : `<div class="sub">${s}</div>`}</div>${nav}</div>${extra}</header>`;
const kp = a => `<div class="kp">${a.map(([l, v, s]) => `<div>${l}<b class="${s ? 's' : ''}">${v}</b></div>`).join('')}</div>`;
const listed = v => Object.entries(v).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1] || KEYS.indexOf(a[0]) - KEYS.indexOf(b[0]));
const bars = v => { const o = listed(v), m = o.length ? o[0][1] : 1; return o.map(([k, n]) => `<div class="sv">${ic(k)}<div>${esc(name(k))}<span class="tr"><i style="width:${n / m * 100}%;background:${color(k)}"></i></span></div><b>${fa(n)}</b></div>`).join('') || '<p class="mut">خدمتی ثبت نشده است.</p>'; };

function columns(cols) { // [{label, day|total, v, t, go}] stacked by service, one axis
  const max = Math.max(1, ...cols.map(c => c.t)), step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find(s => max / s <= 4.5) || 10000;
  const top = step * Math.ceil(max * 1.08 / step), H = 165, W = 296, w = W / cols.length, bw = Math.min(24, w * .6);
  let o = '';
  for (let t = 0; t <= top; t += step) o += `<path d="M0 ${188 - t / top * H}H${W}" stroke="${t ? '#f0e4e7' : '#cdb9be'}"/><text x="324" y="${192 - t / top * H}" text-anchor="end">${fa(t)}</text>`;
  cols.forEach((c, i) => {
    const X = W - w * (i + .5); let y = 188;
    const ks = KEYS.filter(k => c.v && c.v[k]);
    ks.forEach((k, j) => {
      const h = c.v[k] / top * H, x = X - bw / 2, g = j && h > 3 ? 2 : 0; y -= h;
      o += j === ks.length - 1 && h > 6 ? `<path d="M${x} ${y + h - g}V${y + 4}q0-4 4-4h${bw - 8}q4 0 4 4V${y + h - g}z" fill="${color(k)}"/>` : `<rect x="${x}" y="${y}" width="${bw}" height="${h - g}" fill="${color(k)}"/>`;
    });
    if (c.t) o += `<text x="${X}" y="${y - 6}" text-anchor="middle" style="fill:#241d3b;font-weight:900;font-size:13px">${fa(c.t)}</text>`;
    else o += `<text x="${X}" y="180" text-anchor="middle">–</text>`;
    o += `<text x="${X}" y="207" text-anchor="middle" style="font-weight:700">${c.label}</text>`;
    if (c.go) o += `<rect data-act="${c.go}" role="button" tabindex="0" aria-label="${esc(c.aria)}" x="${X - w / 2}" y="0" width="${w}" height="212" fill="transparent" style="cursor:pointer"/>`;
  });
  const used = KEYS.filter(k => cols.some(c => c.v && c.v[k]));
  return `<svg viewBox="0 0 326 212" style="direction:ltr;display:block;width:100%">${o}</svg><div class="lg">${used.map(k => `<span><i style="background:${color(k)}"></i>${esc(name(k))}</span>`).join('')}</div>`;
}
const changes = (a, b, l) => {
  const o = KEYS.map(k => [k, (a[k] || 0) - (b[k] || 0)]).filter(x => x[1]).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 3);
  return o.length ? `<div class="cd"><h2>بیشترین تغییر نسبت به ${l}</h2>${o.map(([k, n]) => `<div class="sv">${ic(k)}<span>${esc(name(k))}</span><b style="font-size:15px">${n > 0 ? '▲' : '▼'} ${fa(Math.abs(n))}</b></div>`).join('')}</div>` : '';
};

const V = {
  d() {
    const i = DAYS.findIndex(d => d.s === st.day), d = DAYS[i], [a, b] = mrange(mk(d.s)), mo = range(a, b), rec = best(mo).t, p = rec ? d.t / rec : 0;
    const heart = `<svg class="beat" role="img" aria-label="${fa(Math.round(p * 100))} درصد رکورد ماه" width="138" height="130" viewBox="0 0 100 94"><defs><clipPath id="hc"><path d="${HP}"/></clipPath></defs><path d="${HP}" fill="#6d0a22"/><g clip-path="url(#hc)"><path d="M0 ${90 - 82 * p}q12.5-6 25 0t25 0t25 0t25 0V94H0z" fill="#ff7d93"/></g><path d="${HP}" fill="none" stroke="#fff" stroke-width="3"/><rect x="24" y="33" width="52" height="33" rx="10" fill="#fff"/><text x="50" y="50" text-anchor="middle" style="fill:#a50f33;font-size:17px;font-weight:900">${fa(Math.round(p * 100))}٪</text><text x="50" y="61" text-anchor="middle" style="fill:#a50f33;font-size:8.5px;font-weight:800">رکورد ماه</text></svg>`;
    return top_('d', 'خسته نباشی دکتر!', full(d.s), arrows(DAYS[i - 1]?.s, DAYS[i + 1]?.s), `<div class="row"><div><div class="big">${fa(d.t)}<small> خدمت</small></div>${DAYS[i - 1] ? `<span class="pill">${delta(d.t, DAYS[i - 1].t, 'روز کاری قبل')}</span>` : ''}</div>${heart}</div>`)
      + `<div class="bd"><div class="cd"><h2>این روز چه کارهایی کردی؟</h2>${bars(d.v)}</div><div class="cd row"><span style="font-size:14px;font-weight:600">میانگین روزهای کاری ${MONTHS[mk(d.s) % 12]}</span><b style="font-size:22px;font-weight:900">${fa(avg(mo))}</b></div></div>`;
  },
  w() {
    const a = st.week, ds = range(a, a + 6), part = DAYS.at(-1).s < a + 6, pv = range(a - 7, part ? DAYS.at(-1).s - 7 : a - 1), pl = part ? 'همین روزهای هفته قبل' : 'هفته قبل', t = C.total(ds), b = best(ds);
    const before = DAYS.filter(d => d.s < a).at(-1), after = DAYS.find(d => d.s > a + 6), ws = d => d && d.s - C.weekday(d.s);
    const cols = WEEK.map((n, i) => { const d = ds.find(x => x.s === a + i); return { label: 'شیدسچپج'[i], v: d?.v, t: d?.t || 0, go: d && 'day:' + d.s, aria: `${n}، ${fa(d?.t || 0)} خدمت` }; });
    return top_('w', 'ضربان هفته', `${dm(a)} تا ${dm(a + 6)} ${fa(C.fromSerial(a + 6).y)}`, arrows(ws(before), ws(after)), kp([['کل هفته', fa(t)], ['روز کاری', fa(ds.length)], ['پرکارترین', b ? WEEK[C.weekday(b.s)] : '–', 1]]))
      + `<div class="bd"><div class="cd"><h2>هر روز، به تفکیک خدمت</h2>${columns(cols)}<p class="mut" style="margin-top:6px">${pv.length ? delta(t, C.total(pv), pl) + '. ' : ''}برای جزئیات، روی هر ستون بزن.</p></div><div class="cd"><h2>جمع خدمات هفته</h2>${bars(C.byService(ds))}</div>${pv.length ? changes(C.byService(ds), C.byService(pv), pl) : ''}</div>`;
  },
  m() {
    const [a, b] = mrange(st.month), ds = range(a, b), t = C.total(ds), n = MONTHS[st.month % 12], y = fa(Math.floor(st.month / 12));
    const [pa, pb] = mrange(st.month - 1), part = DAYS.at(-1).s < b, pv = range(pa, part ? Math.min(pb, pa + DAYS.at(-1).s - a) : pb), pl = part ? 'همین روزهای ماه قبل' : 'ماه قبل', before = DAYS.filter(d => d.s < a).at(-1), after = DAYS.find(d => d.s > b);
    const R = ['#fbd3da', '#f5a3b1', '#ea6f86', '#cf2747', '#8f0d2c'], ts = ds.map(d => d.t), lo = Math.min(...ts), hi = Math.max(...ts);
    let cal = WEEK.map((_, i) => `<span class="mut h">${'شیدسچپج'[i]}</span>`).join('') + '<span></span>'.repeat(C.weekday(a));
    for (let s = a; s <= b; s++) {
      const d = ds.find(x => x.s === s), j = fa(s - a + 1);
      if (!d) { cal += `<span style="color:#665f7d;font-weight:500">${j}</span>`; continue; }
      const k = hi === lo ? 2 : Math.min(4, Math.floor((d.t - lo) / (hi - lo) * 5));
      cal += `<button data-act="day:${s}" aria-label="${dm(s)}، ${fa(d.t)} خدمت" style="color:${k > 2 ? '#fff' : '#241d3b'}"><svg viewBox="0 0 100 92" preserveAspectRatio="none"><path d="${HP}" fill="${R[k]}"/></svg><em>${j}</em></button>`;
    }
    const v = C.byService(ds), months = [...new Set(DAYS.map(d => mk(d.s)))].filter(k => k <= st.month).slice(-6);
    const trend = months.length > 1 ? `<div class="cd"><h2>روند ماه‌ها</h2>${columns(months.map(k => { const x = range(...mrange(k)); return { label: MONTHS[k % 12], v: C.byService(x), t: C.total(x), go: 'month:' + k, aria: `${MONTHS[k % 12]}، ${fa(C.total(x))} خدمت` }; }))}</div>` : '';
    return top_('m', 'نبض ' + n, n + ' ' + y, arrows(before && mk(before.s), after && mk(after.s)), kp([['کل ماه', fa(t)], ['روز کاری', fa(ds.length)], ['میانگین روز', fa(avg(ds))]]))
      + `<div class="bd"><div class="cd"><h2>کدام روزها شلوغ‌تر بود؟</h2><div class="cal">${cal}</div><div class="ramp"><span class="mut">خلوت</span>${R.map(c => `<i style="background:${c}"></i>`).join('')}<span class="mut">شلوغ</span></div></div><div class="cd"><h2>تعداد هر خدمت در ماه</h2><div class="tiles">${listed(v).map(([k, x]) => `<div style="background:${color(k)}1f">${ic(k)}${esc(name(k))}<b>${fa(x)}</b></div>`).join('')}</div></div>${trend}${pv.length ? changes(v, C.byService(pv), pl) : ''}</div>`;
  },
  r() {
    const b = best(DAYS), wk = {}, mo = {};
    DAYS.forEach(d => { const w = d.s - C.weekday(d.s), m = mk(d.s); wk[w] = (wk[w] || 0) + d.t; mo[m] = (mo[m] || 0) + d.t; });
    const mx = o => Object.entries(o).sort((x, y) => y[1] - x[1])[0], bw = mx(wk), bm = mx(mo);
    const grads = ['#5a2bb5,#1f5fc4', '#8f0d2c,#d0193f', '#0b6b5e,#0b7285', '#8a2f0a,#b8390c'];
    const card = (i, l, v, s) => `<div class="rec" style="background:linear-gradient(135deg,${grads[i % 4]})">${l}<b>${v}</b>${s}</div>`;
    const all = C.byService(DAYS), sv = listed(all).map(([k]) => [k, DAYS.reduce((a, d) => (d.v[k] || 0) > (a.v[k] || 0) ? d : a)]);
    const by = WEEK.map((_, i) => DAYS.filter(d => C.weekday(d.s) === i)), av = by.map(avg), m = Math.max(...av), i = av.indexOf(m);
    return top_('r', 'رکوردها', `از ${dm(DAYS[0].s)} ${fa(C.fromSerial(DAYS[0].s).y)}`, '', `<div class="row" style="margin-top:12px;justify-content:flex-start;gap:14px"><svg class="beat" aria-hidden="true" width="76" height="72" viewBox="0 0 100 94"><path d="${HP}" fill="#fff"/><path d="M10 48h22l8-18 13 34 9-16h28" fill="none" stroke="#c2184b" stroke-width="6" stroke-linejoin="round"/></svg><div><div class="sub">پرکارترین روز</div><div style="font-size:30px;font-weight:900;line-height:1.35">${fa(b.t)} خدمت</div><div class="sub">${full(b.s)}</div></div></div>`)
      + `<div class="bd"><div class="recs">${card(0, 'پرکارترین هفته', fa(bw[1]) + ' خدمت', `از ${dm(+bw[0])}`)}${card(1, 'پرکارترین ماه', fa(bm[1]) + ' خدمت', `${MONTHS[bm[0] % 12]} ${fa(Math.floor(bm[0] / 12))}`)}${card(2, 'کل خدمات تا امروز', fa(C.total(DAYS)), `در ${fa(DAYS.length)} روز کاری`)}${card(3, 'میانگین هر روز کاری', fa(avg(DAYS)), 'خدمت')}</div>
      <div class="cd"><h2>میانگین هر روز هفته</h2>${av.map((n, j) => by[j].length ? `<div class="hb"><span>${WEEK[j]}</span><span><i style="width:${n / (m || 1) * 100}%;background:${n === m ? '#cf2747' : '#f5b3be'}"></i></span><b>${fa(n)}</b></div>` : '').join('')}${DAYS.length >= 14 ? `<p class="mut" style="margin-top:6px">${WEEK[i]}‌ها به طور میانگین شلوغ‌ترین روز هفته‌اند.</p>` : ''}</div>
      <div class="cd"><h2>بیشترین تعداد هر خدمت در یک روز</h2>${sv.map(([k, d]) => `<div class="sv">${ic(k)}<span>${esc(name(k))}<br><span class="mut">${dm(d.s)} ${fa(C.fromSerial(d.s).y)}</span></span><b>${fa(d.v[k])}</b></div>`).join('')}</div></div>`;
  },
  a() {
    const last = DAYS.at(-1), gaps = [];
    if (last) for (let s = last.s; s >= Math.max(DAYS[0].s, last.s - 60); s--) if (C.weekday(s) !== 6 && !DAYS.some(d => d.s === s)) gaps.push(s);
    const when = meta.read ? time(meta.read) : '';
    return top_('a', 'پیامک‌ها', last ? `${fa(DAYS.length)} روز ثبت شده` : 'هنوز پیامکی خوانده نشده', '', `<div class="row" style="margin-top:14px;background:#ffffff2b;border-radius:18px;padding:11px 14px"><div><b style="font-size:15px;font-weight:800">${last ? 'آخرین پیامک: ' + dm(last.s) : 'برای شروع، آیکون گزارش قلب را بزن'}</b><div class="sub">${when ? 'آخرین خواندن: ' + when : 'یا پیامک‌ها را پایین همین صفحه بچسبان'}</div></div></div>`)
      + `<div class="bd">${diag ? `<div class="cd" role="alert" style="border:2px solid #cf2747"><h2>پیامک‌ها نرسیدند</h2><p style="font-size:14px;line-height:1.9">${esc(diag)}</p></div>` : ''}${last ? '' : `<a class="btn" href="guide.html" style="background:${G.d};text-decoration:none">راهنمای نصب</a>`}${priv ? '<div class="cd" role="alert" style="border:2px solid #cf2747"><h2>صفحه خصوصی باز است</h2><p style="font-size:14px;line-height:1.9">به نظر می‌رسد Safari در حالت Private است. با بستن این صفحه همه پیامک‌ها پاک می‌شوند. در Safari به صفحه‌های معمولی برگرد و دوباره آیکون را بزن.</p></div>' : ''}<div class="cd"><h2>خواندن پیامک‌ها</h2><p class="mut" style="margin-bottom:8px">Shortcut گوشی اجرا می‌شود و فقط پیامک‌هایی که اینجا نیستند اضافه می‌شوند.</p><a class="btn" id="run" href="shortcuts://run-shortcut?name=${encodeURIComponent(meta.sc || 'گزارش قلب')}" style="background:${G.d};text-decoration:none">خواندن پیامک‌های جدید</a><details style="margin-top:10px"><summary class="mut" style="min-height:44px;display:flex;align-items:center;cursor:pointer">نام Shortcut: ${esc(meta.sc || 'گزارش قلب')}، تغییر بده</summary><input id="sc" aria-label="نام Shortcut" value="${esc(meta.sc || 'گزارش قلب')}" style="width:100%;min-height:46px;border:1px solid #e2d8e4;border-radius:14px;padding:0 12px;font:inherit;font-size:16px"><button class="btn lt" data-act="sc" style="margin-top:8px">ذخیره نام</button></details></div><div class="cd"><h2>وارد کردن دستی</h2><p class="mut" style="margin-bottom:8px">پیامک‌ها را کپی کن و دکمه را بزن. چند پیامک با هم هم می‌شود و پیامک تکراری دوباره حساب نمی‌شود.</p><button class="btn" data-act="clip" style="background:${G.a}">خواندن پیامک‌های کپی‌شده</button><div id="man" hidden style="margin-top:10px"><textarea id="txt" aria-label="متن پیامک" placeholder="متن پیامک‌ها را اینجا بچسبان"></textarea><button class="btn" data-act="add" style="background:${G.d};margin-top:8px">اضافه کن</button></div></div>
      ${last ? `<div class="cd"><h2>پایگاه داده اپ</h2>${byMonth()}<div class="li"><span>ذخیره روی گوشی</span><b>${dbOk ? 'در دو جا' : 'در یک جا'}</b></div><div class="li"><span>قدیمی‌ترین روز</span><b>${full(DAYS[0].s)}</b></div><div class="li"><span>جدیدترین روز</span><b>${full(last.s)}</b></div>${fresh.length ? `<p class="mut" style="margin-top:8px">تازه اضافه شد: ${fresh.slice(-12).map(dm).join('، ')}${fresh.length > 12 ? ' و …' : ''}</p>` : ''}${meta.cut ? '<p role="alert" style="color:#b5123e;font-weight:700;margin-top:8px">متن پیامک‌ها وسط راه بریده شده و کامل نرسیده است.</p>' : ''}</div>` : ''}
      ${(meta.log || []).length ? `<div class="cd"><h2>خواندن‌های اخیر</h2>${meta.log.map(l => `<div class="li" style="align-items:flex-start"><span>${time(l.t)}<br><span class="mut">${esc(l.src || '')}</span></span><b style="text-align:left">${fa(l.got)} پیامک، ${l.n ? fa(l.n) + ' جدید' : 'همه تکراری'}<br><span class="mut" style="font-weight:500">${l.a === l.b ? dm(l.a) : dm(l.a) + ' تا ' + dm(l.b)}</span></b></div>`).join('')}</div>` : ''}
      ${meta.nbad ? `<div class="cd" role="alert" style="border:2px solid #cf2747"><h2>${fa(meta.nbad)} پیامک خوانده نشد</h2><p class="mut">این پیامک‌ها رسیدند، ولی تاریخ یا تعداد در آنها پیدا نشد.</p>${meta.bad.map(b => `<p style="white-space:pre-line;font-size:13px;border-top:1px solid #eee;padding:8px 0">${esc(b)}</p>`).join('')}</div>` : ''}
      ${gaps.length ? `<div class="cd"><h2>روزهای بدون پیامک</h2><p class="mut">در دو ماه آخر، بدون جمعه‌ها. شاید تعطیل بوده یا پیامکش پاک شده است.</p>${gaps.slice(0, 12).map(s => `<div class="li"><span>${full(s)}</span></div>`).join('')}${gaps.length > 12 ? `<p class="mut">و ${fa(gaps.length - 12)} روز دیگر</p>` : ''}</div>` : ''}
      ${last ? `<div class="cd"><h2>خروجی و پشتیبان</h2><button class="btn lt" data-act="csv">فایل برای اکسل</button><button class="btn lt" data-act="bak" style="margin-top:8px">ذخیره نسخه پشتیبان</button><label class="btn lt" style="margin-top:8px;cursor:pointer">برگرداندن نسخه پشتیبان<input id="res" type="file" accept=".json,application/json" style="position:absolute;opacity:0;width:1px;height:1px"></label></div>` : ''}<p class="mut" style="text-align:center;padding:0 10px">اطلاعات فقط روی همین گوشی می‌ماند و جایی فرستاده نمی‌شود.</p></div>`;
  } };

function render(scroll = true) {
  const t = DAYS.length ? st.tab : 'a';
  $('#app').innerHTML = V[t]();
  $('#nav').innerHTML = TABS.map(([k, l, p]) => `<button data-act="tab:${k}" class="${k === t ? 'on' : ''}" ${k === t ? 'aria-current="page"' : ''}><span style="${k === t ? 'background:' + G[k] : ''}">${svg(p, 21)}</span>${l}</button>`).join('');
  if (scroll) scrollTo(0, 0);
}
// Date picker: a sheet with a month grid (day, week) or a year grid (month). Only periods that have messages can be chosen.
const pk = { y: 0, m: 0 };
function sheet() {
  const t = st.tab, has = new Map(DAYS.map(d => [d.s, d.t])), first = mk(DAYS[0].s), last = mk(DAYS.at(-1).s);
  let title, prev, next, body;
  if (t === 'm') {
    title = fa(pk.y); prev = Math.floor(first / 12) < pk.y; next = Math.floor(last / 12) > pk.y;
    body = `<div class="mons">${MONTHS.map((n, i) => {
      const k = pk.y * 12 + i, c = range(...mrange(k)).length;
      return `<button data-act="choose:${k}" ${c ? '' : 'disabled'} ${k === st.month ? 'aria-current="true"' : ''}>${n}<small>${c ? fa(c) + ' روز' : '–'}</small></button>`;
    }).join('')}</div>`;
  } else {
    const k = pk.y * 12 + pk.m, [a, b] = mrange(k);
    title = MONTHS[pk.m] + ' ' + fa(pk.y); prev = first < k; next = last > k;
    const cell = s => { const j = C.fromSerial(s); return s < a || s > b ? `<span class="out">${fa(j.d)}</span>` : null; };
    let rows = '';
    for (let w = a - C.weekday(a); w <= b; w += 7) {
      const ds = [...Array(7).keys()].map(i => w + i);
      if (t === 'w') {
        const n = ds.filter(s => has.has(s)).length;
        rows += `<button class="wk" data-act="choose:${w}" ${n ? '' : 'disabled'} ${w === st.week ? 'aria-current="true"' : ''} aria-label="هفته ${dm(w)} تا ${dm(w + 6)}، ${fa(n)} روز کاری">${ds.map(s => cell(s) || `<span class="${has.has(s) ? 'has' : ''}">${fa(s - a + 1)}</span>`).join('')}</button>`;
      } else rows += `<div class="wk">${ds.map(s => cell(s) || `<button data-act="choose:${s}" class="${has.has(s) ? 'has' : ''}" ${has.has(s) ? '' : 'disabled'} ${s === st.day ? 'aria-current="true"' : ''} aria-label="${dm(s)}">${fa(s - a + 1)}</button>`).join('')}</div>`;
    }
    body = `<div class="wk hd">${[...'شیدسچپج'].map(x => `<span>${x}</span>`).join('')}</div>${rows}`;
  }
  $('#pick').innerHTML = `<div class="row"><b>${{ d: 'انتخاب روز', w: 'انتخاب هفته', m: 'انتخاب ماه' }[t]}</b><button data-act="shut" class="x" aria-label="بستن">${svg('M6 6l12 12M18 6L6 18', 20)}</button></div>
    <div class="row yr"><button data-act="flip:-1" ${prev ? '' : 'disabled'} aria-label="قبلی">${svg('M9 5l7 7-7 7', 22)}</button><b>${title}</b><button data-act="flip:1" ${next ? '' : 'disabled'} aria-label="بعدی">${svg('M15 5l-7 7 7 7', 22)}</button></div>${body}
    <p class="mut">${t === 'm' ? 'ماه‌های کم‌رنگ پیامکی ندارند.' : (t === 'w' ? 'روی هر ردیف بزن تا همان هفته باز شود.' : 'روزهای رنگی پیامک دارند.')}</p>`;
}
const time = t => new Intl.DateTimeFormat('fa-IR-u-ca-persian', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).format(t);
const byMonth = () => { const m = {}; DAYS.forEach(d => { m[mk(d.s)] = (m[mk(d.s)] || 0) + 1; }); return Object.keys(m).sort((a, b) => b - a).slice(0, 12).map(k => `<div class="li"><span>${MONTHS[k % 12]} ${fa(Math.floor(k / 12))}</span><b>${fa(m[k])} روز</b></div>`).join(''); };
function latest() { const d = DAYS.at(-1); if (d) { st.day = d.s; st.week = d.s - C.weekday(d.s); st.month = mk(d.s); } }
let fresh = []; // days added by the last reading
let tt; const toast = m => { const e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 4000); };
function take(text, src) {
  pull();
  const items = C.parse(text || '');
  if (!items.length) { toast('پیامک بیمارستان در این متن پیدا نشد.'); return false; }
  const n = C.merge(store, items); const was = new Set(DAYS.map(d => d.s)); meta.rev = meta.read = Date.now(); const k = C.check(text); meta.got = k.got; meta.bad = k.bad.slice(0, 5); meta.nbad = k.bad.length; meta.old = Math.min(...items.map(x => x.s)); meta.cut = false; meta.ok = new Set(items.map(x => x.s)).size; meta.log = [{ t: meta.read, src, got: k.got || items.length, n, a: meta.old, b: Math.max(...items.map(x => x.s)) }, ...(meta.log || [])].slice(0, 8);
  refresh(); latest(); fresh = DAYS.filter(d => !was.has(d.s)).map(d => d.s);
  const ok = save();
  toast(!ok ? 'خوانده شد، ولی روی گوشی ذخیره نشد.' : n ? `${fa(n)} پیامک جدید اضافه شد${items.length > n ? `، ${fa(items.length - n)} تا از قبل بود` : ''}.` : 'همه پیامک‌ها قبلاً خوانده شده‌اند.');
  return true;
}
async function give(fn, type, text) {
  const f = new File([text], fn, { type });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (e) { if (e.name !== 'AbortError') toast('ذخیره فایل انجام نشد.'); } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = fn; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}
const ACT = {
  pick() { const k = st.tab === 'm' ? st.month : mk(st.tab === 'w' ? st.week + 6 : st.day), z = Math.min(k, mk(DAYS.at(-1).s)); pk.y = Math.floor(z / 12); pk.m = z % 12; sheet(); $('#pick').showModal(); },
  flip(v) { if (st.tab === 'm') pk.y += +v; else { const k = pk.y * 12 + pk.m + +v; pk.y = Math.floor(k / 12); pk.m = k % 12; } sheet(); },
  choose(v) { st[{ d: 'day', w: 'week', m: 'month' }[st.tab]] = +v; $('#pick').close(); render(); },
  shut() { $('#pick').close(); },
  tab: v => { st.tab = v; render(); }, day: v => { st.tab = 'd'; st.day = +v; render(); }, month: v => { st.month = +v; render(); },
  async clip() { try { if (take(await navigator.clipboard.readText(), 'دستی')) { st.tab = 'd'; render(); } } catch (e) { $('#man').hidden = false; $('#txt').focus(); } },
  sc() { const v = $('#sc').value.trim().slice(0, 80); meta.sc = v; meta.rev = Date.now(); save(); render(false); toast('ذخیره شد.'); },
  add() { if (take($('#txt').value, 'دستی')) { st.tab = 'd'; render(); } },
  csv() {
    const q = s => '"' + String(s).replace(/^[=+\-@\t]/, "'$&").replace(/"/g, '""') + '"', p = n => String(n).padStart(2, '0');
    give('heart-report.csv', 'text/csv', '\ufeff' + [['تاریخ', 'روز', ...KEYS.map(name), 'جمع'], ...DAYS.map(d => { const j = C.fromSerial(d.s); return [`${j.y}/${p(j.m)}/${p(j.d)}`, WEEK[C.weekday(d.s)], ...KEYS.map(k => d.v[k] || 0), d.t]; })].map(r => r.map(q).join(',')).join('\r\n'));
  },
  bak() { give('heart-report-backup.json', 'application/json', JSON.stringify({ app: KEY, items: Object.values(store) })); } };
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]');
  if (g && !g.disabled) { st[{ d: 'day', w: 'week', m: 'month' }[st.tab]] = +g.dataset.go; return render(false); }
  if (e.target.id === 'pick') return $('#pick').close();
  const a = e.target.closest('[data-act]'); if (!a || a.disabled) return;
  const [k, v] = a.dataset.act.split(':'); ACT[k](v);
});
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('rect[data-act]')) { e.preventDefault(); const [k, v] = e.target.dataset.act.split(':'); ACT[k](v); } });
document.addEventListener('change', async e => {
  if (e.target.id !== 'res' || !e.target.files[0]) return;
  try {
    const x = JSON.parse(await e.target.files[0].text());
    if (x.app !== KEY || !Array.isArray(x.items)) throw 0;
    const ok = x.items.filter(i => i && Number.isInteger(i.s) && Math.abs(i.s) < 40000 && typeof i.c === 'string' && i.v && typeof i.v === 'object' && Object.values(i.v).every(n => Number.isInteger(n) && n >= 0));
    const n = C.merge(store, ok); refresh(); save(); latest(); render(); toast(`${fa(n)} روز برگردانده شد.`);
  } catch (err) { toast('این فایل نسخه پشتیبان گزارش قلب نیست.'); }
});
// The iPhone shortcut opens this page with the messages after '#'. That part of an address never leaves the phone.
let diag = '', priv = false;
function fromHash() {
  if (!location.href.includes('#')) return false;
  const h = location.hash; history.replaceState(null, '', location.pathname);
  diag = '';
  if (h.length < 2) {
    diag = 'Shortcut اپ را باز کرد، ولی هیچ متنی همراهش نبود. یا Find Message پیامکی پیدا نکرده، یا متغیر Base64 Encoded بعد از # نیست.';
  } else {
    // Base64 is the normal form. Plain text also works, in case the Base64 step was left out.
    let t = ''; try { t = C.decode(h); } catch (e) {}
    if (!C.parse(t).length) { let p = h.slice(1); try { p = decodeURIComponent(p); } catch (e) {} if (C.parse(p).length) t = p; }
    const cut = t.endsWith('\ufffd') || h.slice(1).replace(/%3D/gi, '=').length % 4 && /^#[\w+\/=%-]+$/.test(h);
    if (cut && t.lastIndexOf('پزشک') > 0) t = t.slice(0, t.lastIndexOf('پزشک')); // half a message must not be counted
    if (take(t, 'Shortcut')) { st.tab = 'm'; if (cut) { meta.cut = true; meta.rev = Date.now(); save(); } }
    else diag = `از Shortcut ${fa(h.length - 1)} حرف رسید، ولی پیامک بیمارستان در آن نبود. ${t ? 'فیلتر Sender یا مرحله Combine Text را نگاه کن.' : 'مرحله Base64 Encode را نگاه کن.'}`;
  }
  if (diag) st.tab = 'a';
  return true;
}
refresh(); latest(); fromHash(); render();
addEventListener('hashchange', () => { if (fromHash()) render(); });
// Show what another tab added.
const catchUp = () => { if (document.querySelector('dialog[open]') || (document.activeElement && document.activeElement.matches('input,textarea'))) return; const none = !DAYS.length; if (pull()) { refresh(); if (none) latest(); render(false); } };
addEventListener('storage', catchUp); addEventListener('pageshow', catchUp); document.addEventListener('visibilitychange', () => { if (!document.hidden) catchUp(); });
// If one copy was lost, the other one restores it.
opened.then(put).then(() => { const n = DAYS.length; refresh(); if (DAYS.length !== n) { if (!n) latest(); render(false); } if (DAYS.length || meta.sc) save(); });
// Safari refuses this call in private browsing.
if (!window.chrome && navigator.storage && navigator.storage.getDirectory) navigator.storage.getDirectory().catch(() => { priv = true; if (st.tab === 'a' || !DAYS.length) render(false); else toast('Safari در حالت خصوصی است و چیزی ذخیره نمی‌ماند.'); });
if ('serviceWorker' in navigator && navigator.serviceWorker.controller) { let once = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (!once) { once = true; location.reload(); } }); } // show a new version at once
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
