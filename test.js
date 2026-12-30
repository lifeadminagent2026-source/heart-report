require('./core.js');const C=globalThis.Core,a=require('assert');
const f=new Intl.DateTimeFormat('en-u-ca-persian',{year:'numeric',month:'numeric',day:'numeric',timeZone:'UTC'});
for(let i=-3700;i<7300;i++){const d=new Date(Date.UTC(2021,2,21)+i*864e5),p=Object.fromEntries(f.formatToParts(d).map(x=>[x.type,parseInt(x.value)])),q=C.fromSerial(i);
 a.deepStrictEqual([q.y,q.m,q.d],[p.year,p.month,p.day]);a.equal(C.serial(q.y,q.m,q.d),i);a.equal(C.weekday(i),(d.getUTCDay()+1)%7);}
const msg=(dt,n=[11,3,1,5,6,8,3,15])=>`پزشک محترم نام نمونه تعداد خدمات ثبت شده به نام شما به شرح زیر است در تاریخ  \n${dt}\nویزیت درمانگاه:${n[0]}\n , الکتروکاردیوگرافی:${n[1]}\n , اکو کاردیوگرافی:${n[2]}\n , اکوکاردیوگرافی:${n[3]}\n , اعمال طبی:${n[4]}\n , مشاوره:${n[5]}\n , نوار قلب:${n[6]}\n , ویزیت پرونده های بستری و سرپایی:${n[7]}\n \nمرکز نمونه - شهر\nلغو11\n`;
const one=C.parse(msg('1405/08/12'));
a.deepEqual(one,[{s:C.serial(1405,8,12),c:'مرکز نمونه - شهر',v:{clinic:11,ecg:6,echo:6,proc:6,consult:8,files:15}}]);
a.equal(C.sum(one[0].v),52);
// many messages, joined with and without newline, flattened onto one line, Persian/Arabic letters and digits
const three=msg('1405/08/12')+msg('1405/08/11')+msg('1405/07/30');
a.equal(C.parse(three).length,3);
const flat=C.parse(three.replace(/\n/g,' '));a.equal(flat.length,3);flat.forEach(x=>a.equal(C.sum(x.v),52));
const ar=msg('۱۴۰۵/۰۸/۱۲').replace(/ی/g,'ي').replace(/ک/g,'ك').replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);a.equal(C.sum(C.parse(ar)[0].v),52);a.deepEqual(Object.keys(C.parse(ar)[0].v).sort(),Object.keys(one[0].v).sort());
// dedupe, correction, second centre, unknown service, junk
const st={};a.equal(C.merge(st,C.parse(three)),3);a.equal(C.merge(st,C.parse(three)),0);
C.merge(st,C.parse(msg('1405/08/12',[13,3,1,5,6,8,3,15])));a.equal(C.days(st).at(-1).t,54);
C.merge(st,C.parse(msg('1405/08/12').replace('مرکز نمونه','مرکز دوم')));a.equal(C.days(st).at(-1).t,106);
a.equal(C.parse('1405/10/08\nتست ورزش:3')[0].v['تست ورزش'],3);
a.deepEqual(C.parse('کد شما 12345 در 1405/13/40 ساعت 10:30'),[]);
const b=Buffer.from(three).toString('base64');a.equal(C.decode('#'+b),three);a.equal(C.decode('#'+encodeURIComponent(b)),three);a.equal(C.decode('#'+b.replace(/(.{76})/g,'$1\n')),three);
const s2={};C.merge(s2,C.parse(three));a.equal(C.merge(s2,C.parse(three.replace(/\n/g,' '))),0);a.equal(C.merge(s2,C.parse(msg('1405/08/12').split('مرکز')[0])),0);a.equal(C.days(s2).at(-1).t,52);
for(const x of ['1405/10/1','1405/10/01','\u200f1405\u200e/10\u200f/01','1405-10-01','01/10/1405','۱۴۰۵/۱۰/۰۱','1405 / 10 / 01','1405؍10؍01']){const p=C.parse(msg('1405/09/30')+msg(x)+msg('1405/10/02'));a.deepEqual(p.map(q=>q.s),[0,1,2].map(i=>C.serial(1405,9,30)+i),x);a.equal(C.sum(p[1].v),52);}
const ck=C.check(three+'پزشک محترم نام نمونه بدون تاریخ');a.equal(ck.got,4);a.equal(ck.bad.length,1);
console.log('ok');
