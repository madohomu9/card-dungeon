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
        selectedEnemyIndex: 0,  // 当前选中的怪物索引
        isPlayerTurn: true,     // 是否是玩家回合
        battleEnded: false,     // 战斗是否已结束（防止结束后继续出牌/回合）
        permanentDeck: [],      // 永久卡组（整个冒险过程累积的卡牌 ID 数组）
        rewardCards: [],        // 当前可选择的奖励卡牌
        rewardLocked: false,    // 奖励是否已选择/跳过（防止重复点击）
        fromMap: false,         // 是否从地图探索模式进入的战斗
        gameMode: 'menu',       // 显式游戏模式: 'menu' | 'explore' | 'battle'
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
    },

    backToMenu() {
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
        Art.cues.clear();
        // 初始化玩家（下一层时保留剩余生命）
        const prevHp = (keepPlayerHp && this.state.player) ? this.state.player.hp : null;
        this.state.player = {
            maxHp: this.CONFIG.PLAYER_MAX_HP,
            hp: prevHp !== null ? Math.max(prevHp, 1) : this.CONFIG.PLAYER_MAX_HP,
            shield: 0,
            energy: this.CONFIG.PLAYER_ENERGY,
            maxEnergy: this.CONFIG.PLAYER_ENERGY
        };

        // 初始化怪物：有指定 ID 用指定，否则按 floor 取
        this.state.enemies = enemyIds
            ? enemyIds.map(id => createEnemyInstance(id)).filter(e => e !== null)
            : getWaveEnemies(this.state.floor);

        // 从永久卡组复制并洗牌，生成当前战斗的抽牌堆
        this.state.drawPile = buildBattleDeck(this.state.permanentDeck);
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
        this.state.turn++;
        this.state.isPlayerTurn = true;

        // 重置能量，并清空上一回合残留的护盾
        // 护盾生命周期：玩家回合打出防御牌 → 怪物回合消耗护盾 → 下一玩家回合开始时清空剩余护盾
        this.state.player.energy = this.CONFIG.PLAYER_ENERGY;
        this.state.player.shield = 0;

        // 抽牌
        this.drawCards(this.CONFIG.HAND_SIZE);

        // 更新UI
        this.addLog('system', `── 回合 ${this.state.turn} ── 玩家行动`);
        this.renderBattle();
    },

    /**
     * 结束玩家回合
     */
    endPlayerTurn() {
        // 战斗已结束或不是玩家回合时，禁止继续
        if (this.state.battleEnded || !this.state.isPlayerTurn) return;
        this.state.isPlayerTurn = false;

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
        // 战斗已结束则不再执行怪物行动
        if (this.state.battleEnded) return;

        const aliveEnemies = this.state.enemies.filter(e => e.hp > 0);

        // 边界：所有怪物已死（玩家出牌阶段刚好清完），直接跳过怪物回合
        if (aliveEnemies.length === 0) {
            if (!this.checkBattleEnd()) {
                this.advanceEnemyIntents();
                this.startPlayerTurn();
            }
            return;
        }

        // 依次让每个活着的怪物行动
        let actionDelay = 0;
        aliveEnemies.forEach((enemy) => {
            this.battleDelay(() => {
                // 每次执行前都检查战斗是否已结束
                if (this.state.battleEnded || enemy.hp <= 0) return;
                this.executeEnemyAction(enemy);

                // 所有怪物行动完后，检查胜负并开始新回合
                if (this.isLastEnemy(enemy)) {
                    this.battleDelay(() => {
                        if (this.state.battleEnded) return;  // 二次守卫
                        if (this.checkBattleEnd()) return;
                        // 更新怪物意图（循环下一个行动）
                        this.advanceEnemyIntents();
                        this.startPlayerTurn();
                    }, 500);
                }
                this.renderBattle();
            }, actionDelay);
            actionDelay += 400;
        });
    },

    /**
     * 判断是否是最后一个要行动的怪物
     */
    isLastEnemy(enemy) {
        const aliveEnemies = this.state.enemies.filter(e => e.hp > 0);
        return aliveEnemies[aliveEnemies.length - 1] === enemy;
    },

    /**
     * 执行单个怪物的行动
     */
    executeEnemyAction(enemy) {
        // 上轮防御保留至玩家行动结束。
        enemy.shield = 0;
        const intent = enemy.intent;
        if (!intent) return;

        // Boss 狂暴机制：血量低于50%时攻击+3（只触发一次）
        let damageBonus = 0;
        if (enemy.isBoss && !enemy.enraged && enemy.hp <= enemy.maxHp * 0.5) {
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
                let totalDamage = 0;
                for (let i = 0; i < times; i++) {
                    const dmg = this.dealDamageToPlayer(intent.damage + damageBonus);
                    totalDamage += dmg.dealt;
                }
                this.addLog('enemy', `${enemy.name} 使用「${intent.description}」造成 ${totalDamage} 点伤害`);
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
        // 战斗已结束或不是玩家回合时禁止出牌
        if (this.state.battleEnded || !this.state.isPlayerTurn) return;
        
        const card = this.state.hand[handIndex];
        if (!card) return;

        // 检查能量
        if (this.state.player.energy < card.cost) {
            this.addLog('system', `能量不足！需要 ${card.cost} 点能量`);
            return;
        }

        Art.fly(document.getElementById('hand-container').children[handIndex]);
        // 扣除能量
        this.state.player.energy -= card.cost;

        // 执行卡牌效果
        this.addLog('player', `打出「${card.name}」`);
        card.play(this);

        // 将卡牌移到弃牌堆
        this.state.hand.splice(handIndex, 1);
        this.state.discardPile.push(card);

        this.checkBattleEnd();
        this.renderBattle();
    },

    // ============================================================
    // 伤害与护盾系统
    // ============================================================

    /**
     * 对怪物造成伤害
     * 先扣怪物护盾，再扣HP
     */
    dealDamageToEnemy(damage) {
        const enemy = this.state.enemies[this.state.selectedEnemyIndex];
        if (!enemy || enemy.hp <= 0) return { dealt: 0, actual: 0 };

        let remainingDamage = damage;
        let shieldBlocked = 0;

        // 先扣护盾
        if (enemy.shield > 0) {
            shieldBlocked = Math.min(enemy.shield, remainingDamage);
            enemy.shield -= shieldBlocked;
            remainingDamage -= shieldBlocked;
        }

        // 再扣HP
        const hpDamage = Math.min(enemy.hp, remainingDamage);
        enemy.hp -= hpDamage;
        Art.cue(this.state.player,'attack');
        Art.impact(enemy,hpDamage,shieldBlocked);

        const actualDamage = shieldBlocked + hpDamage;
        
        if (shieldBlocked > 0) {
            this.addLog('shield', `${enemy.name} 的护盾抵挡了 ${shieldBlocked} 点伤害`);
        }
        this.addLog('damage', `对 ${enemy.name} 造成 ${hpDamage} 点伤害`);

        // 怪物死亡
        if (enemy.hp <= 0) {
            this.addLog('system', `${enemy.name} 被击败了！`);
            this.autoSelectEnemy();
        }

        // 动画效果


        return { dealt: actualDamage, actual: hpDamage };
    },

    /**
     * 对玩家造成伤害
     */
    dealDamageToPlayer(damage) {
        const player = this.state.player;
        let remainingDamage = damage;
        let shieldBlocked = 0;

        // 先扣玩家护盾
        if (player.shield > 0) {
            shieldBlocked = Math.min(player.shield, remainingDamage);
            player.shield -= shieldBlocked;
            remainingDamage -= shieldBlocked;
        }

        // 再扣HP
        const hpDamage = Math.min(player.hp, remainingDamage);
        player.hp -= hpDamage;
        Art.impact(player,hpDamage,shieldBlocked);

        const actualDamage = shieldBlocked + hpDamage;

        if (shieldBlocked > 0) {
            this.addLog('shield', `护盾抵挡了 ${shieldBlocked} 点伤害`);
        }
        if (hpDamage > 0) {
            this.addLog('damage', `玩家受到 ${hpDamage} 点伤害`);
        }

        return { dealt: actualDamage, actual: hpDamage };
    },

    /**
     * 玩家获得护盾
     */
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
            this.addLog('system', '生命值已满');
        }
    },

    /**
     * 对所有存活怪物造成伤害（横扫等群攻卡牌使用）
     */
    dealDamageToAllEnemies(damage) {
        const alive = this.state.enemies.filter(e => e.hp > 0);
        if (alive.length === 0) return;

        const totalDealt = alive.reduce((acc, enemy) => {
            let remainingDamage = damage;
            let shieldBlocked = 0;

            // 先扣护盾
            if (enemy.shield > 0) {
                shieldBlocked = Math.min(enemy.shield, remainingDamage);
                enemy.shield -= shieldBlocked;
                remainingDamage -= shieldBlocked;
            }

            // 再扣 HP
            const hpDamage = Math.min(enemy.hp, remainingDamage);
            enemy.hp -= hpDamage;
            Art.cue(this.state.player,'attack');
            Art.impact(enemy,hpDamage,shieldBlocked);

            if (enemy.hp <= 0) {
                this.addLog('system', `${enemy.name} 被击败了！`);
            }

            return acc + hpDamage;
        }, 0);

        this.addLog('damage', `横扫全体，共造成 ${totalDealt} 点伤害`);

        // 重新选择存活目标
        this.autoSelectEnemy();


    },

    /**
     * 自动选择存活的怪物作为目标
     */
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
        this.battleDelay(() => lost ? this.showDefeat() : this.showVictory(), 300);
        return true;
    },

    showVictory() {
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
        this.state.battleEnded = true;
        this.showScreen('result-screen');

        const resultScreen = document.getElementById('result-screen');
        resultScreen.classList.add('defeat');
        resultScreen.classList.remove('victory');

        document.getElementById('result-icon').innerHTML = Art.img('characters/knight','');
        document.getElementById('result-title').textContent = '战斗失败';

        const restartBtn = document.getElementById('restart-floor-btn');

        if (this.state.gameMode === 'explore') {
            // 地图探索模式失败：重新挑战当前楼层地图
            document.getElementById('result-desc').textContent = '你倒在了地下城深处…… 重新挑战本层吧！';
            document.getElementById('next-floor-btn').style.display = 'none';
            if (restartBtn) {
                restartBtn.textContent = '重新挑战本层';
                restartBtn.onclick = () => {
                    this.state.fromMap = false;
                    GameMap.retryFloor();  // 恢复当前楼层快照
                };
            }
        } else {
            // 连续战斗测试模式失败
            document.getElementById('result-desc').textContent = '你被怪物击败了…… 再接再厉！';
            document.getElementById('next-floor-btn').style.display = 'none';
            if (restartBtn) {
                restartBtn.textContent = '重新挑战本层';
                restartBtn.onclick = () => { this.state.fromMap = false; this.restartBattle(); };
            }
        }
        this.state.fromMap = false;
    },

    showFinalVictory() {
        document.getElementById('restart-floor-btn').onclick = () => this.restartBattle();
        this.showScreen('result-screen');

        const resultScreen = document.getElementById('result-screen');
        resultScreen.classList.add('victory');
        resultScreen.classList.remove('defeat');

        document.getElementById('result-icon').innerHTML = Art.img('ui/crown','');
        document.getElementById('result-title').textContent = '完美通关！';
        document.getElementById('result-desc').textContent = '你征服了整个代码地下城！所有怪物都被你击败了！';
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
     * 选择奖励卡牌
     */
    chooseReward(index) {
        // 防重复点击
        if (this.state.rewardLocked) return;
        this.state.rewardLocked = true;

        const card = this.state.rewardCards[index];
        if (!card) return;

        // 加入永久卡组
        this.state.permanentDeck.push(card.id);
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
        document.getElementById('deck-title').textContent = '当前卡组';
        const modal = document.getElementById('deck-modal');
        const listEl = document.getElementById('deck-list');
        if (!modal || !listEl) return;

        // 统计每张卡的数量
        const counts = {};
        this.state.permanentDeck.forEach(id => {
            counts[id] = (counts[id] || 0) + 1;
        });

        // 渲染卡组列表
        const rows = Object.keys(counts).map(id => {
            const def = CARDS[id];
            if (!def) return '';
            const cardClass = def.type || 'skill';
            return `<div class="deck-row ${cardClass}">
                <span class="deck-count">×${counts[id]}</span>
                ${Art.img('cards/'+id,def.name,'small-print')}
                <span class="deck-name">${def.name}</span>
                <span class="deck-cost">${def.cost} 费</span>
                <span class="deck-desc">${def.description}</span>
            </div>`;
        }).join('');

        listEl.innerHTML = rows || '<div class="deck-empty">卡组为空</div>';
        modal.classList.add('active');
    },

    closeDeck() {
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
            const rage = enemy.isBoss && (enemy.enraged || enemy.hp <= enemy.maxHp * enemy.enrageThreshold);
            const dmg = intent.damage + (rage ? enemy.enrageDamageBonus : 0);
            const action = intent.type === 'attack' ? '攻击 ' + dmg + (intent.times ? ' × '+intent.times : '') : '防御 +'+intent.shield;
            const classes = [selected?'target':'', enemy.isBoss?'boss':'', rage?'rage':'', !enemy.hp?'dead':''].join(' ');
            return `<button type="button" id="unit-${idx}" class="fighter ${classes}" onclick="Game.selectEnemy(${idx})"
                aria-pressed="${selected}" ${enemy.hp ? '' : 'disabled'}>
                <div class="intent ${intent.type}">${rage?'狂暴 · ':''}${action}</div>
                <div class="figure">${Art.img('enemies/'+enemy.id,enemy.name)}</div>
                <div class="vitals"><b>${enemy.name}</b>
                    <div class="health"><div style="width:${enemy.hp/enemy.maxHp*100}%"></div></div>
                    ${enemy.hp}/${enemy.maxHp} · 盾 ${enemy.shield}
                </div></button>`;
        }).join('');
    },

    /**
     * 选择目标怪物
     */
    selectEnemy(index) {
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
            const ready = !this.state.battleEnded && this.state.isPlayerTurn && this.state.player.energy >= card.cost;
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
        floorEl.textContent = this.state.fromMap ? '第 '+n+' 层 · '+FLOOR_MAPS['floor_'+n].name : '连续战斗 · 第 '+n+' 场';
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
    console.log('代码地下城已加载！');
    console.log('点击"开始冒险"开始游戏');
    // DEBUG_MODE：主菜单显示调试按钮
    if (typeof GameMap !== 'undefined' && GameMap.DEBUG_MODE) {
        const debugBtn = document.getElementById('debug-floor-btn');
        if (debugBtn) debugBtn.style.display = 'inline-block';
    }
});
