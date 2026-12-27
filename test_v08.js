// node test_v08.js · 仅内存存储。定点交互和历史写入用例，不代表实机通关。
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
// node test_v08.js · V0.7 原代码生成的内存样例。同一冒险完成前、后的两份独立数据。
const oldSave="{\"floorIndex\":0,\"playerPos\":{\"row\":1,\"col\":2},\"gold\":0,\"keys\":0,\"keys_blue\":0,\"keys_red\":0,\"restUsed\":false,\"bossDefeated\":false,\"totalCollectedKeys\":0,\"defeatedEnemies\":0,\"floorBoughtItems\":{},\"floorSnapshot\":{\"hp\":50,\"gold\":0,\"permanentDeck\":[\"strike\",\"strike\",\"strike\",\"strike\",\"strike\",\"defend\",\"defend\",\"defend\",\"defend\",\"heavy_strike\"],\"totalCollectedKeys\":0,\"defeatedEnemies\":0,\"floorBoughtItems\":{}},\"version\":1,\"id\":\"my5w6cbp-38fqi5m7tqq\",\"elapsed\":7,\"savedAt\":1798378584044,\"phase\":\"map\",\"hp\":50,\"maxHp\":50,\"permanentDeck\":[\"strike\",\"strike\",\"strike\",\"strike\",\"strike\",\"defend\",\"defend\",\"defend\",\"defend\",\"heavy_strike\"],\"flags\":\"000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000\",\"choices\":{}}";
const oldHistory="{\"version\":1,\"total\":1,\"records\":[{\"id\":\"my5w6cbp-38fqi5m7tqq\",\"date\":1798378584045,\"elapsed\":8,\"hp\":50,\"gold\":0,\"cards\":10,\"kills\":0,\"keys\":0}]}";
data.set(slot,oldSave);
Save.resume();
assert.equal(s.playerPos.col,2);
assert(Guide.locked);m.tryMove(0,1);assert.equal(s.playerPos.col,2);
Guide.next();Guide.close();Guide.start('map');assert(!Guide.locked);
m.enterBattleAt(7,9);
assert(Guide.locked);g.endPlayerTurn();g.playCard(0);
assert(g.state.isPlayerTurn);assert.equal(g.state.hand.length,5);
Guide.close();g.backToMenu();Guide.start('review');assert(Guide.locked);Guide.close();
m.startExplore();assert(!Guide.locked);g.backToMenu();
data.set(history,oldHistory);
Save.showHistory();assert.match(get('history-title').textContent,/1 次/);
get('history-modal').classList.remove('active');
const before=[...data],deck=g.state.permanentDeck.slice(),config={...g.CONFIG};
console.log('PASS v0.7 progress/history, guide lock, skip and review');
const cards=Library.cards;
assert.equal(cards.length,25);
Library.open('guide');
assert.equal(get('deck-list').innerHTML.match(/class="catalog-card"/g).length,25);
for(const c of cards){
 assert(require('fs').existsSync('assets/cards/'+c.id+'.png'));
 assert(Library.filter(cards,{name:c.name,cost:String(c.cost),type:Library.category(c)}).includes(c));
}
assert.equal(Library.filter(cards,{cost:'0'}).length,2);
assert.equal(Library.filter(cards,{tag:'中毒'}).length,2);
assert.equal(Library.filter(cards,{sort:'cost'})[0].cost,0);
const names=Library.filter(cards,{sort:'name'}).map(c=>c.name);
assert.deepEqual(names,names.slice().sort((a,b)=>a.localeCompare(b,'zh-CN')));
assert.deepEqual(g.state.permanentDeck,deck);g.closeDeck();
Dev.setup();Library.open('edit');
assert.equal(Object.keys(Dev.presets()).length,7);
for(const [name,ids] of Object.entries(Dev.presets())){
 get('preset').value=name;Library.preset('load');assert.deepEqual(Dev.draft,ids);
 assert(ids.every(id=>CARDS[id]?.play));
}
Library.preset('clear');assert.throws(()=>Dev.start(0,Dev.defaults,Dev.draft));
Library.preset('add');assert.equal(Dev.draft.length,25);
for(const c of cards){
 get('qty-'+c.id).value=2;Library.adjust(c.id,1);assert.equal(Dev.draft.filter(id=>id===c.id).length,3);
 Library.adjust(c.id,-1);assert.equal(Dev.draft.filter(id=>id===c.id).length,1);
}
assert.deepEqual(g.state.permanentDeck,deck);g.closeDeck();
for(const value of [-1,NaN,Infinity,'',1.2,100000])assert.throws(()=>Dev.number(value,0,99));
assert.throws(()=>Dev.start(0,{...Dev.defaults,hp:51}));
const params={maxHp:105,hp:70,keys:3,keys_red:2,keys_blue:1,gold:125,energy:9,draw:7};
Dev.start(0,params,Dev.draft);
for(let i=0;i<4;i++){
 Dev.jump(i);assert.equal(s.floorIndex,i);assert.equal(s.keys_red,2);
 assert.equal(s.rows,[15,19,21,15][i]);
}
assert.deepEqual([s.gold,s.keys,s.keys_blue],[125,3,1]);
get('dev-amount').value=2;Dev.change('hp');Dev.change('keys_red');
assert.equal(s.keys_red,4);assert.equal(g.state.player.hp,72);
g.viewDeck();g.closeDeck();
console.log('PASS 25 illustrations, filters, editor, presets, parameters and floors');
for(const id of Object.values(ENEMIES).filter(e=>e.id).map(e=>e.id)){
 Dev.begin([id],true);assert.equal(g.target().id,id);Dev.end();
}
Dev.begin(['slime','bats','abyssal_lord'],true);
const st=g.state,order=st.hand.map(c=>c.id);
assert.equal(st.hand.length,7);assert.equal(st.player.energy,9);
Dev.target(2);
for(const [k,n] of Object.entries({hp:60,guard:4,heal:8,energy:2,shield:6,strength:3,poison:5,bleed:2,vulnerable:1}))get('rt-'+k).value=n;
Dev.apply();assert.equal(st.player.hp,80);assert.equal(st.player.shield,6);assert.equal(g.target().status.poison,5);
assert.equal(st.enemies[0].status.bleed,0);
get('rt-clear').value='enemy-bleed';Dev.clear();assert.equal(g.target().status.bleed,0);
Dev.inject('venom',2,'hand');assert.notEqual(st.hand.at(-1),st.hand.at(-2));
g.playCard(st.hand.length-1);assert.equal(g.target().hp,54);assert.equal(g.target().status.poison,8);
Dev.inject('focus',1,'drawPile');g.drawCards(1);assert.equal(st.hand.at(-1).id,'focus');
g.playCard(st.hand.length-1);assert.equal(st.exhaustPile.length,1);
Dev.inject('rend',2,'discardPile');assert.equal(st.discardPile.at(-1).id,'rend');
const sum=()=>st.drawPile.length+st.discardPile.length+st.hand.length+st.exhaustPile.length;
const size=sum();Dev.inject('surge',3,'permanentDeck');assert.equal(sum(),size);
Dev.restart();assert.deepEqual(st.hand.map(c=>c.id),order);assert.equal(st.player.hp,72);
assert.equal(st.player.status.strength,0);assert.equal(st.exhaustPile.length,0);
g.endPlayerTurn();assert(!Dev.stable);Dev.inject('rend',2,'hand');assert(!st.hand.length);flush();
Dev.end();Dev.begin(['slime'],true);assert.equal(sum(),28);
Dev.inject('heavy_attack',2,'hand');g.playCard(st.hand.length-1);g.playCard(st.hand.length-1);flush();
assert.equal(st.screen,'result');assert.equal(s.gold,125);Dev.restart();Dev.end();Dev.close();
m.showFinalVictory();g.backToMenu();
assert(!Dev.active);assert.deepEqual([...data],before);assert.deepEqual(st.permanentDeck,deck);assert.deepEqual(g.CONFIG,config);
Save.resume();assert.equal(st.player.maxHp,50);assert.equal(st.player.maxEnergy,3);
assert.equal(s.gold,0);
console.log('PASS debug only: 7 enemies, three targets, live edits, piles, replay, save isolation');

// 单独验证正式结算接口：传入胜利事件，不测试领主战胜率或整局通关。
for(let i=0;i<3;i++)m.enterNextFloor();
m.onExitTile(13,7);assert(!m._pendingExit);
m.enterBattleAt(11,7);assert.equal(g.target().id,'abyssal_lord');
assert(!Guide.locked);m.resumeAfterBattle('victory');
assert(s.bossDefeated);assert.equal(s.gold,100);
m.onExitTile(13,7);m.confirmExit();m.confirmExit();
assert.equal(JSON.parse(data.get(history)).total,2);assert(!data.has(slot));
g.backToMenu();
console.log('PASS simulated victory event -> formal exit settlement, no double record');

// 通过调试表单入口启动三怪战斗，检查商人合并显示后仍然逐张删牌。
Dev.setup();
for(const [k,v] of Object.entries(Dev.defaults))get('dev-'+k).value=String(v);
get('dev-floor').value='1';
['slime','skeleton','elite_guard'].forEach((id,i)=>get('enemy-choice-'+i).value=id);
Dev.test();assert.equal(st.enemies.length,3);
Dev.battlePanel();Library.open('inject');
get('destination').value='hand';get('destination').selectedOptions=[{text:'当前手牌'}];
get('qty-venom').value='2';Library.adjust('venom',1);assert.equal(st.hand.length,7);
g.closeDeck();Dev.end();Dev.close();
m.buyItem('remove_card');assert.match(get('deck-list').innerHTML,/打击 ×5/);
m.confirmRemoveCard('strike');assert.equal(st.permanentDeck.filter(id=>id==='strike').length,4);
m.closeShop();g.backToMenu();
console.log('PASS setup form, injection picker, single-card removal from stack');

// 浏览器不授予全屏权限时，另测 API 正常返回后的按钮同步。
(async()=>{
 const button=el();
 document.querySelectorAll=key=>key==='.fullscreen'?[button]:[];
 document.fullscreenEnabled=true;
 document.documentElement.requestFullscreen=async()=>{document.fullscreenElement=document.documentElement};
 document.exitFullscreen=async()=>{document.fullscreenElement=null};
 await Display.toggle();Display.sync();assert.match(button.textContent,/退出全屏/);
 await Display.toggle();Display.sync();assert(!button.textContent.includes('退出'));
 console.log('PASS simulated Fullscreen API button state');
})().catch(err=>{console.error(err);process.exitCode=1});
