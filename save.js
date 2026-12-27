// V0.7 单槽探索存档。仅持久化稳定数据，静态配置与卡牌函数由当前版本重建。
(() => {
    const SLOT = 'code-dungeon.adventure', HISTORY = 'code-dungeon.history';
    const VERSION = 1;
    const el = id => document.getElementById(id);
    const map = GameMap.state;
    let run = null, previous = null, timer = null, toastTimer;
    const fields = ['floorIndex','playerPos','gold','keys','keys_blue','keys_red','restUsed',
        'bossDefeated','totalCollectedKeys','defeatedEnemies','floorBoughtItems','floorSnapshot'];
    const number = n => Number.isSafeInteger(n) && n >= 0;
    const object = o => !!o && typeof o === 'object' && !Array.isArray(o);
    const validId = id => typeof id === 'string' && /^[a-z0-9-]{1,80}$/.test(id);
    const card = id => typeof id === 'string' && CARDS[id]?.id === id;
    const check = ok => { if (!ok) throw Error('存档数据损坏'); };
    const project = source => Object.fromEntries(fields.map(k=>[k,source[k]]));
    const time = ms => new Date(ms).toLocaleString('zh-CN',{hour12:false});
    const duration = ms => Math.floor(ms/3600000)+'时 '+Math.floor(ms/60000)%60+'分 '+Math.floor(ms/1000)%60+'秒';

    function notice(text, failed=false) {
        const box = el('save-notice');
        clearTimeout(toastTimer);
        box.textContent = text;
        box.className = failed ? 'failure' : '';
        toastTimer = setTimeout(()=>box.textContent='',failed ? 5500 : 1400);
    }

    function historyData() {
        const raw = localStorage.getItem(HISTORY);
        if (raw === null) return {version:VERSION,total:0,records:[]};
        const h = JSON.parse(raw);
        check(h.version === VERSION && number(h.total) && Array.isArray(h.records)
            && h.records.length === Math.min(10,h.total));
        for (const r of h.records) {
            check(validId(r.id) && [r.date,r.elapsed,r.hp,r.gold,r.cards,r.kills,r.keys].every(number));
        }
        return h;
    }

    function validateStats(data,index) {
        check(object(data) && number(data.hp) && data.hp > 0 && data.hp <= Game.CONFIG.PLAYER_MAX_HP);
        check([data.gold,data.totalCollectedKeys,data.defeatedEnemies].every(number));
        check(Array.isArray(data.permanentDeck) && data.permanentDeck.length >= 5 && data.permanentDeck.every(card));
        check(object(data.floorBoughtItems));
        for (const [floor,items] of Object.entries(data.floorBoughtItems)) {
            check(/^[0-3]$/.test(floor) && +floor <= index && object(items));
            check(Object.keys(items).every(k=>Object.hasOwn(SHOP_ITEMS,k) && items[k] === true));
        }
    }

    // 每格一位，1 代表已清除，或机关已触发。机关门由配对机关恢复。
    function decode(d) {
        check(object(d) && validId(d.id) && number(d.elapsed) && number(d.savedAt));
        check(d.savedAt <= 8640000000000000);
        check(number(d.floorIndex) && d.floorIndex < 4 && d.maxHp === Game.CONFIG.PLAYER_MAX_HP);
        check(['map','complete','defeat'].includes(d.phase));
        validateStats(d,d.floorIndex);
        validateStats(d.floorSnapshot,d.floorIndex);
        check([d.keys,d.keys_blue,d.keys_red].every(number) && typeof d.restUsed === 'boolean');
        const def = FLOOR_MAPS['floor_'+(d.floorIndex+1)];
        const tiles = GameMap.buildTiles(def), all = tiles.flat();
        check(typeof d.flags === 'string' && d.flags.length === all.length && /^[01]+$/.test(d.flags));
        let boss = false, kills = 0, exited = false;
        const counts = {};
        all.forEach((t,i)=>{
            if (d.flags[i] === '0') return;
            if (t.type === 'trap') { t.data.activated = true; return; }
            check(['monster','door_blue','door_red','chest','card_chest','event','exit',
                'key_yellow','key_blue','key_red'].includes(t.type));
            counts[t.type] = (counts[t.type] || 0)+1;
            t.cleared = true;
            if (t.type === 'monster') {
                kills += t.data.enemyIds.length;
                if (t.data.enemyIds.includes(def.bossEnemyId)) boss = true;
            }
            if (t.type === 'exit') exited = true;
            if (['monster','door_blue','door_red'].includes(t.type)) t.type='floor';
        });
        const {key_yellow:y=0,key_blue:b=0,key_red:r=0,door_blue:B=0,door_red:R=0} = counts;
        check(d.keys === y-(exited?def.exitKeysRequired:0) && d.keys_blue === b-B && d.keys_red === r-R);
        check(d.totalCollectedKeys === d.floorSnapshot.totalCollectedKeys+y+b+r);
        check(d.defeatedEnemies === d.floorSnapshot.defeatedEnemies+kills && d.bossDefeated === boss);
        check(exited === (d.phase==='complete') && !(exited && d.floorIndex===3));
        for (const {trapPos:[a,c],doorPos:[x,z]} of def.trapPairs || []) {
            tiles[x][z].data.open = tiles[a][c].data.activated;
        }
        check(object(d.choices));
        for (const [i,ids] of Object.entries(d.choices)) {
            check(['event','card_chest'].includes(all[i]?.type) && Array.isArray(ids)
                && ids.length===3 && new Set(ids).size===3 && ids.every(card));
            all[i].choices = ids.map(getCardInstance);
        }
        const {row,col} = d.playerPos;
        check(number(row) && number(col));
        const at = tiles[row]?.[col];
        check(at && !['wall','monster','door_blue','door_red'].includes(at.type)
            && (at.type!=='trap_door' || at.data.open) && (at.type==='exit')===exited);
        return tiles;
    }

    function inspect() {
        let raw;
        try { raw = localStorage.getItem(SLOT); }
        catch { return {error:'浏览器禁止本地存储，无法读取或保存'}; }
        if (raw === null) return {raw,error:'暂无冒险存档'};
        try {
            const d = JSON.parse(raw);
            check(object(d) && number(d.version));
            if (d.version !== VERSION) return {raw,error:'存档版本不兼容，请开始新冒险'};
            const tiles = decode(d);
            // 历史先提交。若清除当前槽时意外中断，不能再次加载已通关的冒险。
            let finished = false;
            try { finished = historyData().records.some(r=>r.id===d.id); } catch { /* 历史独立 */ }
            if (finished) return {raw,error:'本次冒险已通关'};
            return {raw,d,tiles};
        } catch { return {raw,error:'冒险存档损坏，无法继续'}; }
    }

    function menu() {
        const {error,d} = inspect();
        el('continue-btn').disabled = !d;
        el('save-summary').textContent = error || [
            '第 '+(d.floorIndex+1)+' 层 · '+FLOOR_MAPS['floor_'+(d.floorIndex+1)].name,
            d.phase==='defeat'?'战败 · 入层生命 '+d.floorSnapshot.hp+'/'+d.maxHp:'生命 '+d.hp+'/'+d.maxHp,
            d.gold+' 金币',d.permanentDeck.length+' 张牌'
        ].join(' · ')+'\n保存于 '+time(d.savedAt);
    }

    function stop() {
        clearTimeout(timer);
        timer = null;
        run = null;
        previous = null;
    }

    function activate(id,elapsed,raw) {
        stop();
        previous = raw;
        run = {id,elapsed,since:Date.now()};
        Game.battleId = null;
        Game.state.fromMap = false;
    }

    function begin() {
        Dev.exit();
        const {raw} = inspect();
        if (raw != null && !confirm('已有冒险进度。开始新冒险将覆盖当前存档，确定继续？')) return false;
        activate(Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),0,raw);
        return true;
    }

    function resume() {
        Dev.exit();
        const {d,tiles,raw,error} = inspect();
        if (!d) { menu(); notice(error,true); return; }
        activate(d.id,d.elapsed,raw);
        Object.assign(Game.state,{gameMode:'explore',permanentDeck:d.permanentDeck,
            player:{hp:d.hp,maxHp:d.maxHp,shield:0,energy:0,maxEnergy:Game.CONFIG.PLAYER_ENERGY}});
        map.floorIndex = d.floorIndex;
        map.floorBoughtItems = d.floorBoughtItems;
        GameMap.loadFloor(d.floorIndex);
        Object.assign(map,project(d),{tiles,active:true,exploreLog:[]});
        GameMap.bindKeys();
        GameMap.bindResize();
        Game.showScreen('map-screen');
        GameMap.renderMap();
        GameMap.renderExploreHUD();
        GameMap.addLog('system','已恢复冒险进度');
        if (d.phase==='map') Guide.start('map');
        if (d.phase==='complete') GameMap.showFloorComplete();
        if (d.phase==='defeat') Game.showDefeat();
    }

    function elapsed() { return run.elapsed + Math.max(0,Date.now()-run.since); }

    function write(phase='map',message='已自动保存') {
        clearTimeout(timer);
        timer = null;
        if (Dev.active || !run || !map.active || Game.state.gameMode!=='explore' || map.battlePending) return false;
        try {
            const all = map.tiles.flat(), choices = {};
            all.forEach((t,i)=>{ if (t.choices && !t.cleared) choices[i]=t.choices.map(c=>c.id); });
            const d = {...project(map),version:VERSION,id:run.id,elapsed:elapsed(),savedAt:Date.now(),phase,
                hp:Game.state.player.hp,maxHp:Game.state.player.maxHp,permanentDeck:Game.state.permanentDeck,
                flags:all.map(t=>t.cleared || t.data?.activated ? '1':'0').join(''),choices};
            decode(d);
            return commit(d,message);
        } catch { notice('保存失败，请检查浏览器存储权限或可用空间',true); return false; }
    }

    function commit(d,message) {
        if (localStorage.getItem(SLOT)!==previous) {
            notice('保存失败，存档已在其他窗口改变，请返回主菜单重新读取',true);
            return false;
        }
        const raw = JSON.stringify(d);
        localStorage.setItem(SLOT,raw);
        previous = raw;
        if (message) notice(message);
        else el('save-notice').textContent = '';
        return true;
    }

    function move() {
        if (!run) return;
        clearTimeout(timer);
        timer = setTimeout(()=>write(),320);
    }

    function defeat() {
        if (!run || !map.battlePending) return;
        try {
            const d=JSON.parse(previous);
            check(d.id===run.id);
            commit({...d,phase:'defeat',elapsed:elapsed(),savedAt:Date.now()},'已保存战败进度');
        } catch { notice('保存失败，战败进度未写入',true); }
    }

    function leave() {
        if (!confirm(run ? '保存本次冒险并返回主菜单？' : '退出调试？调试进度不会保存。')) return;
        if (run && !write('map','冒险已保存') && !confirm('保存失败。仍要放弃未保存的进度并退出吗？')) return;
        Game.backToMenu();
    }

    function stats(r) {
        return '<span>耗时 '+duration(r.elapsed)+'</span><span>生命 '+r.hp+'</span><span>金币 '+r.gold+
            '</span><span>卡组 '+r.cards+' 张</span><span>击败 '+r.kills+' 只</span><span>钥匙 '+r.keys+' 把</span>';
    }

    function finish() {
        clearTimeout(timer);
        const r = {id:run?.id,date:Date.now(),elapsed:run?elapsed():0,hp:Game.state.player.hp,
            gold:map.gold,cards:Game.state.permanentDeck.length,kills:map.defeatedEnemies,keys:map.totalCollectedKeys};
        let label = '调试通关 · 不计入记录';
        if (run && !Dev.active) {
            try {
                if (localStorage.getItem(SLOT)!==previous) throw Error();
                const h = historyData();
                if (!h.records.some(entry=>entry.id===run.id)) {
                    h.total++;
                    h.records = [r,...h.records].slice(0,10);
                    localStorage.setItem(HISTORY,JSON.stringify(h));
                }
                label = '第 '+h.total+' 次通关 · 已记入冒险记录';
                try { localStorage.removeItem(SLOT); }
                catch { label += ' · 未能清理旧存档'; }
            } catch {
                label = '通关记录保存失败，请检查存储、历史记录或其他窗口';
                notice(label,true);
            }
        }
        el('result-desc').innerHTML = label+'<span class="run-stats">'+stats(r)+'</span>';
        stop();
    }

    function showHistory() {
        const list = el('history-list');
        try {
            const h = historyData();
            el('history-title').textContent = '冒险记录 · 通关 '+h.total+' 次';
            list.innerHTML = h.records.map((r,i)=>'<article>第 '+(h.total-i)+' 次 · '+time(r.date)+
                '<div class="run-stats">'+stats(r)+'</div></article>').join('') || '还没有正式通关记录。';
            el('clear-history').disabled = !h.total;
        } catch {
            el('history-title').textContent = '冒险记录';
            list.textContent = '记录损坏、版本不兼容或本地存储不可用';
            el('clear-history').disabled = false;
        }
        el('history-modal').classList.add('active');
    }

    function clearHistory() {
        if (!confirm('确定清空所有通关记录和累计次数？当前冒险不受影响。')) return;
        try {
            const current = inspect();
            if (current.error==='本次冒险已通关') localStorage.removeItem(SLOT);
            localStorage.removeItem(HISTORY);
            showHistory();
        } catch { notice('清空失败，浏览器存储不可用',true); }
    }

    function flush() { if (timer!==null) write(); }
    window.addEventListener('pagehide',flush);
    document.addEventListener('visibilitychange',()=>{ if (document.hidden) flush(); });
    window.addEventListener('storage',()=>{ if (Game.state.screen==='menu') menu(); });
    document.addEventListener('DOMContentLoaded',menu);
    window.Save = {begin,resume,move,write,leave,menu,finish,showHistory,clearHistory,stop,defeat,
        get active(){return !!run;}};
})();

