/**
 * game.js - 游戏核心逻辑
 * 包含：状态管理、玩家系统、怪物系统、卡牌系统、战斗循环、UI渲染
 */

// ============================================================
// 游戏主对象
// ============================================================
const Game = {
    // ---------- 游戏配置 ----------
    CONFIG: {
        PLAYER_MAX_HP: 50,      // 玩家最大生命
        PLAYER_ENERGY: 3,       // 每回合能量
        HAND_SIZE: 5,           // 每回合抽牌数
        MAX_FLOOR: 8            // 最大层数
    },

    // ---------- 游戏状态 ----------
    state: {
        screen: 'menu',         // 当前界面：menu | help | battle | result | reward | map
        turn: 0,                // 当前回合数
        floor: 0,               // 当前层数（0-7，连续战斗模式的层数）
        player: null,           // 玩家数据
        enemies: [],            // 怪物列表
        drawPile: [],           // 抽牌堆（当前战斗）
        hand: [],               // 手牌
        discardPile: [],        // 弃牌堆
        exhaustPile: [],        // 仅本场移出循环
        selectedEnemyIndex: 0,  // 当前选中的怪物索引
        isPlayerTurn: true,     // 是否是玩家回合
        battleEnded: false,     // 战斗是否已结束（防止结束后继续出牌/回合）
        permanentDeck: [],      // 永久卡组（整个冒险过程累积的卡牌 ID 数组）
        rewardCards: [],        // 当前可选择的奖励卡牌
        rewardLocked: false,    // 奖励是否已选择/跳过（防止重复点击）
        fromMap: false,         // 是否从地图探索模式进入的战斗
        gameMode: 'menu',       // menu | explore | battle | debug
        battleLog: []           // 战斗日志
    },

    // ============================================================
    // 屏幕切换
    // ============================================================
    showScreen(screenId) {
        // 隐藏所有屏幕
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        // 显示目标屏幕
        const target = document.getElementById(screenId);
        if (target) target.classList.add('active');
        this.state.screen = screenId.replace('-screen', '');
        if (this.state.screen==='result') document.getElementById('restart-floor-btn').style.display = '';
        if (this.state.screen==='menu') Save.menu();
    },

    backToMenu() {
        if (this.state.screen==='battle' && !confirm(Save.active
            ? '退出战斗？继续冒险时将读取最近一次成功保存的进度。'
            : '确定退出？当前战斗进度不会保存。')) return;
        if (this.state.screen==='result' && !confirm('确定返回主菜单？')) return;
        Dev.exit();
        GameMap.state.active = false;
        Save.stop();
        this.battleId = null;
        this.showScreen('menu-screen');
    },

    showHelp() {
        document.getElementById('sample-deck').innerHTML = ['strike','defend','heavy_strike']
            .map(id=>Art.card(CARDS[id],'','disabled')).join('');
        this.showScreen('help-screen');
    },

    // ============================================================
    // 新游戏初始化
    // ============================================================
    startNewGame() {
        Dev.exit();
        Save.stop();
        GameMap.state.active = false;
        // 重置永久卡组为起始卡组
        this.state.permanentDeck = [...CARDS.starter_deck];
        this.state.floor = 0;
        this.state.fromMap = false;  // 连续战斗模式明确置 false
        this.state.gameMode = 'battle';  // 显式标记为连续战斗模式
        this.startBattle();
    },

    nextFloor() {
        this.state.rewardLocked = false;
        this.state.fromMap = false;  // 连续战斗模式
        this.state.gameMode = 'battle';  // 连续战斗模式
        if (this.state.floor >= this.CONFIG.MAX_FLOOR - 1) {
            this.showFinalVictory();
            return;
        }
        this.state.floor++;
        this.startBattle(true);
    },

    restartBattle() {
        this.state.fromMap = false;
        this.state.gameMode = 'battle';  // 连续战斗模式
        this.startBattle();
    },

    // 防止旧战斗的延时回调进入新一局。
    battleDelay(action, ms) {
        const id = this.battleId;
        setTimeout(() => {
            if (id && this.battleId === id) action();
        }, ms);
    },

    startBattle(keepPlayerHp, enemyIds) {
        this.battleId = Symbol();
        this.nextPlayAt = 0;
        Art.cues.clear();
        // 初始化玩家（下一层时保留剩余生命）
        const maxHp=Dev.active?Dev.params.maxHp:this.CONFIG.PLAYER_MAX_HP;
        const energy=Dev.active?Dev.params.energy:this.CONFIG.PLAYER_ENERGY;
        const prevHp = (keepPlayerHp && this.state.player) ? this.state.player.hp : null;
        this.state.player = {
            maxHp, hp:prevHp!==null ? Math.max(prevHp,1) : maxHp,
            shield:0,energy,maxEnergy:energy
        };

        // 初始化怪物：有指定 ID 用指定，否则按 floor 取
        this.state.enemies = enemyIds
            ? enemyIds.map(id => createEnemyInstance(id)).filter(e => e !== null)
            : getWaveEnemies(this.state.floor);

        this.resetCombatStatus();
        // 从永久卡组复制并洗牌，生成当前战斗的抽牌堆
        this.state.drawPile = Dev.active && Dev.encounter
            ? Dev.encounter.order.map(getCardInstance) : buildBattleDeck(this.state.permanentDeck);
        this.state.hand = [];
        this.state.discardPile = [];

        // 重置回合与战斗结束标志
        this.state.turn = 0;
        this.state.selectedEnemyIndex = 0;
        this.state.battleEnded = false;
        this.state.rewardLocked = false;
        this.state.battleLog = [];

        // 切换到战斗界面并开始第一回合
        Art.theme('battle-screen', this.state.fromMap ? GameMap.state.floorIndex+1 : 1);
        this.showScreen('battle-screen');
        const floorLabel = this.state.fromMap ? GameMap.state.floorIndex + 1 : this.state.floor + 1;
        this.addLog('system', `进入第 ${floorLabel} 层！`);
        
        this.autoSelectEnemy();
        this.startPlayerTurn();
        if(this.state.fromMap) Guide.start("battle");
    },

    /**
     * 从地图探索模式进入战斗
     * @param {string[]} enemyIds 怪物 ID 数组
     */
    startBattleFromMap(enemyIds) {
        this.state.fromMap = true;
        // 地图模式下玩家数据由 GameMap.startExplore 初始化后保留在 Game.state.player
        this.startBattle(true, enemyIds);
    },

    // ============================================================
    // 回合管理
    // ============================================================

    /**
     * 开始玩家回合
     */
    startPlayerTurn() {
        this.setStatus(this.state.player,'counter',0);
        this.state.turn++;
        this.state.isPlayerTurn = true;

        // 重置能量，并清空上一回合残留的护盾
        // 护盾生命周期：玩家回合打出防御牌 → 怪物回合消耗护盾 → 下一玩家回合开始时清空剩余护盾
        this.state.player.energy = this.state.player.maxEnergy;
        this.state.player.shield = 0;

        // 抽牌
        this.drawCards(Dev.active?Dev.params.draw:this.CONFIG.HAND_SIZE);

        // 更新UI
        this.addLog('system', `── 回合 ${this.state.turn} ── 玩家行动`);
        this.renderBattle();
    },

    /**
     * 结束玩家回合
     */
    endPlayerTurn() {
        if(Guide.locked || document.querySelector('.deck-modal.active'))return;
        // 战斗已结束或不是玩家回合时，禁止继续
        if (this.state.battleEnded || !this.state.isPlayerTurn) return;
        this.state.isPlayerTurn = false;
        this.decay(this.state.player,'vulnerable');

        document.querySelectorAll('#hand-container .face').forEach(el=>Art.fly(el,true));
        // 将所有手牌弃掉
        while (this.state.hand.length > 0) {
            this.state.discardPile.push(this.state.hand.pop());
        }

        // 护盾保留！让怪物攻击时消耗。剩余护盾会在下一次 startPlayerTurn 时清空
        // 千万不要在这里清零，否则护盾白打了

        this.renderBattle();
        this.addLog('system', '── 怪物行动阶段 ──');

        // 延迟执行怪物回合，让玩家看到UI变化
        this.battleDelay(() => this.enemyTurn(), 600);
    },

    /**
     * 怪物回合
     */
    enemyTurn() {
        if (this.state.isPlayerTurn || this.checkBattleEnd()) return;
        const queue = this.state.enemies.filter(e => e.hp > 0);
        const poisoned = queue.some(e=>e.status.poison);
        for (const enemy of queue) this.tick(enemy,'poison');
        this.renderBattle();
        // 按顺序推进，最后一个行动者即使被状态击杀也能结束阶段。
        const next = () => {
            if (this.checkBattleEnd()) return;
            while (queue.length && !queue[0].hp) queue.shift();
            const enemy = queue.shift();
            if (!enemy) {
                this.advanceEnemyIntents();
                this.startPlayerTurn();
                return;
            }
            this.executeEnemyAction(enemy);
            if (!this.checkBattleEnd()) {
                this.decay(enemy,'vulnerable');
                this.battleDelay(next,400);
            }
            this.renderBattle();
        };
        if (this.checkBattleEnd()) return;
        if (poisoned) this.battleDelay(next,450);
        else next();
    },

    executeEnemyAction(enemy) {
        // 上轮防御保留至玩家行动结束。
        enemy.shield = 0;
        const intent = enemy.intent;
        if (!intent || !enemy.hp || !this.state.player.hp) return;
        if (intent.type === 'attack') this.tick(enemy,'bleed');
        if (!enemy.hp) return;

        // Boss 狂暴机制：血量不高于50%时攻击+3（只触发一次）
        let damageBonus = 0;
        if (enemy.isBoss && !enemy.enraged && enemy.hp <= enemy.maxHp * enemy.enrageThreshold) {
            enemy.enraged = true;
            damageBonus = enemy.enrageDamageBonus || 3;
            this.addLog('enemy', `${enemy.name} 进入狂暴状态！攻击力+${damageBonus}`);
        } else if (enemy.isBoss && enemy.enraged) {
            damageBonus = enemy.enrageDamageBonus || 3;
        }

        switch (intent.type) {
            case 'attack': {
                Art.cue(enemy,'attack');
                const times = intent.times || 1;
                const player = this.state.player;
                for (let i = 0; i < times && enemy.hp && player.hp; i++) {
                    this.hit(player,this.attackPower(enemy,player,intent.damage + damageBonus),enemy.name+'攻击');
                    if (player.hp && player.status.counter) {
                        const value = player.status.counter;
                        this.setStatus(player,'counter',0);
                        this.hit(enemy,value,'反击');
                    }
                }
                break;
            }
            case 'defend': {
                enemy.shield += intent.shield;
                Art.cue(enemy,'guard',intent.shield);
                this.addLog('enemy', `${enemy.name} 获得 ${intent.shield} 点护盾`);
                break;
            }
            default:
                break;
        }
    },

    /**
     * 推进所有怪物的意图（执行完当前意图后，指向下一个）
     */
    advanceEnemyIntents() {
        this.state.enemies.forEach(enemy => {
            if (enemy.hp <= 0) return;
            enemy.actionIndex = (enemy.actionIndex + 1) % enemy.actions.length;
            enemy.intent = enemy.actions[enemy.actionIndex];

        });
    },

    // ============================================================
    // 卡牌操作
    // ============================================================

    /**
     * 抽牌
     */
    drawCards(count) {
        for (let i = 0; i < count; i++) {
            // 抽牌堆空了，洗弃牌堆
            if (this.state.drawPile.length === 0) {
                if (this.state.discardPile.length === 0) {
                    this.addLog('system', '牌库已空！');
                    break;
                }
                this.state.drawPile = shuffleArray(this.state.discardPile);
                this.state.discardPile = [];
                this.addLog('system', '弃牌堆洗入抽牌堆');
            }
            const card = this.state.drawPile.pop();
            this.state.hand.push(card);
        }
    },

    /**
     * 打出卡牌
     */
    playCard(handIndex) {
        if(Guide.locked || document.querySelector('.deck-modal.active'))return;
        // 战斗已结束或不是玩家回合时禁止出牌
        if (this.state.battleEnded || !this.state.isPlayerTurn) return;
        
        const card = this.state.hand[handIndex];
        if (!card) return;

        if (card.canPlay && !card.canPlay(this.state.player)) {
            this.addLog('system','生命不足，无法使用'+card.name);
            return;
        }
        // 检查能量
        if (this.state.player.energy < card.cost) {
            this.addLog('system', `能量不足！需要 ${card.cost} 点能量`);
            return;
        }

        Art.fly(document.getElementById('hand-container').children[handIndex]);
        // 扣除能量
        this.state.player.energy -= card.cost;

        this.state.hand.splice(handIndex, 1);
        if (card.exhaust) this.state.exhaustPile.push(card);
        this.addLog('player', '打出「'+card.name+'」'+(card.exhaust?' · 消耗':''));
        card.play(this);
        if (!card.exhaust) this.state.discardPile.push(card);

        this.checkBattleEnd();
        this.renderBattle();
    },

    // ============================================================
    // 伤害与护盾系统
    // ============================================================

    statusInfo: {
        poison: ['中毒','敌方阶段开始时无视护盾扣血，随后减一层'],
        bleed: ['流血','每次攻击行动前无视护盾扣血，随后减一层'],
        vulnerable: ['易伤','受到直接攻击伤害增加50%，自身回合结束减一层'],
        strength: ['力量','本场战斗每段直接攻击增加等量伤害'],
        counter: ['反击','首次受击后反击所示伤害，下回合开始失效']
    },

    resetCombatStatus() {
        this.state.exhaustPile = [];
        for (const unit of [this.state.player,...this.state.enemies]) {
            unit.status = Object.fromEntries(Object.keys(this.statusInfo).map(k=>[k,0]));
        }
    },

    statusHTML(unit) {
        return Object.entries(unit.status).map(([id,n]) => {
            const [label,tip] = this.statusInfo[id];
            return n ? '<span class="condition" data-tip="'+label+' '+n+' · '+tip+'">'+Art.img('ui/'+id,label)+n+'</span>' : '';
        }).join('');
    },

    setStatus(unit,id,n) {
        const old = unit.status[id];
        if (!old && !n) return;
        unit.status[id] = n;
        this.addLog('system',(unit.name || '玩家')+' '+this.statusInfo[id][0]+' '+old+' → '+n);
    },

    stack(unit,id,n) {
        if (unit.hp) this.setStatus(unit,id,unit.status[id]+n);
    },

    decay(unit,id) {
        if (unit.status[id]) this.setStatus(unit,id,unit.status[id]-1);
    },

    tick(unit,id) {
        if (!unit.status[id]) return;
        this.hit(unit,unit.status[id],this.statusInfo[id][0],true,id);
        this.decay(unit,id);
    },

    attackPower(actor,target,base) {
        return Math.floor((base + actor.status.strength) * (target.status.vulnerable ? 1.5 : 1));
    },

    hit(unit,amount,source,bypass=false,effect='hurt') {
        const blocked = bypass ? 0 : Math.min(unit.shield,amount);
        unit.shield -= blocked;
        const actual = Math.min(unit.hp,amount-blocked);
        unit.hp -= actual;
        Art.impact(unit,actual,blocked,effect);
        const name = unit.name || '玩家';
        this.addLog('damage',source+' · '+name+' 生命 -'+actual+(blocked?'，护盾抵挡 '+blocked:''));
        if (!unit.hp && unit !== this.state.player) {
            this.addLog('system',name+' 被击败了！');
            if (unit === this.target()) this.autoSelectEnemy();
        }
        return {actual,dealt:actual+blocked};
    },

    target() {
        return this.state.enemies[this.state.selectedEnemyIndex];
    },

    dealDamageToEnemy(base,enemy=this.target()) {
        if (!enemy?.hp) return {actual:0,dealt:0};
        Art.cue(this.state.player,'attack');
        return this.hit(enemy,this.attackPower(this.state.player,enemy,base),'攻击');
    },

    gainShield(amount) {
        this.state.player.shield += amount;
        Art.cue(this.state.player,'guard',amount);
        this.addLog('player', `获得 ${amount} 点护盾`);
    },

    /**
     * 玩家恢复生命（不得超过最大值）
     */
    healPlayer(amount) {
        const player = this.state.player;
        const before = player.hp;
        player.hp = Math.min(player.maxHp, player.hp + amount);
        const actual = player.hp - before;
        if (actual > 0) {
            Art.cue(player,'heal',actual);
            this.addLog('player', `恢复 ${actual} 点生命`);
        } else {
            this.addLog('system', before === player.maxHp ? '生命值已满' : '恢复 0 点生命');
        }
    },

    /**
     * 对所有存活怪物造成伤害（横扫等群攻卡牌使用）
     */
    dealDamageToAllEnemies(damage) {
        for (const enemy of this.state.enemies) this.dealDamageToEnemy(damage,enemy);
    },

    autoSelectEnemy() {
        const aliveIndex = this.state.enemies.findIndex(e => e.hp > 0);
        this.state.selectedEnemyIndex = aliveIndex >= 0 ? aliveIndex : 0;
    },

    // ============================================================
    // 胜负判断
    // ============================================================
    checkBattleEnd() {
        if (this.state.battleEnded) return true;
        const lost = this.state.player.hp <= 0;
        if (!lost && this.state.enemies.some(e => e.hp > 0)) return false;
        this.state.battleEnded = true;
        if (lost && this.state.fromMap) Save.defeat();
        this.battleDelay(() => lost ? this.showDefeat() : this.showVictory(), 300);
        return true;
    },

    showVictory() {
        if(Dev.active && Dev.encounter?.solo)return Dev.result(false);
        this.state.battleEnded = true;

        // 地图探索模式 & 连续战斗模式：统一走"胜利 → 三选一卡牌奖励 → 下一步"
        // 生成 3 张奖励卡并显示奖励界面
        const reward = this.state.fromMap && GameMap.state.battlePending?.reward;
        this.state.rewardCards = generateRewardCards(3, reward?.premium);
        document.querySelector('.reward-title').textContent = reward
            ? (reward.premium ? '精英胜利 · 非初始牌三选一' : '战斗胜利 · 卡牌三选一') + ' · +' + reward.gold + ' 金币'
            : '战斗胜利！选择一张奖励卡牌';
        this.state.rewardLocked = false;
        this.showRewardScreen();
    },

    showDefeat() {
        if(Dev.active && Dev.encounter?.solo)return Dev.result(true);
        this.state.battleEnded = true;
        this.showScreen('result-screen');

        const resultScreen = document.getElementById('result-screen');
        resultScreen.classList.add('defeat');
        resultScreen.classList.remove('victory');

        document.getElementById('result-icon').innerHTML = Art.img('characters/knight','');
        document.getElementById('result-title').textContent = '战斗失败';

        const restartBtn = document.getElementById('restart-floor-btn');

        if (this.state.gameMode === 'explore' || Dev.active) {
            // 地图探索模式失败：重新挑战当前楼层地图
            document.getElementById('result-desc').textContent = '你倒在了地下城深处…… 重新挑战本层吧！';
            document.getElementById('next-floor-btn').style.display = 'none';
            if (restartBtn) {
                restartBtn.textContent = '重新挑战本层';
                restartBtn.onclick = () => {
                    this.state.fromMap = false;
                    GameMap.confirmRetry();  // 恢复当前楼层快照
                };
            }
        } else {
            // 连续战斗测试模式失败
            document.getElementById('result-desc').textContent = '你被怪物击败了…… 再接再厉！';
            document.getElementById('next-floor-btn').style.display = 'none';
            if (restartBtn) {
                restartBtn.textContent = '重新挑战本层';
                restartBtn.onclick = () => { if (confirm('确定重新挑战本场战斗？')) this.restartBattle(); };
            }
        }
        this.state.fromMap = false;
    },

    showFinalVictory() {
        document.getElementById('restart-floor-btn').onclick = () => { if (confirm('确定重新挑战本场战斗？')) this.restartBattle(); };
        this.showScreen('result-screen');

        const resultScreen = document.getElementById('result-screen');
        resultScreen.classList.add('victory');
        resultScreen.classList.remove('defeat');

        document.getElementById('result-icon').innerHTML = Art.img('ui/crown','');
        document.getElementById('result-title').textContent = '完美通关！';
        document.getElementById('result-desc').textContent = '你征服了整个卡牌地下城！所有怪物都被你击败了！';
        document.getElementById('next-floor-btn').style.display = 'none';
    },

    // ============================================================
    // 奖励系统
    // ============================================================

    /**
     * 渲染并显示奖励三选一界面
     */
    showRewardScreen() {
        document.getElementById('reward-skip-btn').disabled = false;
        document.querySelector('.reward-subtitle').textContent = '选择后该卡会永久加入你的卡组';
        this.showScreen('reward-screen');

        const container = document.getElementById('reward-cards-container');
        if (!container) return;

        container.innerHTML = this.state.rewardCards.map((card, idx) =>
            Art.card(card,'reward-card',`data-idx="${idx}" onclick="Game.chooseReward(${idx})"`)).join('');

        this.addLog('system', '选择一张奖励卡牌！');
    },

    /**
     * 将奖励加入永久卡组；状态说明只提示一次。
     */
    addPermanentCard(card) {
        this.state.permanentDeck.push(card.id);
        if (this.state.gameMode==='explore' && (card.exhaust ||
            Object.values(this.statusInfo).some(([name])=>card.description.includes(name)))) Guide.tip('status');
    },

    chooseReward(index) {
        // 防重复点击
        if (this.state.rewardLocked) return;
        this.state.rewardLocked = true;

        const card = this.state.rewardCards[index];
        if (!card) return;

        // 加入永久卡组
        this.addPermanentCard(card);
        if (this.state.fromMap) GameMap.settleBattle();
        this.addLog('player', `获得新卡：${card.name}（永久卡组: ${this.state.permanentDeck.length} 张）`);

        // 禁用所有奖励卡按钮
        document.querySelectorAll('.reward-card').forEach(el => {
            if (Number(el.dataset.idx) === index) el.classList.add('chosen');
            el.disabled = true;
            el.classList.add('disabled');
            el.style.pointerEvents = 'none';
        });
        document.getElementById('reward-skip-btn').disabled = true;
        document.querySelector('.reward-subtitle').textContent = '已加入卡组 · ' + card.name;
    },

    /**
     * 跳过奖励（不选择任何卡）
     */
    skipReward() {
        if (this.state.rewardLocked) return;
        this.state.rewardLocked = true;
        if (this.state.fromMap) GameMap.settleBattle();
        this.addLog('system', '跳过奖励');
        document.getElementById('reward-skip-btn').disabled = true;
        document.querySelector('.reward-subtitle').textContent = '已跳过本次奖励';

        document.querySelectorAll('.reward-card').forEach(el => {
            el.disabled = true;
            el.classList.add('disabled');
            el.style.pointerEvents = 'none';
        });
    },

    /**
     * 确认奖励选择完成，进入下一层
     * （奖励界面上的"继续冒险"按钮）
     */
    confirmRewardAndNext() {
        if (this.state.screen !== 'reward') return;
        if (!this.state.rewardLocked) this.skipReward();

        // 地图探索模式：奖励选完后返回地图
        if (this.state.fromMap) {
            this.state.fromMap = false;
            GameMap.resumeAfterBattle('victory');
            return;
        }

        // 连续战斗模式：进入下一层
        this.nextFloor();
    },

    // ============================================================
    // 卡组查看
    // ============================================================

    /**
     * 显示永久卡组详情弹窗
     */
    viewDeck() {
        Library.open('deck');
    },

    closeDeck() {
        Library.close();
        GameMap._buying = false;
        const modal = document.getElementById('deck-modal');
        if (modal) modal.classList.remove('active');
    },

    // ============================================================
    // 战斗日志
    // ============================================================
    addLog(type, text) {
        const entry = { type, text, time: Date.now() };
        this.state.battleLog.push(entry);
        
        // 保留最近 50 条日志
        if (this.state.battleLog.length > 50) {
            this.state.battleLog.shift();
        }

        // 立即更新日志显示
        this.renderLog();
    },

    renderLog() {
        const logContent = document.getElementById('log-content');
        if (!logContent) return;

        logContent.innerHTML = this.state.battleLog
            .map(entry => `<div class="log-entry ${entry.type}">${entry.text}</div>`)
            .join('');

        // 自动滚动到底部
        logContent.scrollTop = logContent.scrollHeight;
    },

    // ============================================================
    // UI 渲染
    // ============================================================
    renderBattle() {
        this.renderPlayer();
        this.renderEnemies();
        this.renderCards();
        this.renderPiles();
        this.renderEnergy();
        this.renderTurnFloor();
        Art.flush();
    },

    /**
     * 渲染玩家状态
     */
    renderPlayer() {
        const player = this.state.player;
        if (!player) return;

        // HP
        const hpPercent = (player.hp / player.maxHp) * 100;
        const hpBar = document.getElementById('hp-bar');
        hpBar.style.width = hpPercent + '%';
        
        // 血量条颜色根据比例变化
        if (hpPercent < 30) {
            hpBar.style.backgroundColor = '#ef5350';
        } else if (hpPercent < 60) {
            hpBar.style.backgroundColor = '#ffca28';
        } else {
            hpBar.style.backgroundColor = '#66bb6a';
        }

        document.getElementById('hp-text').textContent = `${player.hp}/${player.maxHp}`;
        document.getElementById('player-status').innerHTML = this.statusHTML(player);
        document.getElementById('shield-text').textContent = `护盾: ${player.shield}`;
    },

    /**
     * 渲染怪物列表
     */
    renderEnemies() {
        const container = document.getElementById('enemies-container');
        if (!container) return;

        container.innerHTML = this.state.enemies.map((enemy, idx) => {
            const selected = idx === this.state.selectedEnemyIndex && enemy.hp > 0;
            const intent = enemy.intent;
            const projected = this.state.isPlayerTurn
                ? enemy.hp - enemy.status.poison - (intent.type === 'attack' ? enemy.status.bleed : 0)
                : enemy.hp;
            const rage = enemy.isBoss && (enemy.enraged || projected <= enemy.maxHp * enemy.enrageThreshold);
            const dmg = this.attackPower(enemy,this.state.player,(intent.damage || 0) + (rage ? enemy.enrageDamageBonus : 0));
            const action = projected <= 0 ? '状态致死' : intent.type === 'attack' ? '攻击 ' + dmg + (intent.times ? ' × '+intent.times : '') : '防御 +'+intent.shield;
            const classes = [selected?'target':'', enemy.isBoss?'boss':'', rage?'rage':'', !enemy.hp?'dead':''].join(' ');
            return `<button type="button" id="unit-${idx}" class="fighter ${classes}" onclick="Game.selectEnemy(${idx})"
                aria-pressed="${selected}" ${enemy.hp ? '' : 'disabled'}>
                <div class="intent ${intent.type}">${rage?'狂暴 · ':''}${action}</div>
                <div class="figure">${Art.img('enemies/'+enemy.id,enemy.name)}</div>
                <div class="vitals"><b>${enemy.name}</b>
                    <div class="health"><div style="width:${enemy.hp/enemy.maxHp*100}%"></div></div>
                    ${enemy.hp}/${enemy.maxHp} · 盾 ${enemy.shield}<div>${this.statusHTML(enemy)}</div>
                </div></button>`;
        }).join('');
    },

    /**
     * 选择目标怪物
     */
    selectEnemy(index) {
        if(Guide.locked || document.querySelector('.deck-modal.active'))return;
        const enemy = this.state.enemies[index];
        if (!enemy || enemy.hp <= 0) return;
        this.state.selectedEnemyIndex = index;
        this.renderEnemies();
    },

    /**
     * 渲染手牌
     */
    renderCards() {
        const container = document.getElementById('hand-container');
        if (!container) return;

        const fresh = this.lastHandTurn !== this.state.turn || this.lastHandBattle !== this.battleId;
        this.lastHandTurn = this.state.turn;
        this.lastHandBattle = this.battleId;
        container.innerHTML = this.state.hand.map((card, idx) => {
            const ready = !this.state.battleEnded && this.state.isPlayerTurn && this.state.player.energy >= card.cost && (!card.canPlay || card.canPlay(this.state.player));
            return Art.card(card, fresh ? 'drawn' : '', ready ?
                `onclick="Game.playFromHand(${idx})"` : 'disabled title="当前不可用"');
        }).join('');
    },

    playFromHand(index) {
        const now = performance.now();
        if (now < this.nextPlayAt) return;
        this.nextPlayAt = now + 170;
        this.playCard(index);
    },

    /**
     * 渲染抽牌堆和弃牌堆
     */
    renderPiles() {
        const drawCount = document.getElementById('draw-count');
        const discardCount = document.getElementById('discard-count');
        document.getElementById('exhaust-count').textContent = this.state.exhaustPile.length;
        if (drawCount) drawCount.textContent = this.state.drawPile.length;
        if (discardCount) discardCount.textContent = this.state.discardPile.length;
    },

    /**
     * 渲染能量显示
     */
    renderEnergy() {
        const player = this.state.player;
        if (!player) return;
        const energyText = document.getElementById('energy-text');
        document.getElementById('energy-max').textContent = player.maxEnergy;
        if (energyText) energyText.textContent = player.energy;
        document.getElementById('top-energy').textContent = player.energy + '/' + player.maxEnergy;
    },

    /**
     * 渲染层数和回合
     */
    renderTurnFloor() {
        const floorEl = document.getElementById('floor-number');
        const turnEl = document.getElementById('turn-number');
        const n = this.state.fromMap ? GameMap.state.floorIndex+1 : this.state.floor+1;
        document.getElementById('battle-tools').disabled=!Dev.stable;
        floorEl.textContent = Dev.active && Dev.encounter?.solo ? '独立测试' : this.state.fromMap ? '第 '+n+' 层 · '+FLOOR_MAPS['floor_'+n].name : '连续战斗 · 第 '+n+' 场';
        turnEl.textContent = this.state.turn;
        document.getElementById('encounter').textContent = this.state.enemies.some(e=>e.isBoss) ? '领主决战' :
            this.state.enemies.some(e=>e.isElite) ? '精英挑战' : '普通战斗';
        document.getElementById('phase').textContent = this.state.battleEnded?'战斗结束':this.state.isPlayerTurn?'你的回合':'敌方行动';
        document.getElementById('end-turn-btn').disabled = this.state.battleEnded || !this.state.isPlayerTurn;
    }
};

// 将 Game 对象暴露到全局
window.Game = Game;

// ============================================================
// 启动入口（页面加载完成后）
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
    console.log('卡牌地下城已加载！');
    console.log('点击"开始冒险"开始游戏');
    // DEBUG_MODE：主菜单显示调试按钮
    if (typeof GameMap !== 'undefined' && GameMap.DEBUG_MODE) {
        const debugBtn = document.getElementById('debug-floor-btn');
        if (debugBtn) debugBtn.style.display = 'inline-block';
    }
});
