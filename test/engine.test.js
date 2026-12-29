// 役判定、チップの保存、モンテカルロの勝率、AIの行動傾向を確認する
const fs=require('fs'),path=require('path'),assert=require('assert');
const src=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8').match(/<script id="engine">([\s\S]*?)<\/script>/)[1];
const m={exports:{}};new Function('module',src)(m);const E=m.exports;
let seed=12345;const rng=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const C=s=>s.split(' ').map(x=>E.RANKS.indexOf(x[0])*4+'shdc'.indexOf(x[1]));

// 5枚の全2,598,960通りで役の件数が既知の値と一致する
{const n={};const h=[];for(let a=0;a<52;a++)for(let b=0;b<a;b++)for(let c=0;c<b;c++)for(let d=0;d<c;d++)for(let e=0;e<d;e++){h[0]=a;h[1]=b;h[2]=c;h[3]=d;h[4]=e;const k=E.evaluate(h)>>21;n[k]=(n[k]||0)+1}
assert.deepEqual(Object.values(n),[1302540,1098240,123552,54912,10200,5108,3744,624,40])}
// 7枚の比較
const ev=s=>E.evaluate(C(s));
assert(ev('As Ks Qd Jh Tc 2d 3d')>ev('Ks Qs Jd Th 9c Ah 2d')-1);
assert(ev('Ah 2h 3h 4h 5h Kd Kc')>ev('Kh Ks Kd Kc 2h 3h 4d'));
assert.equal(ev('As Ad Ks Kd Qs Qd 2c'),ev('Ah Ac Kh Kc Qh 3d 4c'));
assert.equal(ev('5s 5d 5h 9s 9d 9h 2c'),ev('9s 9d 9h 5s 5d 2h 3c'));

// AAの1対1の勝率は約85%、対9人ランダムは約31%
for(const [n,want]of[[2,.852],[10,.31]]){const G=E.create(Array(n).fill('x'));E.newHand(G,rng);const i=G.turn;G.p[i].cards=C('As Ah');const r=E.analyze(G,i,{sims:20000,bluff:0,rng});
assert(Math.abs(r.eq-want)<.015,`AA vs ${n-1}: ${r.eq}`);assert.equal(r.best.a,'raise')}
// 72o は先頭の席なら降りる
{const G=E.create(Array(10).fill('x'));E.newHand(G,rng);G.p[G.turn].cards=C('7s 2h');assert.equal(E.analyze(G,G.turn,{sims:5000,rng}).best.a,'fold')}
// AIは相手の実際の手札を見ない: 相手の札を入れ替えても結果が同じ
{const G=E.create(Array(10).fill('x'));E.newHand(G,rng);const i=G.turn,s=seed,a=E.analyze(G,i,{rng});G.p.forEach((p,j)=>{if(j!==i)p.cards=[0,1]});G.deck=[];seed=s;assert.deepEqual(E.analyze(G,i,{rng}),a)}

// 全員AIで対戦し、チップの合計が変わらないことを毎手確認
const run=(hands,bluff,n=10,flopN=0,caution=0,weight=0)=>{const G=E.create(Array(n).fill('x'));G.flopN=flopN;G.weight=weight;let seen=0;const c={vpip:0,pfr:0,flop:0,show:0,tricks:0,dec:0,ms:0,max:0,allin:0,pot:0};
for(let h=0;h<hands;h++){if(G.p[0].stack>30000)G.p[0].stack=10000;E.newHand(G,rng);const total=G.p.reduce((s,p)=>s+p.stack+p.inv,0),v=new Set,r=new Set;let k=0;
  while(G.phase==='play'){assert(++k<400);if(G.turn<0){E.deal(G);if(G.street===1){c.flop++;seen+=G.p.filter(p=>!p.folded).length}continue}
    const i=G.turn,t=performance.now(),d=E.decide(G,i,{sims:300,bluff,caution,rng}),e=performance.now()-t;c.ms+=e;c.max=Math.max(c.max,e);c.dec++;if(d.trick)c.tricks++;
    if(!G.street){if(d.a==='raise')r.add(i);if(d.a==='raise'||(d.a==='call'&&d.r.call))v.add(i)}
    E.act(G,d.a,d.to,d.trick);if(G.phase==='play')assert.equal(G.p.reduce((s,p)=>s+p.stack+p.inv,0),total)}
  assert.equal(G.p.reduce((s,p)=>s+p.stack,0),total);assert(G.p.every(p=>p.stack>=0&&Number.isInteger(p.stack)));
  c.vpip+=v.size;c.pfr+=r.size;c.pot+=G.total;if(G.p.some(p=>p.shown))c.show++;if(G.p.some(p=>!p.folded&&!p.stack||p.inv>=p.start))c.allin++}
const f=x=>(x*100).toFixed(1)+'%';console.log(`${n}人 目安${flopN||'なし'} 控えめ${caution} 重み${weight} ブラフ${f(bluff)}: フロップの人数 ${(seen/c.flop).toFixed(1)} 参加率 ${f(c.vpip/hands/n)} プリフロップレイズ率 ${f(c.pfr/hands/n)} フロップ到達 ${f(c.flop/hands)} ショーダウン ${f(c.show/hands)} オールイン ${f(c.allin/hands)} 平均ポット ${(c.pot/hands/100).toFixed(1)}BB 逆の動き ${f(c.tricks/c.dec)} 1手 ${(c.ms/c.dec).toFixed(1)}ms(最大${c.max.toFixed(0)}ms)`);return{seen:seen/c.flop,vpip:c.vpip/hands/n,allin:c.allin/hands}};
for(const b of [0,.1]){const r=run(500,b);assert(r.vpip>.1&&r.vpip<.35,'参加率');assert(r.allin<.25,'オールインが多すぎる')}run(200,.4);
// 人数を変えても動き、目安を上げるとフロップに進む人数が増える
{let last=1;for(const n of [2,3,4,6,8,10]){const v=run(500,.1,n,0,2).vpip;assert(v<last,'人数が少ないほど参加率が高い');last=v}}
for(const [n,t]of[[10,3],[10,4],[10,5],[10,6],[6,3],[6,4],[6,6]]){const r=run(300,.1,n,t);assert(Math.abs(r.seen-t)<.7,`目安${t}人に対して${r.seen}`)}
// 控えめにするとオールインが減る
{const a=run(1000,.1,10,4,0),b=run(1000,.1,10,4,2);assert(b.allin<a.allin*.6,`${a.allin} → ${b.allin}`)}
// 手札が分かっているときの勝率: AA対KKは約82%、フロップでKのセットに逆転されると約8%
{const a=C('As Ah'),k=C('Ks Kh');const p=E.realEquities([a,k],[],[],rng)[0];assert(Math.abs(p-.82)<.015,p);
const q=E.realEquities([a,k],C('Kd 7c 2s'))[0];assert(q>.07&&q<.1,q);assert(Math.abs(q+E.realEquities([k,a],C('Kd 7c 2s'))[0]-1)<1e-9);assert.equal(E.realEquities([a,k],C('Kd 7c 2s 3h 9d'))[0],0)}
{const h=C('As Ah Ks Kh Qd Jd 7c 2s 9h 9s'),v=E.realEquities([0,1,2,3,4].map(k=>h.slice(2*k,2*k+2)),C('Kd Td 3c'));assert(Math.abs(v.reduce((x,y)=>x+y)-1)<1e-9);assert.equal(v[1],Math.max(...v))}
// 人数を考慮した勝率: 平均なら人数によらず50%、1対1ではそのまま
for(const n of [2,3,6,10])assert(Math.abs(E.adjust(1/n,n)-.5)<1e-9);assert.equal(E.adjust(.7,2).toFixed(6),'0.700000');assert.equal(E.adjust(0,5),0);assert.equal(E.adjust(1,5),1);
// 参加の基準は人数が少ないほど広い。同じ手(K8o)でも10人なら降り、3人なら参加する
for(let n=3;n<=10;n++)assert(E.line(n)<E.line(n-1));
for(const [n,want]of[[10,false],[6,false],[3,true],[2,true]]){const G=E.create(Array(n).fill('x'));E.newHand(G,rng);G.p[G.turn].cards=C('Ks 8d');const a=E.analyze(G,G.turn,{rng});assert.equal(a.join,want,`${n}人`);assert.equal(a.best.a!=='fold',want)}
// ポジション: 名前、有利さ、参加の基準、期待値
assert.deepEqual([...Array(10).keys()].map(i=>E.posName(0,10,i)),['BTN','SB','BB','UTG','UTG+1','UTG+2','UTG+3','LJ','HJ','CO']);
assert.deepEqual([...Array(6).keys()].map(i=>E.posName(0,6,i)),['BTN','SB','BB','UTG','HJ','CO']);assert.equal(E.posName(1,2,1),'BTN');
assert.equal(E.place(3,10,3,[3,4,5]),1);assert.equal(E.place(3,10,4,[3,4,5]),0);assert.equal(E.place(0,2,0,[0,1]),1);
assert(E.adjust(.5,2,1)>.53&&E.adjust(.5,2,0)<.47&&E.adjust(1,3,0)===1);
{const G=E.create(['a','b']);G.btn=1;E.newHand(G,rng);E.act(G,'call');E.act(G,'call');E.deal(G);G.board=C('Qs 7d 2c');G.p[0].cards=C('Qh 9h');G.p[1].cards=C('3h 4h');
E.act(G,'raise',200);G.turn=0;const s=seed,x=E.analyze(G,0,{sims:4000,rng});seed=s;G.btn=1;const y=E.analyze(G,0,{sims:4000,rng});assert(x.seat===1&&y.seat===0&&x.opts.find(o=>o.a==='call').ev>y.opts.find(o=>o.a==='call').ev)}
{const G=E.create(Array(9).fill('x')),v={};for(let h=0;h<3000;h++){E.newHand(G,rng);const inn=new Set;while(G.phase==='play'&&!G.street&&G.turn>=0){const i=G.turn,d=E.decide(G,i,{sims:200,bluff:0,caution:2,rng});if(d.a==='raise'||(d.a==='call'&&d.r.call))inn.add(i);E.act(G,d.a,d.to)}
G.p.forEach((_,i)=>{const k=E.posName(G.btn,9,i);(v[k]??=[0,0])[0]+=inn.has(i);v[k][1]++})}
const q=k=>v[k][0]/v[k][1];console.log('9人卓の参加率',Object.keys(v).map(k=>k+' '+(q(k)*100).toFixed(0)+'%').join('、'));assert(q('UTG')<q('HJ')&&q('HJ')<q('CO')&&q('CO')<q('BTN'))}
// 一歩手前の手の判定と、場面を選ぶブラフ(相手が多いフロップではほとんどしない)
assert.equal(E.draw(C('Ah 5h'),C('Kh 9h 2c')),2);assert.equal(E.draw(C('9s 8d'),C('7h 6c 2s')),2);assert.equal(E.draw(C('9s 8d'),C('7h 5c 2s')),1);assert.equal(E.draw(C('As 8d'),C('Kh 5c 2s')),0);assert.equal(E.draw(C('9s 8d'),C('7h 6c 2s 3d Kd')),0);
{const c={1:[0,0],4:[0,0]};const G=E.create(Array(10).fill('x'));G.flopN=6;for(let h=0;h<1500;h++){if(h%2)G.p.length=2;else while(G.p.length<10)G.p.push({name:'x',stack:10000,buy:10000});if(G.btn>=G.p.length)G.btn=0;E.newHand(G,rng);while(G.phase==='play'){if(G.turn<0){E.deal(G);continue}const d=E.decide(G,G.turn,{sims:120,bluff:.2,caution:2,rng});
if(G.street&&d.r.best.a!=='raise'){const k=d.r.opps===1?1:d.r.opps>3?4:0;if(k){c[k][1]++;c[k][0]+=d.trick==='bluff'}}E.act(G,d.a,d.to,d.trick)}}const a=c[1][0]/c[1][1],b=c[4][0]/c[4][1];assert(a>.05&&b<.02,`${a} ${b}`)}
// ブラインド: 範囲の判定、額をそろえる単位、チップの保存、強制ベットの額
assert(E.blindsOk(50,100)&&E.blindsOk(100,100)&&E.blindsOk(1,2)&&!E.blindsOk(200,100)&&!E.blindsOk(0,100)&&!E.blindsOk(500,1001)&&!E.blindsOk(1.5,3));
assert.deepEqual([2,3,30,100,200,1000].map(E.unit),[1,1,10,50,100,500]);
for(const [sb,bb]of[[1,2],[33,77],[100,100],[100,200],[500,1000]])for(const n of [2,6,10]){const G=E.create(Array(n).fill('x'));for(let h=0;h<60;h++){G.sb=sb;G.bb=bb;E.newHand(G,rng);assert.equal(E.pot(G),sb+bb);assert.equal(G.cur,bb);const T=G.p.reduce((s,p)=>s+p.stack+p.inv,0);let k=0;while(G.phase==='play'){assert(++k<900);if(G.turn<0){E.deal(G);assert(G.phase==='end'||G.minRaise===bb);continue}const d=E.decide(G,G.turn,{sims:60,caution:2,rng});E.act(G,d.a,d.to,d.trick)}assert.equal(G.p.reduce((s,p)=>s+p.stack,0),T)}}
// 深さが同じなら、ブラインドの額が違っても同じ判断になる
{const f=(sb,bb,stack)=>{seed=77;const G=E.create(Array(6).fill('x'));G.p.forEach(p=>p.stack=stack);G.btn=0;G.sb=sb;G.bb=bb;E.newHand(G,rng);const a=E.analyze(G,G.turn,{rng});return a.opts.map(o=>[o.a,(o.to||0)/bb,+(o.ev/bb).toFixed(6)])};assert.deepEqual(f(50,100,10000),f(100,200,20000))}
// 残りチップの重み: 満額なら変わらず、減るほど参加の基準が広がり、五分五分の大勝負を高く評価する
{const mk=(w,stack)=>{seed=99;const G=E.create(Array(6).fill('x'));G.weight=w;G.btn=0;E.newHand(G,rng);const i=G.turn;G.p[i].stack=stack;G.p[i].cards=C('Ah Td');const a=E.analyze(G,i,{sims:3000,rng,extra:stack});return{u:E.urge(G,G.p[i]),std:E.standard(G,i),a}};
const full=mk(1,10000),half=mk(1,5000),low=mk(1,1500),off=mk(0,1500),hard=mk(2,1500);assert.equal(full.u,0);assert(full.a.opts.every(o=>o.v===o.ev));assert(off.a.opts.every(o=>o.v===o.ev));
assert(0<half.u&&half.u<low.u&&low.u<hard.u&&off.u===0);assert(full.std<half.std&&half.std<low.std&&low.std<hard.std);
const shove=x=>x.a.opts.find(o=>o.a==='raise'&&o.to===1500);assert(shove(low)&&shove(low).v>shove(low).ev&&shove(hard).v>shove(low).v)}
// 癖の学習: 倍率は記録がないと1、癖に応じて動く。読みとブラフの判断に反映される。学習なしなら影響しない
{const H=E.newHabit(),z=E.habitOf(H);assert.deepEqual([z.join,z.open,z.fold,z.bet],[1,1,1,1]);
assert(Math.abs(E.strength(C('As Ah'),C('Ad Kc Kd 2h 3s'))-0)<.01&&E.strength(C('2s 7h'),C('Ad Kc Qd 9h 4s'))>.8);
const mk=h=>{seed=5;const G=E.create(['me','a']);G.btn=0;E.newHand(G,rng);E.act(G,'call');E.act(G,'call');E.deal(G);G.board=C('Ks 8d 3c');G.p[1].cards=C('Jh Td');G.habit=h;return G};
const base={join:1,open:1,fold:1,bet:1,bluff:.1},ev=(h,a)=>{const G=mk(h);seed=6;return E.analyze(G,1,{sims:6000,rng}).opts.filter(o=>o.a===a).pop().ev};
assert(ev({...base,fold:2},'raise')>ev(base,'raise')&&ev(base,'raise')>ev({...base,fold:.3},'raise'));assert.equal(ev(null,'raise'),ev(base,'raise'));
const call=h=>{const G=mk(h);G.turn=0;G.p[0].acted=false;E.act(G,'raise',200);G.turn=1;seed=7;return E.analyze(G,1,{sims:6000,rng}).eq};assert(call({...base,bet:2.2,bluff:.4})>call(base)&&call(base)>call({...base,bet:.5,bluff:.02}))}
// リバイの回数: BB未満で買い足し、BBちょうどなら買い足さない。勝ちすぎたAIを戻す分は数えない
{const G=E.create(['me','a','b','c']);G.p[0].stack=99;G.p[1].stack=4999;G.p[2].stack=30001;E.newHand(G,rng);assert.deepEqual(G.p.map(p=>p.re),[1,1,0,0]);assert.equal(G.p[0].buy,10000+9901);G.phase='end';G.p.forEach(p=>{p.stack=p===G.p[0]?100:10000});E.newHand(G,rng);assert.equal(G.p[0].re,1)}
// 人数変更でチップが引き継がれる
{const G=E.create(['a','b','c']);G.p[1].stack=5;G.btn=2;E.resize(G,['a','b']);assert.equal(G.p[1].stack,5);E.newHand(G,rng);E.resize(G,['a','b','c','d']);assert.equal(G.p.length,4)}

// 無作為な行動でも壊れない
{const G=E.create(Array(10).fill('x'));for(let h=0;h<5000;h++){E.newHand(G,rng);const T=G.p.reduce((s,p)=>s+p.stack+p.inv,0);let k=0;while(G.phase==='play'){assert(++k<900);if(G.turn<0){E.deal(G);continue}const L=E.legal(G),x=rng();if(x<.25&&L.canRaise)E.act(G,'raise',rng()<.3?L.max:L.min+Math.floor(rng()**3*(L.max-L.min)));else E.act(G,x<.45&&L.call?'fold':'call')}assert.equal(G.p.reduce((s,p)=>s+p.stack,0),T)}}
// 画面とオフライン用の番号がそろっている
{const v=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');assert.equal(v('index.html').match(/VERSION='(\d+)'/)[1],v('sw.js').match(/trainer-(\d+)'/)[1])}
console.log('すべて合格');
