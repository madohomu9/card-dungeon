// 只处理表现层。地图坐标、交互和战斗状态仍由 GameMap / Game 管理。
const Art = {
    img(path, label, cls = '') {
        return `<img class="pixel ${cls}" src="assets/${path}.png" alt="${label}" draggable="false" onerror="this.replaceWith(document.createTextNode(this.alt))">`;
    },

    theme(id, floor) {
        const screen = document.getElementById(id);
        screen.dataset.floor = floor;
        screen.style.setProperty('--scene', 'url("assets/backgrounds/floor' + floor + '.png")');
    },

    // 同一帧的多次受击合并显示，动画不持有战斗回调。
    cues: new Map(),
    cue(unit, action, value = 1) {
        const id = unit === Game.state.player ? 'adventurer' : 'unit-' + Game.state.enemies.indexOf(unit);
        const cue = this.cues.get(id) || {};
        cue[action] = (cue[action] || 0) + value;
        this.cues.set(id, cue);
    },
    impact(unit, damage, blocked, effect='hurt') {
        if (damage) this.cue(unit,effect,damage);
        if (blocked) this.cue(unit,'block',blocked);
        if (!unit.hp) this.cue(unit,'fallen');
    },
    flush() {
        for (const [id, fx] of this.cues) {
            const slot = document.getElementById(id);
            const sprite = slot?.querySelector('.figure');
            if (!sprite) continue;
            if (fx.attack) sprite.animate([{transform:'translateX(0)'},{transform:'translateX('+
                (id==='adventurer'?12:-12)+'%)'},{transform:'translateX(0)'}],190);
            if (fx.guard || fx.heal) slot.querySelector('.vitals')?.animate([
                {boxShadow:'0 0 12px '+(fx.heal?'#83ff96':'#72d9ff')},{boxShadow:'none'}
            ],240);
            if (fx.fallen) slot.animate([{opacity:1},{opacity:0}],250);
            if (fx.hurt || fx.block || fx.poison || fx.bleed) sprite.animate([
                {filter:fx.block?'drop-shadow(0 0 15px #70ceff) brightness(2)':'brightness(3)'},
                {filter:'brightness(1)'}],260);
            const lines = [
                ['poison','中毒 −'],['bleed','流血 −'],['hurt','−'],['block','抵挡 '],['heal','+'],['guard','护盾 +']
            ].filter(([key])=>fx[key]).map(([key,prefix])=>'<span class="'+key+'">'+prefix+fx[key]+'</span>');
            if (lines.length) {
                const note = document.createElement('div');
                note.className = 'float-text';
                note.innerHTML = lines.join('<br>');
                sprite.appendChild(note);
                setTimeout(()=>note.remove(),780);
            }
        }
        this.cues.clear();
    },

    card(card, className = '', attrs = '') {
        const tone = card.tone || (card.id === 'heal' ? 'medicine' : card.type === 'attack' ? 'blade' :
            card.id === 'counter_attack' ? 'arcane' : 'armor');
        return `<button type="button" class="face ${tone} ${className}" ${attrs}>
            <span class="face-name"><b>${card.cost}</b>${card.name}</span>
            ${this.img('cards/'+card.id,card.name,'print')}
            <span class="face-desc">${card.description}</span></button>`;
    },
    // 动画只操作副本；原手牌和费用仍由 Game.playCard 同步结算。
    fly(source, discard = false) {
        if (!source?.getBoundingClientRect) return;
        const rect = source.getBoundingClientRect();
        const hand=source.parentElement.getBoundingClientRect();
        if(rect.right<=hand.left || rect.left>=hand.right)return;
        const copy = source.cloneNode(true);
        copy.removeAttribute('onclick');
        copy.disabled = true;
        copy.classList.add('flying');
        Object.assign(copy.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px'});
        document.body.appendChild(copy);
        const dest = discard ? 'translate('+ (window.innerWidth-rect.left-110) +'px,0) scale(.15)' : 'translateY(-95px) scale(.86)';
        copy.animate([{opacity:.95},{opacity:0,transform:dest}],240);
        setTimeout(()=>copy.remove(),255);
    },

    descriptions: {
        key_yellow: '黄钥匙 · 集齐后解锁出口', key_blue: '蓝钥匙 · 打开选牌房', key_red: '红钥匙 · 打开精英房',
        door_blue: '蓝门 · 消耗一把蓝钥匙', door_red: '红门 · 消耗一把红钥匙',
        chest: '金币宝箱 · 获得 20 金币', card_chest: '卡牌宝箱 · 选取一张或跳过', spent: '已开启的宝箱',
        merchant: '旅行商人 · 药水、购牌和移除卡牌', rest: '营火 · 一次性恢复 15 生命', cold: '已休息',
        event: '流浪炼金师 · 购买药剂或交换知识', altar: '神秘祭坛 · 用生命或金币换取卡牌',
        trap: '机关 · 踩下打开捷径', active: '已启动的机关', gate: '机关门 · 寻找对应机关', open: '机关门已开启 · 可以通过',
        exit: '楼层出口 · 集齐黄钥匙后离开', seal: '王座封印 · 击败深渊领主后离开'
    },

    // 放在网格外，连续移动重绘网格时保留拾取提示。
    pickup(grid,pos,text) {
        const container=grid.parentElement;
        if(!container || !text)return;
        const cell=grid.clientWidth/GameMap.state.cols;
        const note=document.createElement('span');
        note.className='loot-note';
        note.textContent=text;
        note.style.left=(grid.offsetLeft+(pos.col+.5)*cell)+'px';
        note.style.top=(grid.offsetTop+pos.row*cell-18)+'px';
        container.appendChild(note);
        setTimeout(()=>note.remove(),800);
    },

    // 用固定散列选择砖块变体，移动和窗口缩放不会改变装饰。
    tile(div, tile, r, c, state, delta) {
        const floor = state.floorIndex + 1, wall = tile.type === 'wall';
        const hash = ((r+19)*337 + (c+7)*79 + r*c*17 + c*c*31) % 997;
        const carpet = !wall && ((floor === 2 && r === 9) || (floor === 4 && c === 7 && r >= 6));
        const base = carpet ? 'runner' : floor + '-' + (wall ? 'wall' : 'path') + (hash%4);
        div.style.backgroundImage = 'url("assets/tiles/' + base + '.png")';
        if (carpet) {
            div.classList.add('runner');
            // 让相邻三格共用一幅纹理，横向走廊旋转饰边方向。
            div.style.setProperty('--rug-offset', ((floor===2 ? c : r)%3)*50+'%');
        }
        if (wall) {
            if (state.tiles[r+1]?.[c]?.type !== 'wall') div.classList.add('ledge');
            if (r && state.tiles[r+1]?.[c]?.type === 'floor' && hash % 6 === 0)
                div.innerHTML = this.img('items/' + (floor===3?'crystal':'torch'), '', 'sconce');
            if (floor===4 && r===8 && (c===5 || c===9)) div.innerHTML = this.img('ui/crown','', 'regalia');
            return;
        }
        if (r===state.playerPos.row && c===state.playerPos.col) {
            div.classList.add('hero');
            if(delta?.[0])this.left=delta[0]>0;
            if(this.left)div.classList.add('left');
            div.innerHTML = '<span class="walker">'+this.img('characters/knight','我','pawn')+'</span>';
            if (delta) {
                div.style.setProperty('--dx', delta[0]*100+'%');
                div.style.setProperty('--dy', delta[1]*100+'%');
                div.classList.add('moving');
            }
            return;
        }
        if (tile.type === 'monster') {
            const ids = tile.data.enemyIds, boss = GameMap.battleReward(tile).boss;
            div.classList.add(boss?'overlord':tile.data.isElite?'elite':'foe');
            div.innerHTML = this.img('enemies/'+ids[0],ENEMIES[ids[0]].name[0],'pawn');
            if (boss) div.innerHTML += this.img('ui/crown','王','crest');
            else if (ids.length>1 || tile.data.isElite) div.innerHTML += '<b>'+(tile.data.isElite?'精':ids.length)+'</b>';
            div.title = ids.map(id=>ENEMIES[id].name).join(' + ');
            div.onmouseenter = () => GameMap.showMonsterPreview(tile);
        } else {
            let key = tile.type;
            if (tile.cleared) key = ['chest','card_chest'].includes(key) ? 'spent' : '';
            if (key==='exit' && floor===4) key = state.bossDefeated ? 'open' : 'seal';
            if (key==='rest' && state.restUsed) key='cold';
            if (key==='event' && floor===3) key='altar';
            if (key==='trap' && tile.data.activated) key='active';
            if (key==='trap_door') key=tile.data.open?'open':'gate';
            if (!this.descriptions[key]) return;
            const path = key==='merchant'?'characters/merchant':'items/'+key;
            div.title = floor===4 && tile.type==='exit' && state.bossDefeated ?
                '王座封印已解除 · 前往出口通关' : this.descriptions[key];
            div.classList.add('object', 'obj-'+key);
            div.innerHTML = this.img(path,div.title.slice(0,2),'pawn');
            div.onmouseenter = () => {
                const info = document.getElementById('monster-preview');
                info.innerHTML = this.img(path,div.title.slice(0,2),'portrait') + div.title;
                info.style.display = 'block';
            };
        }
        div.onmouseleave = () => GameMap.hideMonsterPreview();
    }
};
window.Art = Art;

