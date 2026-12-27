// 调试只替换运行时数据，不改 Game.CONFIG、卡牌和怪物定义。
const Dev = {
    get active() { return Game.state.gameMode === 'debug'; },
    get stable() {
        const s=Game.state;
        return this.active && s.screen==='battle' && s.isPlayerTurn && !s.battleEnded;
    },
    fields: {
        maxHp:['最大生命',50,1,9999], hp:['当前生命',50,1,9999], gold:['金币',50,0,999999],
        keys:['黄钥匙',0,0,99],keys_blue:['蓝钥匙',0,0,99],keys_red:['红钥匙',0,0,99],
        energy:['回合能量',3,1,99],draw:['每回合抽牌',5,1,25]
    },
    get defaults(){return Object.fromEntries(Object.entries(this.fields).map(([k,v])=>[k,v[1]]));},
    number(value,min,max){
        const n=Number(value);
        if(!/^\d+$/.test(String(value)) || !Number.isSafeInteger(n) || n<min || n>max)
            throw Error('请输入 '+min+' 至 '+max+' 的整数');
        return n;
    },
    input(id,min,max){return this.number(document.getElementById(id).value,min,max);},
    act(fn){
        const msg=document.getElementById('dev-msg');
        try {msg.textContent='';fn();}
        catch(error){msg.textContent=error.message;}
    },
    presets(){
        return {
            '默认初始卡组':CARDS.starter_deck,
            '攻击爆发流':['sunder','sunder','combo','execute','heavy_attack','whirlwind','fury','focus','surge','rally'],
            '护盾反击流':['riposte','riposte','fortress','iron_wall','defend','shield_bash','shield_bash','counter_attack','rally','surge'],
            '中毒流':['venom','venom','venom','mist','mist','iron_wall','riposte','focus','rally','drain'],
            '流血流':['rend','rend','rend','harvest','harvest','sunder','focus','riposte','rally','surge'],
            '力量成长流':['roar','roar','combo','combo','whirlwind','venom','iron_wall','riposte','surge','focus'],
            '全卡牌测试组':Library.cards.map(c=>c.id)
        };
    },
    floors(index){
        return '<label>楼层<select id="dev-floor">'+Object.values(FLOOR_MAPS).map((f,i)=>
            '<option value="'+i+'" '+(i===index?'selected':'')+'>'+(i+1)+' · '+f.name+'</option>').join('')+'</select></label>';
    },
    enemies(){
        const last=this.lastIds || ['slime'];
        return '<h3>独立战斗 · 最多三个敌人</h3><div class="dev-fields">'+[0,1,2].map(i=>
            '<label>敌人 '+(i+1)+'<select id="enemy-choice-'+i+'"><option value="">无</option>'+
            Object.values(ENEMIES).filter(e=>e.id).map(e=>'<option value="'+e.id+'" '+(last[i]===e.id?'selected':'')+'>'+
            (e.isBoss?'Boss · ':e.isElite?'精英 · ':'')+e.name+'</option>').join('')+'</select></label>').join('')+
            '</div><button class="btn btn-primary" onclick="Dev.act(()=>Dev.test())">开始指定战斗</button>';
    },
    panel(title,html){
        document.getElementById('dev-title').textContent='DEBUG · '+title;
        document.getElementById('dev-content').innerHTML=html;
        document.getElementById('dev-msg').textContent='';
        document.getElementById('dev-modal').classList.add('active');
    },
    close(){
        document.getElementById('dev-modal').classList.remove('active');
        if(!this.active){this.draft=null;this.lastIds=null;}
    },
    setup(){
        if(!GameMap.DEBUG_MODE || Game.state.screen!=='menu')return;
        this.draft ??= [...CARDS.starter_deck];
        this.lastIds=null;
        this.panel('开发者调试',`
            <p>独立运行，不写入正式进度或通关记录。数字范围见输入框。</p>
            <div class="dev-fields">${this.floors(0)}
            ${Object.entries(this.fields).map(([key,[label,v,min,max]])=>
                `<label>${label} · ${min}–${max}<input type="number" min="${min}" max="${max}" id="dev-${key}" value="${v}"></label>`).join('')}</div>
            <div class="tool-row">
            <button class="btn" onclick="Dev.setup()">恢复默认参数</button>
            <button class="btn" onclick="Library.open('edit')">编辑卡组 · <span id="dev-count">${this.draft.length}</span> 张</button>
            <button class="btn btn-primary" onclick="Dev.act(()=>Dev.launch())">开始调试冒险</button></div>
            ${this.enemies()}`);
    },
    launch(){
        const p={};
        for(const [k,[,,min,max]] of Object.entries(this.fields))p[k]=this.input('dev-'+k,min,max);
        this.start(this.input('dev-floor',0,3),p,this.draft);
    },
    start(index,p=this.defaults,deck=CARDS.starter_deck){
        if(!GameMap.DEBUG_MODE)return;
        this.number(index,0,3);
        for(const [k,[,,min,max]] of Object.entries(this.fields))this.number(p[k],min,max);
        if(p.hp>p.maxHp)throw Error('当前生命不能超过最大生命');
        if(!deck?.length || !deck.every(id=>CARDS[id]?.play))throw Error('请先添加有效卡牌');
        Save.stop();
        Game.battleId=null;
        // 保留外层对象引用，避免地图、存档和测试持有过期引用。
        if(!this.active)this.previous={game:{...Game.state},map:{...GameMap.state}};
        this.params={...p};
        this.initial={index,deck:[...deck]};
        this.encounter=null;
        Object.assign(Game.state,{gameMode:'debug',fromMap:false,permanentDeck:[...deck],floor:0,
            player:{maxHp:p.maxHp,hp:p.hp,shield:0,energy:p.energy,maxEnergy:p.energy},
            enemies:[],hand:[],discardPile:[],drawPile:[],exhaustPile:[],rewardCards:[],battleLog:[]});
        Object.assign(GameMap.state,{active:true,gold:p.gold,totalCollectedKeys:0,defeatedEnemies:0,
            floorBoughtItems:{},exploreLog:[]});
        document.documentElement.classList.add('debugging');
        GameMap.bindKeys();GameMap.bindResize();
        this.jump(index);
    },
    exit(){
        if(!this.active)return;
        Game.battleId=null;
        Art.cues.clear();
        Object.assign(Game.state,this.previous.game);
        Object.assign(GameMap.state,this.previous.map);
        this.previous=this.params=this.encounter=this.initial=this.lastIds=this.draft=null;
        GameMap._pendingExit=null;
        GameMap._buying=false;
        document.documentElement.classList.remove('debugging');
        this.close();
        Game.closeDeck();
        document.getElementById("dev-content").innerHTML="";
    },
    jump(index){
        if(!this.active)return;
        this.number(index,0,3);
        this.close();
        const s=GameMap.state;
        s.floorIndex=index;
        delete s.floorBoughtItems[index];
        GameMap.loadFloor(index);
        this.returnMap();
    },
    returnMap(){
        Game.showScreen('map-screen');
        GameMap.renderMap();GameMap.renderExploreHUD();
    },
    mapPanel(){
        if(!this.active || Game.state.screen!=='map')return;
        const s=GameMap.state;
        this.panel('地图工具',`
            <div class="tool-row"><button class="btn" onclick="Dev.change('full')">恢复满血</button>
            <label>增加数量<input id="dev-amount" type="number" min="1" max="9999" value="1"></label>
            <select id="dev-resource">${['hp','gold','keys','keys_blue','keys_red'].map(k=>'<option value="'+k+'">'+this.fields[k][0]+'</option>').join('')}</select>
            <button class="btn" onclick="Dev.act(()=>Dev.change(document.getElementById('dev-resource').value))">增加资源</button></div>
            <div class="tool-row"><button class="btn" onclick="Library.open('edit')">编辑永久卡组 · <span id="dev-count">${Game.state.permanentDeck.length}</span> 张</button>
            ${this.floors(s.floorIndex)}
            <button class="btn" onclick="Dev.act(()=>Dev.jump(Dev.input('dev-floor',0,3)))">跳转楼层</button>
            <button class="btn" onclick="Dev.jump(GameMap.state.floorIndex)">重载本层</button>
            <button class="btn" onclick="if(confirm('恢复最初的调试参数和卡组？'))Dev.start(Dev.initial.index,Dev.params,Dev.initial.deck)">重开调试冒险</button></div>
            <p>跳转、重载会重置目标楼层、库存和钥匙，保留生命、金币与当前卡组。</p>${this.enemies()}`);
    },
    change(key){
        if(!this.active || Game.state.screen!=='map')return;
        const p=Game.state.player,s=GameMap.state;
        if(key==='full')p.hp=p.maxHp;
        else {
            const n=this.input('dev-amount',1,9999);
            if(key==='hp')p.hp=Math.min(p.maxHp,p.hp+n);
            else if(['gold','keys','keys_blue','keys_red'].includes(key))s[key]=this.number(s[key]+n,0,9999999);
        }
        GameMap.renderExploreHUD();
        document.getElementById('dev-msg').textContent='生命 '+p.hp+' · 金币 '+s.gold+' · 黄 / 蓝 / 红 '+[s.keys,s.keys_blue,s.keys_red].join(' / ');
    },
    test(){
        const ids=[0,1,2].map(i=>document.getElementById('enemy-choice-'+i).value).filter(Boolean);
        if(!ids.length)throw Error('至少选择一名敌人');
        if(!this.active)this.launch();
        this.begin(ids,true);
    },
    begin(ids,solo){
        if(!this.active || Game.state.screen!=='map' || !ids.length || ids.length>3 || !ids.every(id=>ENEMIES[id]?.id===id))return;
        if(!Game.state.permanentDeck.length)throw Error('卡组为空，请先编辑卡组');
        if(solo)this.lastIds=[...ids];
        this.encounter={ids:[...ids],solo,hp:Game.state.player.hp,order:buildBattleDeck(Game.state.permanentDeck).map(c=>c.id)};
        this.restart();
    },
    restart(){
        if(!this.active || !this.encounter || (Game.state.screen==='battle' && !this.stable))return;
        this.close();
        const t=this.encounter;
        Game.state.player.hp=t.hp;
        Game.state.fromMap=!t.solo;
        Game.startBattle(true,t.ids);
    },
    end(){
        if(!this.active || !this.encounter || (Game.state.screen==='battle' && !this.stable))return;
        Game.battleId=null;
        this.close();
        Game.state.player.hp=this.encounter.hp;
        Game.state.fromMap=false;
        GameMap.state.battlePending=null;
        Game.resetCombatStatus();
        this.encounter=null;
        this.returnMap();
        this.mapPanel();
    },
    result(lost){
        Game.showScreen('result-screen');
        const el=id=>document.getElementById(id);
        el('result-screen').classList.remove(lost?'victory':'defeat');
        el('result-screen').classList.add(lost?'defeat':'victory');
        el('result-title').textContent=lost?'测试战斗失败':'测试战斗胜利';
        el('result-desc').textContent='DEBUG · 独立战斗不发放奖励，不推进楼层。';
        el('result-icon').innerHTML=Art.img(lost?'characters/knight':'ui/crown','');
        el('next-floor-btn').style.display='';
        el('next-floor-btn').textContent='返回调试面板';
        el('next-floor-btn').onclick=()=>this.end();
        el('restart-floor-btn').textContent='重开测试战斗';
        el('restart-floor-btn').onclick=()=>this.restart();
    },
    battlePanel(){
        if(!this.stable)return;
        const s=Game.state,p=s.player,e=Game.target();
        const value=(id,label,n,max=9999,min=0)=>`<label>${label}<input id="rt-${id}" type="number" min="${min}" max="${max}" value="${n}"></label>`;
        this.panel('战斗工具',`
            <h3>冒险者 · 生命 ${p.hp} / ${p.maxHp} · 能量 ${p.energy} · 护盾 ${p.shield}</h3>
            <div class="dev-fields">${value('heal','恢复生命',0)}${value('energy','增加能量',0,999)}
            ${value('shield','增加护盾',0)}${value('strength','设置力量',p.status.strength)}</div>
            <h3>敌人 <select onchange="Dev.target(+this.value)">
            ${s.enemies.map((u,i)=>u.hp?`<option value="${i}" ${e===u?'selected':''}>${i+1} · ${u.name} · ${u.hp}/${u.maxHp}</option>`:'').join('')}</select></h3>
            <div class="dev-fields">${value('hp','设置生命 · 1–'+e.maxHp,e.hp,e.maxHp,1)}${value('guard','设置护盾',e.shield)}
            ${['poison','bleed','vulnerable'].map(k=>value(k,Game.statusInfo[k][0],e.status[k])).join('')}</div>
            <div class="tool-row"><button class="btn btn-primary" onclick="Dev.act(()=>Dev.apply())">应用数值</button>
            <select id="rt-clear">${['player','enemy'].map(side=>Object.entries(Game.statusInfo).map(([k,[label]])=>
                '<option value="'+side+'-'+k+'">'+(side==='player'?'玩家':'敌人')+' · '+label+'</option>').join('')).join('')}</select>
            <button class="btn" onclick="Dev.clear()">清除所选状态</button></div>
            <p>切换敌人前请先应用修改。重开复原战前生命和牌序，新增永久牌在下一场生效。</p>
            <div class="tool-row"><button class="btn" onclick="Library.open('inject')">自由添加卡牌</button>
            <button class="btn" onclick="Dev.restart()">重开战斗</button>
            <button class="btn btn-quit" onclick="Dev.end()">结束战斗并返回调试面板</button></div>`);
    },
    target(index){
        if(!this.stable || !Game.state.enemies[index]?.hp)return;
        Game.state.selectedEnemyIndex=index;
        Game.renderEnemies();
        this.battlePanel();
    },
    apply(){
        if(!this.stable)return;
        const p=Game.state.player,e=Game.target();
        const val=(key,max=9999,min=0)=>this.input('rt-'+key,min,max);
        const changes={hp:val('hp',e.maxHp,1),guard:val('guard'),heal:val('heal'),
            shield:val('shield'),energy:val('energy',999),strength:val('strength'),
            poison:val('poison'),bleed:val('bleed'),vulnerable:val('vulnerable')};
        this.number(p.energy+changes.energy,0,99999);
        this.number(p.shield+changes.shield,0,999999);
        if(changes.heal)Game.healPlayer(changes.heal);
        if(changes.shield)Game.gainShield(changes.shield);
        p.energy+=changes.energy;
        Game.setStatus(p,'strength',changes.strength);
        e.hp=changes.hp;e.shield=changes.guard;
        for(const key of ['poison','bleed','vulnerable'])Game.setStatus(e,key,changes[key]);
        this.close();Game.renderBattle();
    },
    clear(){
        if(!this.stable)return;
        const [side,key]=document.getElementById('rt-clear').value.split('-');
        Game.setStatus(side==='player'?Game.state.player:Game.target(),key,0);
        this.close();Game.renderBattle();
    },
    inject(id,n,where){
        if(!this.stable || !CARDS[id]?.play || !['hand','drawPile','discardPile','permanentDeck'].includes(where))return;
        this.number(n,1,100);
        const pile=Game.state[where];
        if(pile.length+n>500)throw Error('调试添加上限为每堆 500 张，本次未添加');
        // drawCards 从数组末尾 pop，追加即置顶。
        for(let i=0;i<n;i++)pile.push(where==='permanentDeck'?id:getCardInstance(id));
        Game.renderBattle();
    }
};
window.Dev=Dev;
