// node design_v04.js [1..4] [状态上限]。仅检查道路，假定遭遇战可以取胜。
'use strict';
global.window = global;
require('./enemies.js');
require('./map.js');

const limit = Math.min(400000, Number(process.argv[3] ?? 400000));
const count = n => {
    let total = 0;
    for (; n; n &= n - 1) total++;
    return total;
};

function verify(f, number) {
    const deadline = Date.now() + 3000;
    const { rows, cols: w, asciiMap: map, trapPairs: pairs = [] } = f;
    const problems = [];
    const check = (ok, msg) => { if (!ok) problems.push(msg); };
    if (rows !== [15,19,21,15][number-1] || rows !== w || map.length !== rows ||
        map.some(row => row.length !== w || /[^#.PMEZKkrBDCAXNRST!]/.test(row)))
        throw Error('地图尺寸或符号错误');
    const s = map.join('');
    const positions = Array.from(s, (_,i) => i);
    const find = chars => positions.filter(i => chars.includes(s[i]));
    const at = ([r,c]) => r*w+c;
    const label = i => s[i] + '(' + Math.floor(i/w) + ',' + i%w + ')';
    const one = ch => {
        if (find(ch).length !== 1) throw Error(ch+' 必须唯一');
        return s.indexOf(ch);
    };
    const start = one('P'), exit = one('X');
    const tiles = GameMap.buildTiles(f).flat();
    check(find('A').length === (number < 4 ? 1 : 0) &&
        find('A').every(i => tiles[i].type === 'card_chest'), '选牌宝箱配置异常');
    const boss = positions.filter(i => tiles[i].data?.enemyIds?.includes('abyssal_lord'));
    check(number === 4 ? boss.length === 1 && s[boss[0]] === 'Z' : !boss.length, 'Boss标记或数量异常');
    for (const i of find('MEZ')) {
        const ids = tiles[i].data?.enemyIds;
        check(tiles[i].type === 'monster' && tiles[i].data?.isElite === (s[i]==='E'), '怪物类型错误 '+label(i));
        check(ids?.length && ids.every(id => ENEMIES[id] && !!ENEMIES[id].isElite === (s[i]==='E')), '敌人配置错误 '+label(i));
    }
    check(find('K').length === f.exitKeysRequired && f.exitKeysRequired === [2,2,3,0][number-1], '黄钥匙数量错误');
    const eliteChest = f.eliteChest ? at(f.eliteChest) : -1;
    const bits = new Int32Array(s.length);
    const tracked = find('KkrBDMEZS');
    if (eliteChest >= 0) tracked.push(eliteChest);
    if (tracked.length > 24) throw Error('未验证：状态位超限');
    tracked.forEach((i,k) => bits[i] = 1 << k);
    const mask = chars => find(chars).reduce((v,i) => v | bits[i],0);
    const fights = mask('MEZ'), elite = mask('E'), yellow = mask('K');
    const neighbors = positions.map(i => [i-w,i+w,i-1,i+1].filter(j =>
        s[j] && s[j] !== '#' && Math.abs(i%w-j%w)<=1));
    const controls = new Map();
    check(new Set(pairs.map(p=>p.doorId)).size === pairs.length, '重复的机关门编号');
    check(find('S').length === pairs.length && find('T').length === pairs.length &&
        pairs.length === (number===3 ? 2 : 0) && new Set(pairs.map(p=>p.trapId)).size === pairs.length,'机关数量或编号异常');
    for (const pair of pairs) {
        const a=at(pair.trapPos), b=at(pair.doorPos);
        if (s[a]!=='S' || s[b]!=='T' || controls.has(b) || [...controls.values()].includes(bits[a]))
            throw Error('机关配对错误');
        controls.set(b,bits[a]);
    }
    // 固定其余条件，检查全开放时是否仍可绕门，以及机关门本身的距离收益。
    function distances(from, blocked) {
        const d = new Map([[from,0]]), queue=[from];
        for (const i of queue) for (const j of neighbors[i]) {
            if (j===exit || blocked.has(j) || d.has(j)) continue;
            d.set(j,d.get(i)+1);
            queue.push(j);
        }
        return d;
    }
    for (const [door,key,num] of [['B','k',number<4?1:0],['D','r',number===3?1:0]]) {
        check(find(door).length===num && find(key).length===num,door+' 门钥匙不匹配');
        if (!num) continue;
        const closed = distances(start,new Set(find(door)));
        const targets = door==='B' ? find('A') : [...find('E'),eliteChest];
        check(targets.length===(door==='B'?1:2) && targets.every(i=>i>=0 && !closed.has(i)),door+' 奖励缺失或可绕过');
        check(closed.has(s.indexOf(key)),key+' 被锁在门后');
    }
    if (number===2 || number===3) {
        check(find('E').length===1 && s[eliteChest]==='C' && !distances(start,new Set(find('E'))).has(eliteChest),'精英未守住宝箱');
    }
    for (const pair of pairs) {
        if (!pair.target) { problems.push(pair.trapId+' 缺少捷径终点'); continue; }
        const a=at(pair.trapPos), b=at(pair.doorPos), goal=at(pair.target);
        check('NC'.includes(s[goal]), '捷径终点不是商人或宝箱');
        const closed = new Set(find('TBD'));
        const before=distances(a,closed).get(goal);
        closed.delete(b);
        const after=distances(a,closed).get(goal);
        console.log(pair.trapId,label(a),'→',label(goal),before,'→',after);
        check(Number.isFinite(before) && before-after>=6,'捷径不足6步 '+pair.trapId);
    }

    // 每层每种彩门限一扇。已拾取位减已开门位即库存。机关位同时表示配对门已开启。
    const blue=mask('kB'), red=mask('rD'), keyB=mask('k'), keyD=mask('r');
    const queue=[start], seen=new Set(queue), reached=new Set([start]);
    const stride=s.length;
    let best=Infinity, normal=Infinity, danger=Infinity, mandatory=fights, steps=0, edge=1;
    for (let head=0; head<queue.length; head++) {
        if (!(seen.size<=limit) || (head%512===0 && Date.now()>deadline)) throw Error('未验证：达到状态或时间上限');
        if (head===edge) { steps++; edge=queue.length; }
        const code=queue[head], pos=code%stride, m=Math.floor(code/stride);
        for (const j of neighbors[pos]) {
            const ch=s[j];
            if ((ch==='B' && !(m&bits[j]) && (!keyB || (m&blue)!==keyB)) ||
                (ch==='D' && !(m&bits[j]) && (!keyD || (m&red)!==keyD)) ||
                (ch==='T' && !(m&controls.get(j)))) continue;
            if (j===exit) {
                if (count(m&yellow)<f.exitKeysRequired) continue;
                // 先取交集，避免出口的逻辑锁掩盖物理绕行。
                mandatory &= m;
                if (number===4 && !(m&bits[boss[0]])) continue;
                best=Math.min(best,count(m&fights));
                if (!(m&elite)) normal=Math.min(normal,steps+1);
                if ((m&elite) && (m&bits[eliteChest])) danger=Math.min(danger,steps+1);
                continue;
            }
            const next=(m|bits[j])*stride+j;
            if (!seen.has(next)) { seen.add(next); queue.push(next); reached.add(j); }
        }
    }
    if (Date.now()>deadline) throw Error('未验证：达到时间上限');
    const missing=positions.filter(i=>s[i]!=='#' && i!==exit && !reached.has(i));
    check(!missing.length,'不可达 '+missing.map(label));
    check(Number.isFinite(best) && best>=[1,2,3,2][number-1],'必要战斗不足或无法通关');
    check(Number.isFinite(normal) && (!elite || Number.isFinite(danger)), '普通或精英路线不可通关');
    if (number===4) check((mandatory&bits[boss[0]]) && (mandatory&mask('M')),'结构可绕过Boss或守卫');
    console.log(f.name,'状态',seen.size,'最少战斗',best,'普通步数',normal,'精英含宝箱步数',elite?danger:'-', '必经',tracked.filter(i=>mandatory&bits[i]).map(label));
    if (problems.length) throw Error(problems.join('；'));
}
for (const n of process.argv[2] ? [Number(process.argv[2])] : [1,2,3,4]) {
    try { verify(FLOOR_MAPS['floor_'+n],n); console.log(n,'PASS'); }
    catch (err) { console.error(n,err.message); process.exitCode=1; }
}
