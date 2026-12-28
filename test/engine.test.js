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
const run=(hands,bluff)=>{const G=E.create(Array(10).fill('x'));const c={vpip:0,pfr:0,flop:0,show:0,tricks:0,dec:0,ms:0,max:0,allin:0,pot:0};
for(let h=0;h<hands;h++){if(G.p[0].stack>30000)G.p[0].stack=10000;E.newHand(G,rng);const total=G.p.reduce((s,p)=>s+p.stack+p.inv,0),v=new Set,r=new Set;let k=0;
  while(G.phase==='play'){assert(++k<400);if(G.turn<0){E.deal(G);if(G.street===1)c.flop++;continue}
    const i=G.turn,t=performance.now(),d=E.decide(G,i,{sims:300,bluff,rng}),e=performance.now()-t;c.ms+=e;c.max=Math.max(c.max,e);c.dec++;if(d.trick)c.tricks++;
    if(!G.street){if(d.a==='raise')r.add(i);if(d.a==='raise'||(d.a==='call'&&d.r.call))v.add(i)}
    E.act(G,d.a,d.to,d.trick);if(G.phase==='play')assert.equal(G.p.reduce((s,p)=>s+p.stack+p.inv,0),total)}
  assert.equal(G.p.reduce((s,p)=>s+p.stack,0),total);assert(G.p.every(p=>p.stack>=0&&Number.isInteger(p.stack)));
  c.vpip+=v.size;c.pfr+=r.size;c.pot+=G.total;if(G.p.some(p=>p.shown))c.show++;if(G.p.some(p=>!p.folded&&!p.stack||p.inv>=p.start))c.allin++}
const f=x=>(x*100).toFixed(1)+'%';console.log(`ブラフ${f(bluff)}: 参加率 ${f(c.vpip/hands/10)} プリフロップレイズ率 ${f(c.pfr/hands/10)} フロップ到達 ${f(c.flop/hands)} ショーダウン ${f(c.show/hands)} オールイン ${f(c.allin/hands)} 平均ポット ${(c.pot/hands/100).toFixed(1)}BB 逆の動き ${f(c.tricks/c.dec)} 1手 ${(c.ms/c.dec).toFixed(1)}ms(最大${c.max.toFixed(0)}ms)`);return{vpip:c.vpip/hands/10,allin:c.allin/hands}};
for(const b of [0,.1]){const r=run(500,b);assert(r.vpip>.1&&r.vpip<.35,'参加率');assert(r.allin<.25,'オールインが多すぎる')}run(200,.4);
// 無作為な行動でも壊れない
{const G=E.create(Array(10).fill('x'));for(let h=0;h<5000;h++){E.newHand(G,rng);const T=G.p.reduce((s,p)=>s+p.stack+p.inv,0);let k=0;while(G.phase==='play'){assert(++k<900);if(G.turn<0){E.deal(G);continue}const L=E.legal(G),x=rng();if(x<.25&&L.canRaise)E.act(G,'raise',rng()<.3?L.max:L.min+Math.floor(rng()**3*(L.max-L.min)));else E.act(G,x<.45&&L.call?'fold':'call')}assert.equal(G.p.reduce((s,p)=>s+p.stack,0),T)}}
console.log('すべて合格');
