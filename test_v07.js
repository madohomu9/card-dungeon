// node test_v07.js · 仅内存存储。定点交互和历史写入用例，不代表实机通关。
const assert=require('node:assert/strict');
global.window=global; global.addEventListener=global.removeEventListener=()=>{};
function el(){
 const names=new Set(),children=[];
 return {dataset:{},addEventListener(){},querySelector(){return null},remove(){},classList:{add:n=>names.add(n),remove:n=>names.delete(n),contains:n=>names.has(n)},style:{setProperty(){}},children,appendChild:n=>children.push(n),replaceChildren:()=>children.length=0,contains:n=>children.includes(n)};
}
const dom={}, get=id=>dom[id]??=el();
global.document={getElementById:get,createElement:el,addEventListener,removeEventListener,querySelectorAll:()=>[],querySelector:n=>n==='.deck-modal.active'?Object.entries(dom).some(([k,e])=>k.endsWith('-modal')&&e.classList.contains('active')):get(n)};
for(const name of ['cards','art','enemies','map','game','save','library','debug','experience'])require('./'+name+'.js');
const m=GameMap,g=Game,s=m.state,options=get('event-options').children;
global.getComputedStyle=()=>({columnGap:'0px'});document.documentElement=el();Object.assign(get('.map-container'),{clientWidth:680,clientHeight:545});
Guide.memory.add("map");Guide.memory.add("battle");
const data=new Map(), timers=new Map();
let allow=true, denied=false, sequence=0;
global.confirm=()=>allow;
global.setTimeout=fn=>{timers.set(++sequence,fn);return sequence};
global.clearTimeout=id=>timers.delete(id);
global.localStorage={
 getItem:k=>data.get(k)??null,
 setItem(k,v){if(denied)throw Error('Quota');data.set(k,v)},
 removeItem:k=>data.delete(k)
};
function flush(){
 for(let i=0;i<100 && timers.size;i++){
  const [id,fn]=timers.entries().next().value;
  timers.delete(id);fn();
 }
 assert.equal(timers.size,0);
}
const slot='code-dungeon.adventure', history='code-dungeon.history';
const read=()=>JSON.parse(data.get(slot));
function reload(screen='map'){
 Save.stop();g.battleId=null;
 get('event-modal').classList.remove('active');
 Save.menu();assert(!get('continue-btn').disabled,get('save-summary').textContent);
 Save.resume();assert.equal(g.state.screen,screen);
}
function step(row,col,dr=0,dc=1){
 s.playerPos={row:row-dr,col:col-dc};m.tryMove(dr,dc);
}
const pick=i=>options.at(i).onclick();
Save.menu();assert(get('continue-btn').disabled);
m.startExplore();const first=read();
assert.equal(first.hp,50);
m.tryMove(0,1);assert.equal(read().playerPos.col,1);flush();reload();assert.equal(s.playerPos.col,2);
allow=false;m.startExplore();assert.equal(read().id,first.id);allow=true;
step(13,2);reload();assert.equal(s.keys_blue,1);
step(3,6,-1,0);step(2,6,-1,0);
const choices=read().choices[36];reload();
assert.deepEqual(s.tiles[2][6].choices.map(c=>c.id),choices);
step(2,6,-1,0);pick(0);reload();
assert.equal(s.keys_blue,0);assert(s.tiles[3][6].cleared && s.tiles[2][6].cleared);
assert.equal(g.state.permanentDeck.at(-1),choices[0]);
step(5,6);step(10,7);step(6,2);step(2,11);
step(7,9);assert.equal(g.state.screen,'battle');
g.endPlayerTurn();flush();assert(g.state.player.hp<50);
reload();assert.equal(g.state.player.hp,50);assert.equal(s.playerPos.col,8);
assert(!s.tiles[7][9].cleared);
// 通过真实出牌结算普通战斗
function fight(){
m.tryMove(0,1);
for(let round=0;round<8&&!g.state.battleEnded;round++){
 for(const c of [...g.state.hand]){
  if(!g.state.battleEnded && c.type==='attack' && c.cost<=g.state.player.energy && c.id!=='shield_bash')
   g.playCard(g.state.hand.indexOf(c));
 }
 g.endPlayerTurn();flush();
}
assert.equal(g.state.screen,'reward');
}
fight();
g.chooseReward(0);g.chooseReward(1);
const hp=g.state.player.hp;reload();
assert.equal(s.gold,50);assert.equal(s.defeatedEnemies,1);assert(s.tiles[7][9].cleared);
assert.equal(g.state.player.hp,hp);assert.equal(g.state.permanentDeck.length,12);
step(13,12);m.confirmExit();reload('result');assert.equal(s.keys,0);
m.enterNextFloor();reload();assert.equal(s.floorIndex,1);
step(6,2);step(12,2);step(12,6);pick(-2);m.closeDeck();
m.buyItem('random_card');m.closeDeck();m.closeShop();reload();
assert.equal(s.gold,25);assert(s.restUsed && s.tiles[12][6].cleared && s.boughtItems.random_card);
m.buyItem('random_card');assert.equal(s.gold,25);
m.buyItem('remove_card');assert.equal(read().gold,25);
m.confirmRemoveCard('strike');m.closeShop();reload();assert.equal(s.gold,0);
m.enterNextFloor();reload();assert(!s.boughtItems.random_card && s.floorBoughtItems[1].random_card);
step(5,6);pick(0);step(15,6);pick(0);step(11,14);step(13,16);
reload();assert(s.tiles[4][6].data.open && s.tiles[14][8].data.open && s.tiles[13][16].cleared);
const snap=s.floorSnapshot;
m.retryFloor();reload();assert(!s.tiles[4][6].data.open && !s.tiles[13][16].cleared);
assert.deepEqual(g.state.permanentDeck,snap.permanentDeck);assert.equal(g.state.player.hp,snap.hp);
step(16,19,1,0);
for(let i=0;i<8&&!g.state.battleEnded;i++){g.endPlayerTurn();flush()}
assert.equal(read().phase,'defeat');reload('result');m.confirmRetry();reload();
assert.equal(g.state.player.hp,snap.hp);
console.log('PASS progress, battle interruption, rewards, floors, shop, event, traps, defeat, retry');
const before=data.get(slot);
m.startDebugFloor(3);m.showFinalVictory();g.startNewGame();assert.equal(data.get(slot),before);assert(!data.has(history));
reload();denied=true;assert.equal(Save.write(),false);assert.match(get('save-notice').textContent,/失败/);
denied=false;assert.equal(before,data.get(slot));
for(const bad of ['{',JSON.stringify({...read(),version:42}),JSON.stringify({...read(),flags:'0'})]){
 data.set(slot,bad);Save.menu();assert(get('continue-btn').disabled);
}
data.set(slot,before);reload();
console.log('PASS isolated modes, invalid saves, storage errors');
// 第二个独立用例，跳过后在继续按钮之前重新加载。
m.startExplore();s.playerPos={row:7,col:8};fight();
g.skipReward();g.skipReward();reload();
assert.equal(s.gold,10);assert.equal(s.defeatedEnemies,1);assert.equal(g.state.permanentDeck.length,10);
const saved=data.get(slot);
data.set(slot,saved+' ');assert(!Save.write());assert.equal(data.get(slot),saved+' ');
const normalStorage=global.localStorage;
Object.defineProperty(global,'localStorage',{configurable:true,get(){throw Error('Denied')}});
Save.menu();assert(get('continue-btn').disabled);assert.equal(Save.write(),false);
Object.defineProperty(global,'localStorage',{configurable:true,value:normalStorage});
console.log('PASS skip before continue, concurrent change, disabled storage');
// 单独测试历史层，直接调用持久化接口，不模拟击杀领主。
for(let i=0;i<11;i++){
 m.startExplore();const stale=data.get(slot);
 Save.finish();Save.finish();assert(!data.has(slot));
 assert.equal(JSON.parse(data.get(history)).total,i+1);
 data.set(slot,stale);Save.menu();assert(get('continue-btn').disabled);
}
assert.equal(JSON.parse(data.get(history)).records.length,10);
m.startExplore();const active=data.get(slot);allow=false;Save.clearHistory();assert(data.has(history));
allow=true;Save.clearHistory();assert(!data.has(history));assert.equal(active,data.get(slot));
Save.leave();assert.equal(g.state.screen,'menu');
console.log('PASS history count, retention, deduplication, clear isolation, save & leave');

