const assert=require('assert/strict');
const H=require('./harness');
const ROOT=process.argv[2];const ONLY=process.argv[3];
const MIN=60e3,DAY=864e5;
const T0=new Date('2026-12-16T09:00:00').getTime();
const base=(o={})=>({cards:{},log:{},newd:{},set:{newPerDay:10,maxRev:200,mode:'en',auto:false,voice:'',rate:0.9,...o}});
const st=p=>p.evaluate(()=>JSON.parse(JSON.stringify(window.__T.S)));
const cur=p=>p.evaluate(()=>window.__T.cur);
const stage=p=>p.evaluate(()=>document.querySelector('#stage').innerText);
async function show(p){await p.click('#bShow');}
async function gradeBtn(p,g){await p.click('.acts .g'+g);await p.clock.runFor(10)}
async function labels(p){return p.$$eval('.acts button',bs=>bs.map(b=>b.innerText.replace(/\s+/g,' ').trim()))}
async function step(p,g,adv=5000){await show(p);await gradeBtn(p,g);if(adv)await p.clock.fastForward(adv)}
// review card helper: graduated, due today
const rev=(i,e=2.5,d=T0-60e3,extra={})=>({e,i,s:-1,r:3,l:0,t:d-i*DAY,d,...extra});
const tests=[];const t=(n,f,o={})=>{f.opts=o;tests.push([n,f])};

// ---------- scheduler: pure function ----------
t('sched: new card buttons are 1 min / 6 min / 10 min / 4 days',async p=>{
  const r=await p.evaluate(now=>{const T=window.__T;return [1,2,3,4].map(g=>{const c=T.sched(null,g,now);return {s:c.s,dm:(c.d-now)/60e3,i:c.i}})},T0);
  assert.deepEqual(r.slice(0,3).map(x=>[x.s,x.dm]),[[0,1],[0,6],[1,10]]);
  assert.equal(r[3].s,-1);assert.equal(r[3].i,4);
});
t('sched: learning step 2 (10 min): Quên back to 1 min, Khó 10 min, Nhớ graduates 1 day, Dễ 4 days',async p=>{
  const r=await p.evaluate(now=>{const T=window.__T,c={e:2.5,i:0,s:1,r:2,l:0,d:now,t:now-600e3};return [1,2,3,4].map(g=>T.sched(c,g,now))},T0);
  assert.equal(r[0].s,0);assert.equal((r[0].d-T0)/MIN,1);
  assert.equal(r[1].s,1);assert.equal((r[1].d-T0)/MIN,10);
  assert.equal(r[2].s,-1);assert.equal(r[2].i,1);
  assert.equal(r[3].s,-1);assert.equal(r[3].i,4);
});
t('sched: graduated cards come due at 4 a.m. on the due day',async p=>{
  const r=await p.evaluate(now=>{const T=window.__T;const c=T.sched({e:2.5,i:0,s:1,r:2,l:0,d:now,t:now},3,now);return new Date(c.d).toString()},T0);
  assert.match(r,/Dec 17 2026 04:00:00/);
});
t('sched: review grades grow the interval and adjust ease',async p=>{
  const r=await p.evaluate(([now,c])=>{const T=window.__T;return [1,2,3,4].map(g=>T.sched(c,g,now))},[T0,rev(10)]);
  // Quên: lapse, 10-minute relearn step, ease -0.2, interval cut to 30%
  assert.equal(r[0].s,1);assert.equal((r[0].d-T0)/MIN,10);assert.equal(r[0].l,1);assert.equal(r[0].e,2.3);assert.equal(r[0].i,3);
  assert.ok(r[1].i>=10&&r[1].i<=13,'Khó '+r[1].i);assert.ok(Math.abs(r[1].e-2.35)<1e-9);
  assert.ok(r[2].i>=23&&r[2].i<=27,'Nhớ '+r[2].i);assert.equal(r[2].e,2.5);
  assert.ok(r[3].i>r[2].i,'Dễ > Nhớ');assert.ok(Math.abs(r[3].e-2.65)<1e-9);
});
t('sched: ease never below 1.3, interval capped at 10 years, review count kept',async p=>{
  const r=await p.evaluate(([now,a,b])=>{const T=window.__T;return [T.sched(a,1,now),T.sched(b,4,now)]},[T0,rev(5,1.3),rev(3000,3)]);
  assert.equal(r[0].e,1.3);assert.equal(r[0].r,4);assert.equal(r[1].i,3650);
});
t('sched: relearning card graduates with its reduced interval',async p=>{
  const r=await p.evaluate(now=>{const T=window.__T;let c=T.sched({e:2.5,i:10,s:-1,r:3,l:0,d:now,t:now},1,now);c=T.sched(c,3,now+600e3);return c},T0);
  assert.equal(r.s,-1);assert.equal(r.i,3);
});
t('fmt: minutes, hours, days, months, years',async p=>{
  const r=await p.evaluate(()=>{const f=window.__T.fmt;return [f(1),f(60e3),f(6*60e3),f(90*60e3),f(864e5),f(10*864e5),f(45*864e5),f(120*864e5),f(800*864e5)]});
  assert.deepEqual(r,['1 phút','1 phút','6 phút','2 giờ','1 ngày','10 ngày','1,5 tháng','4 tháng','2,2 năm']);
});
t('mergeIn: newer card wins, backup import wins a tie, logs keep the max',async p=>{
  const r=await p.evaluate(()=>{const T=window.__T;T.S.cards={a:{t:5,i:1},b:{t:9,i:1}};T.S.log={d:{n:3,rv:1}};
    T.mergeIn({cards:{a:{t:7,i:2},b:{t:8,i:2}},log:{d:{n:1,rv:4}}},false);const x=JSON.parse(JSON.stringify(T.S));
    T.mergeIn({cards:{a:{t:7,i:9}}},true);return [x.cards.a.i,x.cards.b.i,x.log.d,T.S.cards.a.i]});
  assert.deepEqual(r,[2,1,{n:3,rv:4},9]);
});

// ---------- the reported bug: short steps ----------
t('UI: buttons on a new card read 1 phút / 6 phút / 10 phút / 4 ngày',async p=>{
  await show(p);assert.deepEqual(await labels(p),['Quên 1 phút','Khó 6 phút','Nhớ 10 phút','Dễ 4 ngày']);
});
t('BUG: last card of the day marked Quên must wait 1 minute, not come straight back',async p=>{
  const w=await cur(p);await step(p,1,0);
  const now=await cur(p);
  assert.notEqual(now,w,'the same card came back immediately instead of after 1 minute');
  await p.clock.fastForward(30e3);assert.equal(await cur(p),null,'still waiting at 30 s');
  await p.clock.fastForward(31e3);assert.equal(await cur(p),w,'back after 1 minute');
  assert.equal(await p.evaluate(()=>window.__T.shown),false);
},{state:base({newPerDay:1})});
t('BUG: Khó on the last card waits 6 minutes',async p=>{
  const w=await cur(p);await step(p,2,0);assert.notEqual(await cur(p),w);
  await p.clock.fastForward(5*MIN+50e3);assert.equal(await cur(p),null);
  await p.clock.fastForward(20e3);assert.equal(await cur(p),w);
},{state:base({newPerDay:1})});
t('wait screen shows a countdown and "Ôn luôn bây giờ" shows the card early',async p=>{
  const w=await cur(p);await step(p,3,0);
  assert.match(await stage(p),/Chờ chút nhé/);assert.match(await stage(p),/10:00|9:5\d/);
  await p.clock.fastForward(61e3);assert.match(await p.textContent('#wcd'),/^8:5\d|^9:0\d$/);
  await p.click('#bAhead');assert.equal(await cur(p),w);
},{state:base({newPerDay:1})});
t('a failed card returns after 1 minute while new cards are still coming',async p=>{
  const first=await cur(p);await step(p,1,20e3);
  const seen=[];for(let k=0;k<4;k++){seen.push(await cur(p));await step(p,4,20e3)}
  assert.ok(!seen.slice(0,3).includes(first),'came back too early: '+seen.join(','));
  assert.ok(seen.includes(first),'did not come back after 1 minute: '+seen.join(','));
});
t('full learning path: Quên → Nhớ → Nhớ graduates to tomorrow',async p=>{
  const w=await cur(p);await step(p,1,61e3);assert.equal(await cur(p),w);
  await step(p,3,0);let s=await st(p);assert.equal(s.cards[w].s,1);
  await p.clock.fastForward(10*MIN+1e3);assert.equal(await cur(p),w);
  await step(p,3,0);s=await st(p);assert.equal(s.cards[w].s,-1);assert.equal(s.cards[w].i,1);
  assert.match(await stage(p),/Xong phần hôm nay/);
},{state:base({newPerDay:1})});
t('Khó on learning step 2 keeps it at 10 minutes',async p=>{
  const w=await cur(p);await step(p,3,10*MIN+1e3);assert.equal(await cur(p),w);
  await show(p);assert.deepEqual((await labels(p)).slice(0,3),['Quên 1 phút','Khó 10 phút','Nhớ 1 ngày']);
},{state:base({newPerDay:1})});
t('wait screen comes back to the card after switching tabs and returning',async p=>{
  const w=await cur(p);await step(p,1,0);
  await p.evaluate(()=>location.hash='#words');await p.clock.runFor(100);
  await p.clock.fastForward(70e3);
  await p.evaluate(()=>location.hash='#study');await p.clock.runFor(100);
  assert.equal(await cur(p),w);
},{state:base({newPerDay:1})});
t('reopening the app after the wait shows the card (visibility change)',async p=>{
  const w=await cur(p);await step(p,1,0);
  await p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'))});
  await p.evaluate(()=>{window.__T.S.cards[Object.keys(window.__T.S.cards)[0]].d=Date.now()-1});
  await p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{value:'visible',configurable:true});document.dispatchEvent(new Event('visibilitychange'))});
  await p.clock.runFor(10);assert.equal(await cur(p),w);
},{state:base({newPerDay:1})});
t('learning card due time survives closing and reopening the app',async p=>{
  const w=await cur(p);await step(p,1,0);
  await p.reload();await p.waitForFunction(()=>window.__T&&window.__T.W.length>3000);await p.clock.runFor(50);
  assert.equal(await cur(p),null);await p.clock.fastForward(61e3);assert.equal(await cur(p),w);
},{state:base({newPerDay:1})});

// ---------- daily queue ----------
t('new cards stop at the daily limit, "Học thêm 5 từ mới" adds five',async p=>{
  for(let k=0;k<3;k++)await step(p,4,1000);
  assert.match(await stage(p),/Xong phần hôm nay/);
  await p.click('#bMoreNew');assert.ok(await cur(p));
  assert.equal(await p.evaluate(()=>window.__T.newCap()),8);
},{state:base({newPerDay:3})});
t('new day starts at 4 a.m.: done screen refreshes itself with new cards',async p=>{
  await step(p,4,1000);assert.match(await stage(p),/Xong phần hôm nay/);
  const t1=new Date('2026-12-17T03:58:00').getTime();await p.clock.fastForward(t1-(await p.evaluate(()=>Date.now())));
  assert.equal(await cur(p),null,'not before 4 a.m.');
  await p.clock.fastForward(3*MIN);await p.clock.runFor(61e3);
  assert.ok(await cur(p),'new cards after 4 a.m.');
},{state:base({newPerDay:1})});
t('reviews due today are shown, mixed with one new card after every three',async p=>{
  const order=[];for(let k=0;k<8;k++){const w=await cur(p);const s=await st(p);order.push(s.cards[w]?'R':'N');await step(p,4,1000)}
  assert.equal(order.join(''),'RRRNRRRN');
},{state:{...base({newPerDay:5}),cards:Object.fromEntries(['time','year','people','way','day','man','thing','woman'].map(w=>[w,rev(3)]))}});
t('review limit per day is respected',async p=>{
  for(let k=0;k<10;k++)await step(p,3,500);
  assert.match(await stage(p),/Xong phần hôm nay/);
  const s=await st(p);assert.equal(s.log[Object.keys(s.log)[0]].rv,10);
},{state:{...base({newPerDay:0,maxRev:10}),cards:Object.fromEntries(['time','year','people','way','day','man','thing','woman','child','world','life','hand'].map(w=>[w,rev(3)]))}});
t('overdue review is scheduled from today, longer when you still remember it',async p=>{
  const r=await p.evaluate(([now,c])=>window.__T.sched(c,3,now),[T0,rev(4,2.5,T0-6*DAY)]);
  assert.ok(r.i>=17,'interval '+r.i);
});
t('chips count new, learning and due cards',async p=>{
  const txt=await p.textContent('#chips');assert.match(txt,/10\s*từ mới/);assert.match(txt,/2\s*cần ôn/);assert.match(txt,/1\s*đang học/);
},{state:{...base(),cards:{time:rev(3),year:rev(3),people:{e:2.5,i:0,s:0,r:1,l:0,d:T0+60e3,t:T0}}}});
t('"Từ này tôi biết rồi" schedules the word in 21 days and does not use a new-card slot',async p=>{
  const w=await cur(p);await p.click('#bKnow');await p.clock.runFor(10);const s=await st(p);
  assert.equal(s.cards[w].i,21);assert.equal(s.cards[w].s,-1);assert.equal(Object.keys(s.newd).length,0);
  assert.ok(await cur(p)&&await cur(p)!==w);
});

// ---------- typing mode ----------
t('typing mode: correct answer with Enter key',async p=>{
  const w=await cur(p);assert.equal(await p.evaluate(()=>window.__T.curType),true);
  await p.fill('#tin',w.toUpperCase());await p.press('#tin','Enter');
  assert.match(await p.textContent('#tres'),/Đúng rồi/);
  assert.equal(await p.evaluate(()=>document.activeElement.className),'g3');
},{state:base({mode:'type'})});
t('typing mode: wrong answer, hint and Kiểm tra button',async p=>{
  const w=await cur(p);await p.click('#bHint');await p.click('#bHint');
  assert.equal((await p.getAttribute('#tin','placeholder')).replace(/[ _]/g,''),w.slice(0,2));
  await p.fill('#tin','zzz');await p.click('#bShow');
  assert.match(await p.textContent('#tres'),/Chưa đúng/);assert.equal(await p.evaluate(()=>document.activeElement.className),'g1');
  assert.equal(await p.locator('.card.flip').count(),1);
},{state:base({mode:'type'})});
t('typing mode: Enter reported only as keyCode 13 (phone keyboards)',async p=>{
  const w=await cur(p);await p.fill('#tin',w);
  await p.evaluate(()=>document.querySelector('#tin').dispatchEvent(new KeyboardEvent('keydown',{keyCode:13,bubbles:true})));
  assert.match(await p.textContent('#tres'),/Đúng rồi/);
},{state:base({mode:'type'})});
t('mix mode only types words already reviewed',async p=>{
  const r=await p.evaluate(()=>[window.__T.curType,window.__T.cur,window.__T.S.set.mode,!!window.__T.S.cards[window.__T.cur]]);
  assert.deepEqual(r.slice(2),["mix",false]);assert.ok(!r[0],JSON.stringify(r));
},{state:base({mode:'mix'})});

// ---------- other screens ----------
t('stats: chart keeps 7 columns and no NaN when a word is due in 3 weeks',async p=>{
  const w=await cur(p);await p.click('#bKnow');await p.evaluate(()=>location.hash='#stats');await p.clock.runFor(50);
  assert.equal(await p.$$eval('#fc > div',d=>d.length),7);
  assert.ok(!(await p.innerHTML('#fc')).includes('NaN'),'NaN in chart');
  assert.match(await p.textContent('#big3'),/1\s*từ đã học/);assert.match(await p.textContent('#big3'),/1\s*từ đã thuộc chắc/);
});
t('stats: level bars and 30-day history',async p=>{
  await p.evaluate(()=>location.hash='#stats');await p.clock.runFor(50);
  assert.deepEqual(await p.$$eval('#lvbars .b span:last-child',s=>s.map(x=>x.textContent)),['0 / 766','0 / 803','0 / 1080','0 / 430']);
  assert.equal(await p.$$eval('#hist > div',d=>d.length),30);
});
t('streak counts consecutive days, today optional',async p=>{
  assert.equal(await p.evaluate(()=>window.__T.streak()),2);
},{state:{...base(),log:{'2026-12-14':{n:3,rv:0},'2026-12-15':{n:5,rv:1},'2026-12-12':{n:1,rv:0}}}});
t('word list: search English and Vietnamese, filters, Xem thêm',async p=>{
  await p.evaluate(()=>location.hash='#words');await p.clock.runFor(50);
  assert.equal(await p.textContent('#wcount'),'3079 từ');assert.equal(await p.$$eval('#wlist .it',x=>x.length),60);
  await p.click('#more');assert.equal(await p.$$eval('#wlist .it',x=>x.length),180);
  await p.selectOption('#flv','A1');assert.equal(await p.textContent('#wcount'),'766 từ');
  await p.selectOption('#flv','');await p.selectOption('#fst','1');assert.equal(await p.textContent('#wcount'),'1 từ');
  await p.selectOption('#fst','');await p.fill('#q','laptop');await p.clock.runFor(200);assert.ok(+(await p.textContent('#wcount')).split(' ')[0]>=1);
  await p.fill('#q','con mèo');await p.clock.runFor(200);assert.match(await p.textContent('#wlist'),/cat/);
},{state:{...base(),cards:{time:rev(3)}}});
t('settings: values persist after reopening and are clamped',async p=>{
  await p.evaluate(()=>location.hash='#settings');await p.clock.runFor(50);
  await p.fill('#sNew','500');await p.dispatchEvent('#sNew','change');await p.fill('#sRev','3');await p.dispatchEvent('#sRev','change');
  await p.selectOption('#sMode','mix');await p.uncheck('#sAuto');await p.selectOption('#sRate','0.7');
  await p.reload();await p.waitForFunction(()=>window.__T&&window.__T.W.length>3000);
  const s=await st(p);assert.deepEqual([s.set.newPerDay,s.set.maxRev,s.set.mode,s.set.auto,s.set.rate],[100,10,'mix',false,0.7]);
});
t('backup: copy, restore a valid backup, reject a broken one',async p=>{
  await p.evaluate(()=>location.hash='#settings');await p.clock.runFor(50);
  await p.click('#bCopy');await p.clock.runFor(50);await p.waitForTimeout(300);assert.match(await p.textContent('#bMsg'),/Đã sao chép|bản sao lưu đã nằm/);
  await p.fill('#bTxt',JSON.stringify({cards:{time:rev(3),year:rev(5)},log:{},newd:{}}));await p.click('#bImp');
  assert.equal(await p.textContent('#bMsg'),'Đã khôi phục 2 thẻ.');assert.ok((await st(p)).cards.year);
  await p.fill('#bTxt','{not json');await p.click('#bImp');assert.equal(await p.textContent('#bMsg'),'Bản sao lưu không đọc được.');
  await p.fill('#bTxt','{"x":1}');await p.click('#bImp');assert.equal(await p.textContent('#bMsg'),'Bản sao lưu không đọc được.');
});
t('reset needs two taps and clears progress',async p=>{
  await p.evaluate(()=>location.hash='#settings');await p.clock.runFor(50);
  await p.click('#bReset');assert.equal(await p.textContent('#bReset'),'Bấm lần nữa để xoá hẳn');assert.ok(Object.keys((await st(p)).cards).length);
  await p.click('#bReset');assert.equal(Object.keys((await st(p)).cards).length,0);
  await p.click('#bReset');await p.clock.fastForward(5000);assert.equal(await p.textContent('#bReset'),'Xoá toàn bộ tiến độ');
},{state:{...base(),cards:{time:rev(3)}}});
t('keyboard: Space shows the answer, 3 grades',async p=>{
  const w=await cur(p);await p.keyboard.press(' ');assert.equal(await p.locator('.card.flip').count(),1);
  await p.keyboard.press('3');const s=await st(p);assert.equal(s.cards[w].s,1);
});
t('progress is saved after every answer',async p=>{
  const w=await cur(p);await step(p,3,0);
  const ls=await p.evaluate(()=>JSON.parse(localStorage.getItem('vocab3000:v1')));assert.equal(ls.cards[w].s,1);
});
t('every word has 7 fields and unique spelling',async p=>{
  const r=await p.evaluate(()=>{const W=window.__T.W;const bad=W.filter(e=>e.length!==7||e.some(x=>typeof x!=='string'||!x.trim()));return [W.length,bad.length,new Set(W.map(e=>e[0])).size]});
  assert.deepEqual(r,[3079,0,3079]);
});
t('Android: speaker buttons call the phone voice with US English',async p=>{
  await p.click('#bSay');await show(p);await p.click('#bEx');
  const sp=p.calls.filter(c=>c[0]==='speak');assert.equal(sp.length,2);assert.equal(sp[0][3],'en-us-x-iol-local');assert.equal(sp[0][2],0.9);
},{android:true,state:base()});
t('Android: auto-read reads the word when a card appears',async p=>{
  const w=await cur(p);assert.ok(p.calls.some(c=>c[0]==='speak'&&c[1]===w),JSON.stringify(p.calls));
},{android:true,state:base({auto:true})});

t('wait timer does not jump to the card while another tab is open',async p=>{
  const w=await cur(p);await step(p,1,0);
  await p.evaluate(()=>location.hash='#settings');await p.clock.runFor(100);
  await p.clock.fastForward(70e3);await p.clock.runFor(1000);
  assert.equal(await cur(p),null,'card was opened in the background');
  await p.evaluate(()=>location.hash='#study');await p.clock.runFor(100);assert.equal(await cur(p),w);
},{state:base({newPerDay:1})});
t('word list: a word due today says "cần ôn hôm nay", a later one says when',async p=>{
  await p.evaluate(()=>location.hash='#words');await p.clock.runFor(50);
  await p.selectOption('#fst','1');const txt=await p.textContent('#wlist');
  assert.match(txt,/cần ôn hôm nay/);assert.match(txt,/ôn sau 5 ngày/);
},{state:{...base(),cards:{time:rev(3),year:rev(9,2.5,new Date('2026-12-21T04:00:00').getTime())}}});
t('sync (Claude page): takes newer progress from the account and uploads local changes',async p=>{
  await p.clock.runFor(100);
  const s1=await st(p);assert.equal(s1.cards.year.i,6,'remote card merged');assert.equal(s1.set.newPerDay,7,'newer remote settings');
  assert.equal(s1.cards.time.i,3,'local card kept');
  assert.equal(await p.textContent('#sync'),'Đã đồng bộ');
  let w=await p.evaluate(()=>window.__writes);assert.ok(w.some(x=>x!=='meta'),'pushed local card '+w);
  const k=w.length;await step(p,3,0);await p.clock.runFor(3000);
  w=await p.evaluate(()=>window.__writes);assert.ok(w.length>k,'answer uploaded');
},{state:{...base(),cards:{time:rev(3)}},claudeMock:{b7:{cards:{year:{e:2.5,i:6,s:-1,r:3,l:0,t:new Date('2026-12-16T08:00:00').getTime(),d:new Date('2026-12-21T04:00:00').getTime()}}},meta:{log:{'2026-12-15':{n:4,rv:2}},newd:{},set:{newPerDay:7,_t:new Date('2026-12-16T08:00:00').getTime()}}}});
t('sync: newer settings on this device are uploaded',async p=>{
  await p.clock.runFor(100);const w=await p.evaluate(()=>window.__writes);assert.ok(w.includes('meta'),'meta not uploaded: '+w);
  assert.equal(await p.evaluate(()=>window.__store.meta.set.newPerDay),15);
},{state:{...base({newPerDay:15,_t:new Date('2026-12-16T08:30:00').getTime()})},claudeMock:{meta:{log:{},newd:{},set:{newPerDay:7,_t:new Date('2026-12-10T08:00:00').getTime()}}}});
t('sync: without a Claude sign-in it keeps working on this device',async p=>{
  await p.clock.runFor(11000);assert.match(await p.textContent('#sync'),/Lưu trên máy này|Chưa đồng bộ/);assert.ok(await cur(p));
},{claudeMock:null,state:base(),pre:'broken'});

module.exports={tests,ROOT,ONLY,T0};
(async()=>{
  await H.launch();let pass=0,fail=0;const fails=[];
  for(const [name,fn] of tests){
    if(ONLY&&!name.includes(ONLY))continue;
    let p;
    if(fn.opts.android&&!require('fs').existsSync(ROOT+'/android-bridge.js')){console.log('  skip',name,'(web build)');continue}
    try{
      p=await H.open(ROOT,{...(fn.opts||{})});
    }catch(e){console.log('SETUP FAIL',name,e.message);fail++;continue}
    try{await fn(p);if(p.errors.length)throw new Error('page error: '+p.errors.join('; '));pass++;console.log('  ok  ',name)}
    catch(e){fail++;fails.push(name);console.log('  FAIL',name,'\n        ',e.message.split('\n')[0])}
    await p.context().close();
  }
  console.log(`\n${pass} passed, ${fail} failed`);await H.browser.close();process.exit(fail?1:0);
})();
