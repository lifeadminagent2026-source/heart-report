// Pure logic: Jalali dates, SMS parsing, statistics. No DOM, no network.
(function (g) {
  const toEn = s => String(s).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632);
  const fa = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
  const MONTHS = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
  const WEEK = ['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'];

  // 33-year arithmetic calendar, correct for 1343..1502. Serial 0 = 1 Farvardin 1400 (a Sunday).
  const leap = y => [1, 5, 9, 13, 17, 22, 26, 30].includes(((y % 33) + 33) % 33);
  const mlen = (y, m) => m <= 6 ? 31 : m <= 11 ? 30 : leap(y) ? 30 : 29;
  function serial(y, m, d) {
    let n = 0;
    for (let k = 1400; k < y; k++) n += leap(k) ? 366 : 365;
    for (let k = y; k < 1400; k++) n -= leap(k) ? 366 : 365;
    return n + (m <= 7 ? (m - 1) * 31 : 186 + (m - 7) * 30) + d - 1;
  }
  function fromSerial(n) {
    let y = 1400;
    while (n < 0) { y--; n += leap(y) ? 366 : 365; }
    while (n >= (leap(y) ? 366 : 365)) { n -= leap(y) ? 366 : 365; y++; }
    let m = 1;
    while (n >= mlen(y, m)) { n -= mlen(y, m); m++; }
    return { y, m, d: n + 1 };
  }
  const weekday = n => (((n + 1) % 7) + 7) % 7; // 0 = Saturday

  // Services that the user confirmed are the same are added together.
  const squash = s => s.replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[\s\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff\u0640]/g, '');
  const ALIAS = { 'ویزیتدرمانگاه': 'clinic', 'ویزیتپروندههایبستریوسرپایی': 'files', 'مشاوره': 'consult', 'اعمالطبی': 'proc',
    'نوارقلب': 'ecg', 'الکتروکاردیوگرافی': 'ecg', 'اکوکاردیوگرافی': 'echo' };
  const NAMES = { clinic: 'ویزیت درمانگاه', files: 'ویزیت پرونده‌ها', consult: 'مشاوره', proc: 'اعمال طبی', ecg: 'نوار قلب', echo: 'اکوکاردیوگرافی' };
  const clean = s => s.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/\s+/g, ' ').trim();

  const tidy = t => toEn(t).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/\r/g, '\n');
  // What arrived: number of hospital messages, and the ones that gave no report.
  function check(text) {
    const parts = tidy(text).split(/(?=پزشک\s*محترم)/).filter(p => /^پزشک\s*محترم/.test(p));
    return { got: parts.length, bad: parts.filter(p => !parse(p).length).map(p => p.trim().slice(0, 300)) };
  }
  // Text may hold one message or hundreds in any order. Returns [{s: serial, c: centre, v: {service: count}}].
  function parse(text) {
    text = tidy(text);
    // Year first or day first; / - . or the Arabic date separator between the numbers.
    const re = /(?<!\d)(?:(1[34]\d\d)\s*[\/\-.\u060d\u2044\u2215]\s*(\d{1,2})\s*[\/\-.\u060d\u2044\u2215]\s*(\d{1,2})|(\d{1,2})\s*[\/\-.\u060d\u2044\u2215]\s*(\d{1,2})\s*[\/\-.\u060d\u2044\u2215]\s*(1[34]\d\d))(?!\d)/g, hits = [];
    let m;
    while ((m = re.exec(text))) hits.push(m);
    const out = [];
    hits.forEach((h, i) => {
      const y = +(h[1] || h[6]), mo = +(h[2] || h[5]), d = +(h[3] || h[4]);
      if (mo < 1 || mo > 12 || d < 1 || d > mlen(y, mo)) return;
      let body = text.slice(h.index + h[0].length, i + 1 < hits.length ? hits[i + 1].index : undefined);
      body = body.split(/پزشک\s*محترم/)[0];
      const v = {};
      let end = 0, n = 0, it;
      const item = /([^\d:,،\n]*[^\d\s:,،][^\d:,،\n]*?)\s*:\s*(\d{1,4})(?!\d)/g;
      while ((it = item.exec(body))) {
        const name = clean(it[1]);
        const key = ALIAS[squash(name)] || name;
        v[key] = (v[key] || 0) + +it[2];
        end = item.lastIndex; n++;
      }
      if (!n) return;
      const c = (body.slice(end).split('\n').map(l => clean(l.replace(/لغو\s*\d+.*/, '')).replace(/^[,،\s]+/, '')).find(Boolean) || '').slice(0, 80);
      out.push({ s: serial(y, mo, d), c, v });
    });
    return out;
  }
  const sum = v => Object.values(v).reduce((a, b) => a + b, 0);
  // Re-reading the same message changes nothing. For a corrected message on the same day the fuller one wins.
  function merge(store, items) {
    let added = 0;
    for (const x of items) {
      let k = x.s + '|' + squash(x.c);
      // A copy that lost its last line must not count as a second centre.
      if (!store[k]) k = Object.keys(store).find(q => q.startsWith(x.s + '|') && (!x.c || q === x.s + '|')) || k;
      const old = store[k];
      if (!old) added++;
      if (!old || sum(x.v) > sum(old.v)) store[k] = x;
    }
    return added;
  }
  // One record per day, centres added together.
  function days(store) {
    const by = {};
    for (const x of Object.values(store)) {
      const d = by[x.s] || (by[x.s] = { s: x.s, v: {} });
      for (const k in x.v) d.v[k] = (d.v[k] || 0) + x.v[k];
    }
    return Object.values(by).map(d => ({ ...d, t: sum(d.v) })).sort((a, b) => a.s - b.s);
  }
  const total = ds => ds.reduce((a, d) => a + d.t, 0);
  const byService = ds => { const v = {}; ds.forEach(d => { for (const k in d.v) v[k] = (v[k] || 0) + d.v[k]; }); return v; };
  function decode(hash) {
    let h = hash.replace(/^#/, '');
    if (!h) return '';
    if (h.startsWith('t=')) return decodeURIComponent(h.slice(2));
    try { h = decodeURIComponent(h); } catch (e) {}
    h = h.replace(/^b=/, '').replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/');
    return new TextDecoder().decode(Uint8Array.from(atob(h), c => c.charCodeAt(0)));
  }
  g.Core = { fa, toEn, MONTHS, WEEK, NAMES, serial, fromSerial, weekday, mlen, parse, check, merge, days, total, byService, sum, decode };
})(typeof window === 'undefined' ? globalThis : window);
