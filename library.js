// 五个浏览入口只读同一份卡牌定义。数量始终从实际 ID 数组统计。
const Library = {
    get cards(){return Object.values(CARDS).filter(c=>c.id && c.play);},
    get deck(){return this.mode==='edit' && !Dev.active ? Dev.draft : Game.state.permanentDeck;},
    category(c){
        return c.type==='attack'?'攻击':c.description.includes('盾')?'防御':'辅助';
    },
    tags(c){
        const names=Object.values(Game.statusInfo).map(v=>v[0]).concat('消耗','护盾','治疗','抽牌','能量','群攻');
        const match={护盾:/盾/,治疗:/恢复|回复/,抽牌:/抽/,能量:/能量/,群攻:/全体|所有存活/};
        return names.filter(t=>match[t]?match[t].test(c.description):c.description.includes(t));
    },
    filter(cards,{name='',type='',cost='',tag='',sort=''}={}){
        const found=cards.filter(c=>c.name.includes(name.trim()) && (!type || this.category(c)===type)
            && (cost==='' || c.cost===Number(cost)) && (!tag || this.tags(c).includes(tag)));
        if(sort==='name')found.sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));
        if(sort==='cost')found.sort((a,b)=>a.cost-b.cost);
        return found;
    },
    open(mode){
        if(mode==='edit' && !(Dev.active && Game.state.screen==='map' || Dev.draft && Game.state.screen==='menu'))return;
        if(mode==='inject' && !Dev.stable)return;
        this.mode=mode;
        const titles={guide:'卡牌图鉴',deck:'当前永久卡组',remove:'移除一张卡牌 · 25 金币',edit:'DEBUG · 卡组编辑器',inject:'DEBUG · 自由添加卡牌'};
        const el=id=>document.getElementById(id);
        el('deck-title').textContent=titles[mode];
        const select=(key,values)=>'<select aria-label="'+values[0]+'" id="filter-'+key+'">'+values.map((v,i)=>
            '<option value="'+(i?v:'')+'">'+v+'</option>').join('')+'</select>';
        const controls=el('library-tools');
        controls.innerHTML=`<div class="tool-row">
          <input type="search" id="filter-name" placeholder="搜索卡名" aria-label="搜索卡名">
          ${select('type',['所有类型','攻击','防御','辅助'])}
          ${select('cost',['费用',...new Set(this.cards.map(c=>c.cost).sort())])}
          ${select('tag',['所有效果',...new Set(this.cards.flatMap(c=>this.tags(c)))])}
          <select id="filter-sort" aria-label="排序"><option value="">默认排序</option><option value="name">按名称</option><option value="cost">按费用</option></select>
          <button class="btn btn-small" onclick="Library.open(Library.mode)">清除筛选</button></div>
          ${mode==='edit'?`<div class="tool-row"><select id="preset" aria-label="流派">${Object.keys(Dev.presets()).map(n=>'<option>'+n+'</option>').join('')}</select>
          <button class="btn btn-small" onclick="Library.preset('load')">载入预设</button>
          <button class="btn btn-small" onclick="Library.preset('default')">恢复初始</button>
          <button class="btn btn-small" onclick="Library.preset('add')">全部各加一张</button>
          <button class="btn btn-small btn-quit" onclick="Library.preset('clear')">清空</button></div>`:''}
          ${mode==='inject'?`<div class="tool-row">添加位置<select id="destination">
          <option value="hand">当前手牌</option><option value="drawPile">抽牌堆顶部</option>
          <option value="discardPile">当前弃牌堆</option><option value="permanentDeck">永久卡组 · 下场生效</option>
          </select>每次 1–100 张，每堆调试添加上限 500 张</div>`:''}
          <div class="library-summary"><b id="lib-total"></b> <span id="lib-note" role="status"></span></div>`;
        controls.oninput=e=>{ if(e.target.id.startsWith('filter-'))this.render(); };
        el('deck-modal').classList.add('browsing');
        el('deck-modal').classList.add('active');
        this.render();
    },
    render(){
        const get=k=>document.getElementById('filter-'+k)?.value || '';
        const mode=this.mode,owned=mode==='deck'||mode==='remove',counts=new Map();
        if(mode!=='guide')for(const id of this.deck)counts.set(id,(counts.get(id)||0)+1);
        const cards=this.filter(owned?[...counts.keys()].map(id=>CARDS[id]):this.cards,
            {name:get('name'),cost:get('cost'),type:get('type'),tag:get('tag'),sort:get('sort')});
        document.getElementById('lib-total').textContent=cards.length+' 种'+(mode==='guide'?'':' · 永久卡组 '+this.deck.length+' 张');
        document.getElementById('deck-list').innerHTML=cards.map(c=>{
            const id=c.id, n=counts.get(id)||0;
            const qty=`<input aria-label="${c.name}数量" id="qty-${id}" type="number" value="1" min="1" max="100">`;
            return `<article class="catalog-card">
              <button class="card-info" onclick="Library.detail('${id}')">
              ${Art.img('cards/'+id,c.name)}
              <strong>${c.name} ${owned||mode==='edit'?'×'+n:''}</strong>
              <small>${c.cost} 费 · ${this.category(c)}</small>
              <span>${c.description}</span><small>${this.tags(c).join(' · ')}</small></button>
              ${mode==='edit'?`<div class="quantity"><button class="btn" onclick="Library.adjust('${id}',-1)">−</button>${qty}<button class="btn" onclick="Library.adjust('${id}',1)">＋</button></div>`:''}
              ${mode==='inject'?`<div class="quantity">${qty}<button class="btn" onclick="Library.adjust('${id}',1)">添加</button></div>`:''}
              ${mode==='remove'?`<button class="btn btn-small btn-quit" onclick="GameMap.confirmRemoveCard('${id}')">移除一张</button>`:''}
            </article>`;
        }).join('') || '<p>暂无符合条件的卡牌</p>';
    },
    detail(id){
        const c=CARDS[id];
        const effects=[...Object.values(Game.statusInfo),['消耗','先移出手牌，本场不再洗入，永久卡组保留。']];
        document.getElementById('detail-card').innerHTML=Art.img('cards/'+id,c.name)+
            '<h2>'+c.name+' · '+c.cost+' 费 · '+this.category(c)+'</h2><p>'+c.description+'</p>'+
            effects.filter(([label])=>this.tags(c).includes(label)).map(([k,t])=>'<p><b>'+k+'</b>　'+t+'</p>').join('');
        document.getElementById('card-detail').classList.add('active');
    },
    update(next){
        if(this.mode!=='edit' || !(Dev.active && Game.state.screen==='map' || Dev.draft && Game.state.screen==='menu'))return;
        if(next.length>500 && next.length>this.deck.length)throw Error('编辑器最多添加至 500 张，本次未添加');
        this.deck.splice(0,this.deck.length,...next);
        document.getElementById('dev-count').textContent=next.length;
        document.getElementById('lib-note').textContent=next.length?'修改已生效':'卡组为空，开始前请加牌';
        this.render();
    },
    preset(action){
        try {
            const sets=Dev.presets();
            this.update(action==='load'?sets[document.getElementById('preset').value]:
                action==='clear'?[]:action==='add'?[...this.deck,...sets['全卡牌测试组']]:CARDS.starter_deck);
        } catch(err){document.getElementById('lib-note').textContent=err.message;}
    },
    adjust(id,sign){
        const note=document.getElementById('lib-note');
        try {
            const n=Dev.input('qty-'+id,1,100);
            if(this.mode==='inject' && Dev.stable){
                const dest=document.getElementById('destination');
                Dev.inject(id,n,dest.value);
                note.textContent=dest.selectedOptions[0].text+' +'+n+' '+CARDS[id].name;
                this.render();
            }else if(this.mode==='edit'){
                const next=[...this.deck];
                if(sign>0)next.push(...Array(n).fill(id));
                else for(let i=0;i<n;i++){
                    const at=next.lastIndexOf(id);
                    if(at<0)throw Error('卡牌不足，本次未移除');
                    next.splice(at,1);
                }
                this.update(next);
            }
        }catch(err){note.textContent=err.message;}
    },
    close(){
        document.getElementById('deck-modal').classList.remove('browsing');
        document.getElementById('library-tools').innerHTML='';
        document.getElementById('library-tools').oninput=null;
        this.mode=null;
    }
};
window.Library=Library;