// node test_v06.js · 独立进程，最小 DOM 和有界计时队列。局部战斗用例不代表完整通关。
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
const state=g.state;
const tasks=[];
global.setTimeout=fn=>tasks.push(fn);
function flush(){
 for(let i=0;i<60 && tasks.length;i++) tasks.shift()();
 assert.equal(tasks.length,0);
}
function start(deck=[],ids=['slime']){
 state.permanentDeck=deck.slice();
 g.startBattle(false,ids);
 return [state.player,...state.enemies];
}
function end(){g.endPlayerTurn();flush()}
let [p,e,b]=start([],['slime','bats']);
g.stack(e,'poison',2);g.stack(e,'poison',1);g.stack(b,'bleed',2);
g.stack(p,'strength',1);g.stack(e,'vulnerable',2);
e.shield=6; assert.equal(g.dealDamageToEnemy(4).actual,1);
g.gainShield(6);end();
assert.deepEqual([e.hp,b.hp,p.hp,e.status.poison,b.status.bleed,e.status.vulnerable],[16,23,43,2,1,1]);
console.log('status order OK');

function play(id){
 const i=state.hand.findIndex(c=>c.id===id);
 assert(i>=0,id);
 g.playCard(i);
}
function use(ids,targets=['skeleton']){
 [p,e,b]=start(ids,targets);
 ids.forEach(play);
}
// V0.9 补齐原有九种牌的独立结算，复用下方十六种新牌用例。
for(const [id,damage,shield] of [
 ['strike',6,0],['heavy_strike',12,0],['defend',0,5],['combo',8,0],
 ['heavy_attack',18,0],['iron_wall',0,9],['counter_attack',5,5],['sweep',8,0]
]){
 use([id],['skeleton','slime']);
 assert.deepEqual([35-e.hp,p.shield,20-b.hp,p.energy],[damage,shield,id==='sweep'?8:0,3-CARDS[id].cost],id);
}
[p,e]=start(['heal']);g.hit(p,10,'测试');play('heal');assert.equal(p.hp,48);
use(['surge','focus','roar','combo']);
assert.deepEqual([p.energy,state.exhaustPile.length,e.hp],[3,3,23]);
end();assert.deepEqual([p.energy,state.hand.map(c=>c.id)],[3,['combo']]);
console.log('PASS original nine and zero-cost exhaustion chain');
use(['sunder','combo']);assert.deepEqual([e.hp,e.status.vulnerable],[16,2]);
use(['roar','roar','combo']); assert.deepEqual([e.hp,p.status.strength,state.exhaustPile.length],[19,4,2]);
use(['whirlwind'],['slime','skeleton']);assert.deepEqual([e.hp,b.hp],[10,25]);
use(['fury']);assert.deepEqual([p.hp,e.hp],[48,25]);
[p,e]=start(['fury']);g.hit(p,48,'测试');play('fury');assert.deepEqual([p.energy,e.hp,state.hand.length],[3,20,1]);
use(['surge','fortress','defend','shield_bash']);assert.deepEqual([p.shield,e.hp,p.energy],[23,15,1]);
use(['riposte','riposte'],['bats']);end();assert.deepEqual([p.hp,e.hp,p.status.counter],[50,19,0]);
use(['fury','rally']);assert.deepEqual([p.hp,p.shield],[50,4]);
use(['venom','mist'],['slime','bats']);end();assert.deepEqual([e.hp,e.status.poison,b.hp,b.status.poison],[9,6,21,3]);
use(['rend','harvest']);assert.deepEqual([e.hp,e.status.bleed],[15,3]);
use(['strike','defend','focus']);assert.equal(state.hand.length,2);assert.equal(state.exhaustPile[0].id,'focus');
end();assert.equal(state.hand.length,2);assert.equal(state.permanentDeck.length,3);
use(['surge']);assert.equal(p.energy,5);end();assert.equal(p.energy,3);assert.equal(state.hand.length,0);
[p,e]=start(['drain']);g.hit(p,10,'测试');e.shield=3;play('drain');assert.equal(p.hp,43);
[p,e]=start(['drain']);g.hit(p,10,'测试');g.hit(e,17,'测试');play('drain');assert.equal(p.hp,41);flush();
for(const hp of [6,5]){
 [p,e]=start(['execute']);g.hit(e,20-hp,'测试');e.shield=30;play('execute');assert.equal(e.shield,hp===6?16:2);
}
console.log('16 cards OK');

const fs=require('fs');
const defs=Object.values(CARDS).filter(c=>c.id);
assert.equal(new Set(defs.map(c=>c.id)).size,25);
for(const c of defs){
 assert(fs.existsSync('assets/cards/'+c.id+'.png'));
 assert(Art.card(c).includes('cards/'+c.id+'.png'));
 if(!CARDS.starter_deck.includes(c.id)){
  assert(CARDS.reward_pool.includes(c.id));
  assert(CARDS.premium_pool.includes(c.id));
 }
}
for(const id of [...Object.keys(g.statusInfo),'exhaust'])assert(fs.existsSync('assets/ui/'+id+'.png'));
for(const premium of [true,false]){
 const pool=premium?CARDS.premium_pool:CARDS.reward_pool;
 assert(pool.every(id=>CARDS[id]?.play && (!premium||!CARDS.starter_deck.includes(id))));
 const ids=generateRewardCards(3,premium).map(c=>c.id);
 assert.equal(new Set(ids).size,3);
}
console.log('art and reward pools OK');

for(const id of ['poison','bleed','counter']){
 [p,e]=start(['riposte']);
 g.hit(e,18,'测试');
 if(id==='counter')play('riposte');
 else { e.shield=5;g.stack(e,id,2); }
 end();
 assert.equal(e.hp,0);assert.equal(p.hp,50);assert.equal(state.screen,'reward');
 const choices=state.rewardCards;
 g.checkBattleEnd();flush();assert.equal(state.rewardCards,choices);
 g.chooseReward(0);g.chooseReward(1);g.skipReward();assert.equal(state.permanentDeck.length,2);
}
use(['riposte','roar','sunder'],['bats']);
end();assert.equal(e.hp,10);assert.equal(p.hp,47);
[p,e,b]=start([],['bats','skeleton']);g.hit(p,49,'测试');g.setStatus(p,'counter',6);end();
assert.equal(p.hp,0);assert.equal(e.hp,25);assert.equal(b.actionIndex,0);assert.equal(state.screen,'result');
[p,e]=start([],['abyssal_lord']);g.hit(e,49,'测试');g.stack(e,'poison',1);end();
assert(e.enraged);assert.equal(p.hp,35);
use(['roar','focus']);g.restartBattle();assert.equal(state.player.status.strength,0);
assert.equal(state.exhaustPile.length,0);assert.equal(state.hand.length,2);
use(['rend','riposte'],['slime']);
assert(get('player-status').innerHTML.includes('counter.png'));
assert(get('enemies-container').innerHTML.includes('bleed.png'));
end();assert.equal(e.hp,5);
play('riposte');end();assert.deepEqual([e.hp,e.shield,e.status.bleed,p.status.counter],[5,4,2,0]);
g.hit(e,6,'反击');assert.deepEqual([e.hp,e.shield],[3,0]);
[p,e,b]=start(['venom'],['slime','slime']);g.hit(e,18,'测试');play('venom');
assert.equal(b.status.poison,0);assert.equal(g.target(),b);
g.stack(b,'bleed',2);g.stack(b,'bleed',3);g.stack(b,'vulnerable',1);g.stack(b,'vulnerable',1);
end();assert.deepEqual([b.hp,b.status.bleed,b.status.vulnerable],[15,4,1]);
console.log('status kills, defeat, enrage and reset OK');

// 连续模式首战用原始牌组打出攻击，限制最多六轮。
g.startNewGame();
for(let round=0;round<6&&!state.battleEnded;round++){
 for(const c of state.hand.slice())if(c.type==='attack' && c.cost<=state.player.energy && !state.battleEnded)play(c.id);
 end();
}
assert.equal(state.screen,'reward');g.skipReward();g.chooseReward(0);g.confirmRewardAndNext();
assert.equal(state.floor,1);assert.equal(state.permanentDeck.length,10);
m.startDebugFloor(2);
const original=[...state.permanentDeck];
const rng=Math.random;
try {
 Math.random=()=>CARDS.reward_pool.indexOf('roar')/CARDS.reward_pool.length+0.001;
 m.buyItem('random_card');m.closeDeck();m.closeShop();
} finally {Math.random=rng}
assert.equal(state.permanentDeck.at(-1),'roar');
g.viewDeck();assert(get('deck-list').innerHTML.includes('cards/roar'));g.closeDeck();
// 调试层起始50金，买牌后只剩20。用第三层金币箱补足删牌费用。
s.playerPos={row:18,col:10};m.tryMove(0,1);assert.equal(s.gold,40);
m.buyItem('remove_card');assert(m._buying);assert(get('deck-list').innerHTML.includes('cards/roar'));
m.confirmRemoveCard('roar');m.closeShop();assert.deepEqual(state.permanentDeck,original);
for(const payment of [null,'hp']){
 const tile={};const before=state.permanentDeck.length;
 m.showCardChoice(tile,payment);const choose=options[0].onclick;choose();choose();
 assert.equal(state.permanentDeck.length,before+1);
}
g.startBattleFromMap(['slime']);g.stack(state.player,'strength',2);
g.hit(state.player,49,'测试');end();assert.equal(state.screen,'result');
m.retryFloor();assert.equal(state.player.status.strength,0);assert.deepEqual(state.permanentDeck,original);
assert(!s.boughtItems.random_card);assert.equal(state.exhaustPile.length,0);
console.log('continuous mode, shop, deck, chest, altar, retry OK');

