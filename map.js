// 静态地图：# 墙 . 地板 P 出生点 X 出口 K 黄钥匙 k/B 蓝钥匙/门 r/D 红钥匙/门
// M 普通战斗 E 精英 Z 最终Boss C 金币 A 选牌 N 商人 R 休息 ! 事件 S/T 机关/门
const FLOOR_MAPS = {
    floor_1: {
        name: '地牢入口',
        rows: 15,
        cols: 15,
        exitKeysRequired: 2,
        monsterGroups: [
            ['skeleton'],
            ['bats']
        ],
        asciiMap: [
            '###############',
            '#P...#..#....##',
            '#....#A.#..K.##',
            '#....#B##....##',
            '###.##.###.####',
            '#....#C##....##',
            '#.K..#.##....##',
            '#........M....#',
            '##.########.###',
            '#...#....#....#',
            '#...M..C.#....#',
            '#...#....#....#',
            '##.###..###.###',
            '#.k.##..##..X##',
            '###############'
        ]
    },

    floor_2: {
        name: '废弃城堡',
        rows: 19,
        cols: 19,
        exitKeysRequired: 2,
        monsterGroups: [
            ['goblin'],
            ['skeleton'],
            ['elite_guard']        // E: 精英怪（危险路线）
        ],
        eliteGroupIndices: [2],  // 第3组是精英
        eliteChest: [2, 10],
        asciiMap: [
            '###################',
            '#P..#...##....#...#',
            '#.....N.##C...#.A.#',
            '#...#...##....#...#',
            '##.###.####E####.##',
            '#...#....#...#...##',
            '#.R...C..#.K.##B###',
            '#...#....#...#...##',
            '##.###.####M###.###',
            '#.................#',
            '##.###.####M###.###',
            '#...#...##...#...##',
            '#.C.#.!.##.K.#....#',
            '#...#...##...###..#',
            '##.###.#########.##',
            '#...#...##...#....#',
            '#.k.............X.#',
            '#...#...##...#....#',
            '###################'
        ]
    },

    floor_3: {
        name: '幽暗迷宫',
        rows: 21,
        cols: 21,
        exitKeysRequired: 3,
        monsterGroups: [
            ['goblin'],
            ['skeleton'],
            ['bats'],
            ['goblin', 'skeleton'],
            ['elite_mage']         // E: 精英怪（红门房）
        ],
        eliteGroupIndices: [4],
        trapPairs: [
            { trapId: 'trap1', doorId: 'door1', trapPos: [5, 6], doorPos: [4, 6], target: [2, 6], name: '商人回廊' },
            { trapId: 'trap2', doorId: 'door2', trapPos: [15, 6], doorPos: [14, 8], target: [18, 11], name: '南侧宝库' }
        ],
        eliteChest: [16, 15],
        asciiMap: [
            '#####################',
            '#P..#...##...#......#',
            '#.....N.##.C...#..k.#',
            '#...#...##...#.#....#',
            '##.###T###.##########',
            '#...#.S.##.##...#...#',
            '#.R.#.K.##.##.K.#.A.#',
            '#...#...##.##...#...#',
            '##.###M###.###M###B##',
            '##.###.###.###.###.##',
            '#...................#',
            '##.###.###.###r#.##.#',
            '#...##M###.#####.##.#',
            '#.C.#...##.#####D##.#',
            '#...#.K.T..#####.##.#',
            '#####.S.##..###.E.#.#',
            '######.###..###C..#M#',
            '#.......##...##..#..#',
            '#.!.#...##.C.#####.X#',
            '#...#...##...#####..#',
            '#####################'
        ]
    },

    floor_4: {
        name: '深渊王座',
        rows: 15,
        cols: 15,
        exitKeysRequired: 0,
        bossEnemyId: 'abyssal_lord',
        monsterGroups: [
            ['skeleton'],
            ['goblin']
        ],
        asciiMap: [
            '###############',
            '#P..#....#....#',
            '#.....N....C..#',
            '#...#....#....#',
            '##.####.###.###',
            '#...#..R.#...##',
            '#.............#',
            '#######M#######',
            '#....#...#....#',
            '#.C.M.........#',
            '#....#...#....#',
            '#######Z#######',
            '#####.....#####',
            '######.X.######',
            '###############'
        ]
    }
};

// ============================================================
// 商人商品配置
// ============================================================
const SHOP_ITEMS = {
    potion: {
        id: 'potion',
        name: '🧪 生命药水',
        cost: 20,
        desc: '恢复 15 点生命值',
        canAfford: (gameMap) => gameMap.state.gold >= 20 && Game.state.player.hp < Game.state.player.maxHp,
        effect: (gameMap) => gameMap.healPlayer(15)
    },
    random_card: {
        id: 'random_card',
        name: '🎴 随机卡牌',
        cost: 30,
        desc: '从奖励卡池中随机获得一张卡',
        effect: (gameMap) => {
            const card = generateRewardCards(1)[0];
            Game.state.permanentDeck.push(card.id);  // ⚠️ 修正：permanentDeck 在 Game.state 中
            gameMap.addLog('player', `🎴 获得随机卡牌：${card.icon} ${card.name}（${card.cost}费 ${card.description}）`);
            // 显示获得卡牌的弹窗
            gameMap.showCardObtained(card);
        }
    },
    remove_card: {
        id: 'remove_card',
        name: '🗑️ 移除卡牌',
        cost: 25,
        desc: '选择一张已有卡牌移除（卡组≥5张）',
        effect: (gameMap) => gameMap.showRemoveCardUI()  // ⚠️ 不在 buyItem 中扣费，弹窗确认后才扣
    }
};

// ============================================================
// GameMap 主对象
// ============================================================
const GameMap = {
    // ⚠️ 调试模式：正式发布时改为 false
    DEBUG_MODE: true,

    // ---------- 地图探索状态 ----------
    state: {
        active: false,
        floorIndex: 0,           // 当前楼层（0-3）
        rows: 0,
        cols: 0,
        tiles: [],
        playerPos: { row: 1, col: 1 },
        playerStart: { row: 1, col: 1 },
        gold: 0,
        keys: 0,                 // 本层黄色钥匙数（出口钥匙）
        keys_blue: 0,            // 🔵 蓝色钥匙数
        keys_red: 0,             // 🔴 红色钥匙数
        exitKeysRequired: 2,
        defeatedEnemies: 0,
        totalCollectedKeys: 0,   // 累计拾取钥匙数（用于通关结算显示）
        boughtItems: {},         // 已购买商品 {potion:true, ...} 按楼层独立
        floorBoughtItems: {},    // ⚠️ 按楼层记录的已购商品 {0:{potion:true}, 1:{...}}
        restUsed: false,         // 本层休息点是否已用
        bossDefeated: false,     // ⚠️ 最终Boss是否已击败
        exploreLog: [],
        battlePending: null,
        // ---------- 楼层快照（用于重新挑战本层）----------
        floorSnapshot: null      // 进入楼层时的状态快照
    },

    // ============================================================
    // 初始化
    // ============================================================

    startExplore() {
        // 初始化玩家核心数据
        Game.state.permanentDeck = [...CARDS.starter_deck];
        Game.state.gameMode = 'explore';  // ⚠️ 显式标记为地图探索模式
        Game.state.player = {
            maxHp: Game.CONFIG.PLAYER_MAX_HP,
            hp: Game.CONFIG.PLAYER_MAX_HP,
            shield: 0,
            energy: 0,
            maxEnergy: Game.CONFIG.PLAYER_ENERGY
        };

        this.state.defeatedEnemies = 0;
        this.state.floorIndex = 0;
        this.state.gold = 0;
        this.state.keys = 0;
        this.state.totalCollectedKeys = 0;
        this.state.boughtItems = {};
        this.state.floorBoughtItems = {};  // ⚠️ 重置所有楼层商人库存
        this.state.restUsed = false;
        this.state.exploreLog = [];
        this.loadFloor(0);

        this.state.active = true;
        Game.showScreen('map-screen');

        this.addLog('system', '🗺️ 进入地下城探索模式');
        this.addLog('system', '💡 使用 WASD / 方向键 / 点击相邻格子移动');

        this.bindKeys();
        this.bindResize();
        this.renderMap();
        this.renderExploreHUD();

        // ⚠️ DEBUG_MODE：显示调试按钮
        const debugBtn = document.getElementById('debug-floor-btn');
        if (debugBtn) debugBtn.style.display = this.DEBUG_MODE ? 'inline-block' : 'none';
    },

    /**
     * ⚠️ 调试用：直接跳到指定楼层（DEBUG_MODE=true 时可用）
     * 正式发布时将 DEBUG_MODE 改为 false 即可隐藏
     */
    debugJumpToFloor() {
        if (!this.DEBUG_MODE) return;
        const options = Object.values(FLOOR_MAPS).map((floor, index) => [
            `第 ${index + 1} 层 · ${floor.name}`, () => this.startDebugFloor(index)
        ]);
        options.push(['取消', () => {}]);
        this.showOptions('🔧 选择调试楼层', '从所选楼层起点开始，使用初始卡组和 50 金币。', options);
    },

    startDebugFloor(floorIdx) {
        if (!this.DEBUG_MODE || !FLOOR_MAPS[`floor_${floorIdx + 1}`]) return;
        // 初始化探索模式（保持正常游戏机制，只跳楼层）
        Game.state.permanentDeck = [...CARDS.starter_deck];
        Game.state.gameMode = 'explore';
        Game.state.player = {
            maxHp: Game.CONFIG.PLAYER_MAX_HP,
            hp: Game.CONFIG.PLAYER_MAX_HP,
            shield: 0,
            energy: 0,
            maxEnergy: Game.CONFIG.PLAYER_ENERGY
        };
        this.bindKeys();
        this.bindResize();
        this.state.defeatedEnemies = 0;
        this.state.floorIndex = floorIdx;
        this.state.gold = 50;  // 调试给一些金币
        this.state.keys = 0;
        this.state.totalCollectedKeys = 0;
        this.state.boughtItems = {};
        this.state.floorBoughtItems = {};
        this.state.restUsed = false;
        this.state.exploreLog = [];
        this.state.active = true;
        this.loadFloor(floorIdx);
        Game.showScreen('map-screen');
        this.addLog('system', `🔧 调试模式：跳到第 ${floorIdx + 1} 层`);
        this.renderMap();
        this.renderExploreHUD();
    },

    // ============================================================
    // V0.4: 怪物信息预览（鼠标悬停）
    // ============================================================
    battleReward(tile) {
        const boss = tile.data.enemyIds.some(id => ENEMIES[id].isBoss);
        return { boss, gold: boss ? 100 : tile.data.isElite ? 30 : 10, premium: tile.data.isElite };
    },

    showMonsterPreview(tile) {
        const preview = document.getElementById('monster-preview');
        if (!preview || !tile.data?.enemyIds) return;

        const isElite = tile.data.isElite;
        const { boss: isBoss, gold: rewardGold, premium } = this.battleReward(tile);
        const rewardType = premium ? '非初始卡牌三选一' : '普通卡牌三选一';

        let html = '';
        for (const eid of tile.data.enemyIds) {
            const def = ENEMIES[eid];
            if (!def) continue;
            const typeLabel = isBoss ? '最终Boss' : (isElite ? '精英' : '普通');
            const danger = def.maxHp > 80 ? '⭐⭐⭐' : def.maxHp > 40 ? '⭐⭐' : '⭐';
            html += `<div style="margin-bottom:6px;">
                <div style="font-size:20px;">${def.icon} <b>${def.name}</b></div>
                <div style="color:var(--text-secondary);font-size:12px;">HP: ${def.maxHp} | 类型: ${typeLabel} | 危险: ${danger}</div>
                <div style="font-size:12px;">行动: ${def.actions.map(a => a.description).join('、')}</div>
            </div>`;
        }
        html += `<div style="border-top:1px solid var(--border);padding-top:4px;font-size:12px;">
            💰 奖励: ${rewardGold} 金币 | ${rewardType}
        </div>`;

        preview.innerHTML = html;
        preview.style.display = 'block';
    },

    hideMonsterPreview() {
        const preview = document.getElementById('monster-preview');
        if (preview) preview.style.display = 'none';
    },

    // ============================================================
    // V0.4: 神秘事件系统
    // ============================================================
    // 每次展示只接受一次操作，包括键盘重复按键和已经移除的旧按钮。
    showOptions(title, desc, options) {
        const modal = document.getElementById('event-modal');
        const list = document.getElementById('event-options');
        document.getElementById('event-title').textContent = title;
        document.getElementById('event-desc').textContent = desc;
        list.replaceChildren();
        for (const [label, action] of options) {
            const btn = document.createElement('button');
            btn.className = 'btn btn-secondary';
            btn.textContent = label;
            btn.onclick = () => {
                if (!list.contains(btn) || !modal.classList.contains('active')) return;
                list.replaceChildren();
                modal.classList.remove('active');
                const refreshMap = Game.state.screen === 'map';
                action();
                if (!refreshMap) return;
                this.renderMap();
                this.renderExploreHUD();
            };
            list.appendChild(btn);
        }
        modal.classList.add('active');
    },

    showCardChoice(tile, payment = null) {
        // 取消献祭不扣资源，保留同一组候选，防止反复刷新。
        tile.choices ??= generateRewardCards(3, !!payment);
        const options = tile.choices.map(card => [
            card.icon + ' ' + card.name + ' · ' + card.cost + '费 · ' + card.description,
            () => {
                if (tile.cleared) return;
                if (payment === 'hp') {
                    if (Game.state.player.hp <= 8) return;
                    Game.state.player.hp -= 8;
                } else if (payment === 'gold') {
                    if (this.state.gold < 25) return;
                    this.state.gold -= 25;
                }
                tile.cleared = true;
                Game.state.permanentDeck.push(card.id);
                this.addLog('player', '🎁 获得卡牌 ' + card.name);
            }
        ]);
        options.push([payment ? '取消献祭（不扣资源）' : '跳过并关闭宝箱', () => {
            if (!payment) tile.cleared = true;
        }]);
        const cost = payment === 'hp' ? '8 HP' : '25 金币';
        this.showOptions(payment ? '🔮 神秘祭坛' : '🎴 卡牌宝箱',
            payment ? '选牌时支付 ' + cost : '选择一张加入永久卡组，跳过后无法再领取。', options);
    },

    showEvent(tile) {
        if (tile.cleared) return;
        const player = Game.state.player;
        const alchemist = this.state.floorIndex === 1;
        const options = [];
        const offer = (label, available, action) => {
            if (available) options.push([label, action]);
        };
        if (alchemist) {
            offer('10 金币 · 恢复 10 HP', this.state.gold >= 10 && player.hp < player.maxHp, () => {
                this.state.gold -= 10;
                this.healPlayer(10);
                tile.cleared = true;
                this.addLog('player', '🧙 购买药剂，支付 10 金币');
            });
            offer('15 金币 · 获得随机卡牌', this.state.gold >= 15, () => {
                const card = generateRewardCards(1)[0];
                this.state.gold -= 15;
                Game.state.permanentDeck.push(card.id);
                tile.cleared = true;
                this.showCardObtained(card);
                this.addLog('player', '🧙 支付 15 金币，获得 ' + card.name);
            });
        } else {
            offer('8 HP · 非初始卡牌三选一', player.hp > 8, () => this.showCardChoice(tile, 'hp'));
            offer('25 金币 · 非初始卡牌三选一', this.state.gold >= 25, () => this.showCardChoice(tile, 'gold'));
        }
        const desc = options.length ? '仅显示可用选项。离开后可以再来。' : '当前没有可用交易，补充资源后再来吧。';
        options.push(['离开', () => {}]);
        this.showOptions(alchemist ? '🧙 流浪炼金师' : '🔮 神秘祭坛', desc, options);
    },

    bindResize() {
        window.removeEventListener('resize', this._resizeHandler);
        this._resizeHandler = () => {
            if (!this.state.active) return;
            if (Game.state.screen !== 'map') return;
            // 延迟 100ms 等 CSS 布局完成
            setTimeout(() => this.calcTileSize(), 100);
        };
        window.addEventListener('resize', this._resizeHandler);
    },

    /**
     * 根据楼层索引加载对应地图
     * 同时保存进入本层时的快照（用于重新挑战）
     */
    loadFloor(floorIdx) {
        const floorKey = `floor_${floorIdx + 1}`;
        const mapDef = FLOOR_MAPS[floorKey] || FLOOR_MAPS.floor_1;
        this.state.rows = mapDef.rows;
        this.state.cols = mapDef.cols;
        this.state.exitKeysRequired = mapDef.exitKeysRequired;
        this.state.restUsed = false;

        // 本层钥匙重置（但累计拾取保留）
        this.state.keys = 0;
        this.state.keys_blue = 0;
        this.state.keys_red = 0;
        this.state.bossDefeated = false;  // ⚠️ 每层重置Boss状态

        // ⚠️ 按楼层加载已购买商品（每个商人独立库存）
        this.state.boughtItems = { ...this.state.floorBoughtItems[floorIdx] };
        this.state.battlePending = null;
        this._pendingExit = null;
        this._buying = false;

        this.state.tiles = this.buildTiles(mapDef);

        const startPos = this.findPlayerStart(mapDef);
        this.state.playerPos = { ...startPos };
        this.state.playerStart = { ...startPos };

        // ⚠️ 保存进入本层时的快照（用于"重新挑战本层"恢复）
        this.saveFloorSnapshot();
    },

    /**
     * 保存当前楼层的初始状态快照
     * 包含：HP、金币、卡组、累计钥匙、已买商品
     */
    saveFloorSnapshot() {
        this.state.floorSnapshot = {
            hp: Game.state.player.hp,
            gold: this.state.gold,
            permanentDeck: [...Game.state.permanentDeck],
            totalCollectedKeys: this.state.totalCollectedKeys,
            defeatedEnemies: this.state.defeatedEnemies,
            floorBoughtItems: structuredClone(this.state.floorBoughtItems)
        };
    },

    /**
     * 重新挑战当前楼层（从快照恢复）
     * 防止刷金币/卡牌/生命：恢复到进入本层时的状态
     */
    retryFloor() {
        const snap = this.state.floorSnapshot;
        if (!snap) {
            // 没有快照就直接重新加载当前层
            this.loadFloor(this.state.floorIndex);
            return;
        }

        // 恢复玩家核心数据
        Game.state.player.hp = snap.hp;
        Game.state.permanentDeck = [...snap.permanentDeck];

        // 恢复地图状态
        this.state.gold = snap.gold;
        this.state.totalCollectedKeys = snap.totalCollectedKeys;
        this.state.defeatedEnemies = snap.defeatedEnemies;
        this.state.floorBoughtItems = structuredClone(snap.floorBoughtItems);
        this.loadFloor(this.state.floorIndex);

        this.state.active = true;
        Game.showScreen('map-screen');
        this.addLog('system', `🔄 重新挑战第 ${this.state.floorIndex + 1} 层（已恢复状态）`);
        this.renderMap();
        this.renderExploreHUD();
    },

    /**
     * 将字符地图转换为瓦片对象数组
     */
    buildTiles(mapDef) {
        const { rows, cols, asciiMap, monsterGroups } = mapDef;

        // 收集所有 M(普通怪) 和 E(精英怪) 的位置，按顺序分配怪物组
        const monsterPositions = [];
        const elitePositions = [];
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (asciiMap[r][c] === 'M') monsterPositions.push({ row: r, col: c });
                if (asciiMap[r][c] === 'E') elitePositions.push({ row: r, col: c });
            }
        }

        // 精英组索引（从配置读取，默认最后一组是精英）
        const eliteIdx = mapDef.eliteGroupIndices || [];

        const tiles = [];
        for (let r = 0; r < rows; r++) {
            const row = [];
            for (let c = 0; c < cols; c++) {
                const ch = asciiMap[r][c];
                const tile = { type: 'floor', cleared: false, data: null };

                switch (ch) {
                    case '#': tile.type = 'wall'; break;
                    case '.': tile.type = 'floor'; break;
                    case 'P': tile.type = 'floor'; break;
                    case 'M': {
                        tile.type = 'monster';
                        const idx = monsterPositions.findIndex(p => p.row === r && p.col === c);
                        const enemyIds = monsterGroups[idx % monsterGroups.length];
                        tile.data = { enemyIds, isElite: false };
                        break;
                    }
                    case 'E': {
                        // 精英怪 — 从 eliteGroupIndices 取对应怪物组
                        const eIdx = elitePositions.findIndex(p => p.row === r && p.col === c);
                        const groupIdx = eliteIdx[eIdx] !== undefined ? eliteIdx[eIdx] : monsterGroups.length - 1;
                        const enemyIds = monsterGroups[groupIdx];
                        tile.type = 'monster';
                        tile.data = { enemyIds, isElite: true };
                        break;
                    }
                    case 'K': tile.type = 'key_yellow'; break;
                    case 'k': tile.type = 'key_blue'; break;
                    case 'r': tile.type = 'key_red'; break;
                    case 'B': tile.type = 'door_blue'; break;
                    case 'D': tile.type = 'door_red'; break;
                    case 'Z':
                        tile.type = 'monster';
                        tile.data = { enemyIds: [mapDef.bossEnemyId], isElite: false };
                        break;
                    case 'A': tile.type = 'card_chest'; break;
                    case 'C': tile.type = 'chest'; tile.data = { gold: 20 }; break;
                    case 'X': tile.type = 'exit'; break;
                    case 'N': tile.type = 'merchant'; break;
                    case 'R': tile.type = 'rest'; break;
                    case 'S': tile.type = 'trap'; tile.data = { activated: false }; break;
                    case 'T': tile.type = 'trap_door'; tile.data = { open: false }; break;
                    case '!': tile.type = 'event'; break;
                    default: tile.type = 'floor';
                }
                row.push(tile);
            }
            tiles.push(row);
        }

        // 关联机关与机关门
        if (mapDef.trapPairs) {
            for (const pair of mapDef.trapPairs) {
                const [tr, tc] = pair.trapPos;
                const [dr, dc] = pair.doorPos;
                if (tiles[tr] && tiles[tr][tc]) {
                    tiles[tr][tc].data = { trapId: pair.trapId, activated: false };
                }
                if (tiles[dr] && tiles[dr][dc]) {
                    tiles[dr][dc].data = { doorId: pair.doorId, trapId: pair.trapId, open: false };
                }
            }
        }

        return tiles;
    },

    findPlayerStart(mapDef) {
        for (let r = 0; r < mapDef.rows; r++) {
            for (let c = 0; c < mapDef.cols; c++) {
                if (mapDef.asciiMap[r][c] === 'P') return { row: r, col: c };
            }
        }
        return { row: 1, col: 1 };
    },

    // ============================================================
    // 移动逻辑
    // ============================================================

    bindKeys() {
        document.removeEventListener('keydown', this._keyHandler);
        this._keyHandler = (e) => {
            if (!this.state.active) return;
            if (Game.state.screen !== 'map') return;

            let dir = null;
            switch (e.key.toLowerCase()) {
                case 'w': case 'arrowup': dir = { dr: -1, dc: 0 }; break;
                case 's': case 'arrowdown': dir = { dr: 1, dc: 0 }; break;
                case 'a': case 'arrowleft': dir = { dr: 0, dc: -1 }; break;
                case 'd': case 'arrowright': dir = { dr: 0, dc: 1 }; break;
            }
            if (dir) {
                e.preventDefault();
                this.tryMove(dir.dr, dir.dc);
            }
        };
        document.addEventListener('keydown', this._keyHandler);
    },

    tryMove(dr, dc) {
        // ⚠️ 弹窗打开时禁止地图移动
        if (Game.state.screen !== 'map' || document.querySelector('.deck-modal.active')) return;

        const { row, col } = this.state.playerPos;
        const newR = row + dr;
        const newC = col + dc;

        if (newR < 0 || newR >= this.state.rows || newC < 0 || newC >= this.state.cols) return;

        const tile = this.state.tiles[newR][newC];

        if (tile.type === 'wall') return;

        // ⚠️ 未开启的门：禁止通行
        if (tile.type === 'door_blue' && !tile.cleared) {
            if (this.state.keys_blue <= 0) {
                this.addLog('system', `🚪 需要蓝色钥匙才能打开此门（当前 ${this.state.keys_blue} 把）`);
                return;
            }
            this.state.keys_blue--;
            tile.cleared = true;
            tile.type = 'floor';
            this.addLog('player', `🔵 用蓝色钥匙打开了门！（剩余 ${this.state.keys_blue} 把蓝钥匙）`);
        }
        if (tile.type === 'door_red' && !tile.cleared) {
            if (this.state.keys_red <= 0) {
                this.addLog('system', `🚪 需要红色钥匙才能打开此门（当前 ${this.state.keys_red} 把）`);
                return;
            }
            this.state.keys_red--;
            tile.cleared = true;
            tile.type = 'floor';
            this.addLog('player', `🔴 用红色钥匙打开了门！（剩余 ${this.state.keys_red} 把红钥匙）`);
        }

        // ⚠️ 未开启的机关门：禁止通行
        if (tile.type === 'trap_door' && !tile.data?.open) {
            this.addLog('system', `🔒 机关门紧闭，需要先启动对应的机关`);
            return;
        }

        // 怪物 → 触发战斗
        if (tile.type === 'monster' && !tile.cleared) {
            this.enterBattleAt(newR, newC);
            return;
        }

        // 出口 → 检查钥匙
        if (tile.type === 'exit' && !tile.cleared) {
            this.onExitTile(newR, newC);
            return;
        }

        // 商人
        if (tile.type === 'merchant' && !tile.cleared) {
            this.openShop();
            this.state.playerPos = { row: newR, col: newC };
            this.renderMap();
            this.renderExploreHUD();
            return;
        }

        // 休息点
        if (tile.type === 'rest' && !tile.cleared && !this.state.restUsed) {
            this.state.restUsed = true;
            this.healPlayer(15);
            this.addLog('player', `🏕️ 在休息点休息，恢复 15 HP`);
        } else if (tile.type === 'rest' && this.state.restUsed) {
            this.addLog('system', '🏕️ 休息点已经使用过了');
        }

        // 黄色钥匙（出口钥匙）
        if (tile.type === 'key_yellow' && !tile.cleared) {
            tile.cleared = true;
            this.state.keys++;
            this.state.totalCollectedKeys++;
            this.addLog('player', `🟡 拾取黄色钥匙！（${this.state.keys}/${this.state.exitKeysRequired}）`);
        }

        // 蓝色钥匙
        if (tile.type === 'key_blue' && !tile.cleared) {
            tile.cleared = true;
            this.state.keys_blue++;
            this.state.totalCollectedKeys++;
            this.addLog('player', `🔵 拾取蓝色钥匙！（${this.state.keys_blue} 把）`);
        }

        // 红色钥匙
        if (tile.type === 'key_red' && !tile.cleared) {
            tile.cleared = true;
            this.state.keys_red++;
            this.state.totalCollectedKeys++;
            this.addLog('player', `🔴 拾取红色钥匙！（${this.state.keys_red} 把）`);
        }

        // 宝箱
        if (tile.type === 'card_chest' && !tile.cleared) this.showCardChoice(tile);
        if (tile.type === 'chest' && !tile.cleared) {
            tile.cleared = true;
            const gold = tile.data?.gold || 20;
            this.state.gold += gold;
            this.addLog('player', `💰 打开宝箱，获得 ${gold} 金币！`);
        }

        // ⚠️ 机关：接触时启动
        if (tile.type === 'trap' && !tile.data?.activated) {
            tile.data.activated = true;
            const trapId = tile.data.trapId;
            this.addLog('player', `🔧 启动了机关！（${trapId}）`);
            // 打开对应的机关门
            const mapDef = FLOOR_MAPS[`floor_${this.state.floorIndex + 1}`];
            if (mapDef.trapPairs) {
                for (const pair of mapDef.trapPairs) {
                    if (pair.trapId === trapId) {
                        const [dr, dc] = pair.doorPos;
                        if (this.state.tiles[dr] && this.state.tiles[dr][dc]) {
                            this.state.tiles[dr][dc].data.open = true;
                            this.addLog('system', '🚪 ' + pair.name + '已开启，第' + (dr+1) + '行第' + (dc+1) + '列');
                            this.showOptions('🔧 ' + pair.name, '捷径已开启。地图上的 🟩 标记可通行的机关门。', [['继续探索', () => {}]]);
                        }
                    }
                }
            }
        }

        // ⚠️ 神秘事件
        if (tile.type === 'event' && !tile.cleared) {
            this.showEvent(tile);
            this.state.playerPos = { row: newR, col: newC };
            this.renderMap();
            this.renderExploreHUD();
            return;
        }

        // 正常移动
        this.state.playerPos = { row: newR, col: newC };
        this.renderMap();
        this.renderExploreHUD();
    },

    clickTile(row, col) {
        if (!this.state.active) return;
        const { row: pr, col: pc } = this.state.playerPos;
        const dr = row - pr;
        const dc = col - pc;
        if (Math.abs(dr) + Math.abs(dc) === 1) this.tryMove(dr, dc);
    },

    // ============================================================
    // 出口逻辑
    // ============================================================
    onExitTile(newR, newC) {
        const tile = this.state.tiles[newR][newC];

        // 第四层：必须先击败深渊领主
        if (this.state.floorIndex >= 3) {
            if (!this.state.bossDefeated) {
                this.addLog('system', `👹 出口被黑暗力量封印！必须先击败深渊领主！`);
                return;
            }
            // Boss已击败，显示确认弹窗
            this.showExitConfirm(newR, newC);
            return;
        }

        // 检查钥匙
        if (this.state.keys < this.state.exitKeysRequired) {
            this.addLog('system', `🔒 出口被锁住！还需要 ${this.state.exitKeysRequired - this.state.keys} 把钥匙（当前 ${this.state.keys}/${this.state.exitKeysRequired}）`);
            return;
        }

        // ⚠️ 钥匙足够：弹出确认窗口，不立即消耗钥匙
        this.showExitConfirm(newR, newC);
    },

    /**
     * 显示出口确认窗口
     */
    showExitConfirm(newR, newC) {
        // 统计本层进度
        let totalMonsters = 0, defeatedMonsters = 0;
        let totalChests = 0, openedChests = 0;
        for (let r = 0; r < this.state.rows; r++) {
            for (let c = 0; c < this.state.cols; c++) {
                const t = this.state.tiles[r][c];
                if (t.data?.enemyIds) {
                    totalMonsters += t.data.enemyIds.length;
                    if (t.cleared) defeatedMonsters += t.data.enemyIds.length;
                } else if (t.type === 'chest' || t.type === 'card_chest') {
                    totalChests++;
                    if (t.cleared) openedChests++;
                }
            }
        }

        const floorDef = FLOOR_MAPS[`floor_${this.state.floorIndex + 1}`];
        const nextFloorDef = FLOOR_MAPS[`floor_${this.state.floorIndex + 2}`];

        // 填充确认窗口内容
        document.getElementById('exit-floor-name').textContent = `${this.state.floorIndex + 1} - ${floorDef.name}`;
        document.getElementById('exit-keys').textContent = `${this.state.keys}/${this.state.exitKeysRequired}`;
        document.getElementById('exit-monsters').textContent = `${defeatedMonsters}/${totalMonsters}`;
        document.getElementById('exit-chests').textContent = `${openedChests}/${totalChests}`;
        document.getElementById('exit-hp').textContent = `${Game.state.player.hp}/${Game.state.player.maxHp}`;
        document.getElementById('exit-gold').textContent = this.state.gold;
        document.getElementById('exit-next-floor').textContent = nextFloorDef ? nextFloorDef.name : '完成';

        // 保存出口位置，用于确认后移动
        this._pendingExit = { row: newR, col: newC };

        // 显示弹窗
        const modal = document.getElementById('exit-modal');
        if (modal) modal.classList.add('active');
    },

    /**
     * 确认离开 → 消耗钥匙 + 进入下一层
     */
    confirmExit() {
        const pending = this._pendingExit;
        if (!pending) return;

        // 关闭弹窗
        document.getElementById('exit-modal').classList.remove('active');

        // 消耗钥匙（F4不需要钥匙）
        this.state.keys -= this.state.exitKeysRequired;
        const tile = this.state.tiles[pending.row][pending.col];
        tile.cleared = true;

        // 移动玩家到出口
        this.state.playerPos = { row: pending.row, col: pending.col };
        this._pendingExit = null;

        this.addLog('system', `🔓 出口解锁！`);
        this.renderMap();
        this.renderExploreHUD();

        // F4：显示最终通关；其他层：显示楼层完成
        if (this.state.floorIndex >= 3) {
            this.showFinalVictory();
        } else {
            this.showFloorComplete();
        }
    },

    /**
     * 取消离开 → 不消耗钥匙，继续探索
     */
    cancelExit() {
        document.getElementById('exit-modal').classList.remove('active');
        this._pendingExit = null;
        this.addLog('system', '🚶 继续探索本层');
    },

    /**
     * 楼层完成 → 显示"进入下一层"按钮
     */
    showFloorComplete() {
        Game.showScreen('result-screen');
        const resultScreen = document.getElementById('result-screen');
        resultScreen.classList.add('victory');
        resultScreen.classList.remove('defeat');

        const floorDef = FLOOR_MAPS[`floor_${this.state.floorIndex + 1}`];
        const nextFloorDef = FLOOR_MAPS[`floor_${this.state.floorIndex + 2}`];

        document.getElementById('result-icon').textContent = '🚪';
        document.getElementById('result-title').textContent = `第 ${this.state.floorIndex + 1} 层「${floorDef.name}」完成！`;
        document.getElementById('result-desc').textContent =
            `累计拾取 ${this.state.totalCollectedKeys} 把钥匙 · 持有 ${this.state.gold} 金币 · 生命 ${Game.state.player.hp}/${Game.state.player.maxHp}`;

        // 显示"进入下一层"按钮
        const nextBtn = document.getElementById('next-floor-btn');
        if (nextFloorDef) {
            nextBtn.style.display = 'inline-block';
            nextBtn.textContent = `进入下一层「${nextFloorDef.name}」→`;
            nextBtn.onclick = () => this.enterNextFloor();
        } else {
            nextBtn.style.display = 'none';
        }

        // ⚠️ 关键修复：覆盖"重新挑战本层"按钮，防止错误调用 restartBattle()
        const restartBtn = document.getElementById('restart-floor-btn');
        if (restartBtn) {
            restartBtn.textContent = '🔄 重新挑战本层';
            restartBtn.onclick = () => {
                Game.state.gameMode = 'explore';  // 确保仍为地图探索模式
                this.retryFloor();
            };
        }
    },

    /**
     * 进入下一层（保留玩家 HP/金币/卡组）
     */
    enterNextFloor() {
        this.state.floorIndex++;
        this.loadFloor(this.state.floorIndex);
        this.state.active = true;
        Game.showScreen('map-screen');
        const floorDef = FLOOR_MAPS[`floor_${this.state.floorIndex + 1}`];
        this.addLog('system', `🏰 进入第 ${this.state.floorIndex + 1} 层「${floorDef.name}」`);
        this.renderMap();
        this.renderExploreHUD();
    },

    showFinalVictory() {
        Game.showScreen('result-screen');
        const resultScreen = document.getElementById('result-screen');
        resultScreen.classList.add('victory');
        resultScreen.classList.remove('defeat');
        document.getElementById('result-icon').textContent = '👑';
        document.getElementById('result-title').textContent = '🏆 通关地下城！';

        document.getElementById('restart-floor-btn').onclick = () => this.retryFloor();
        document.getElementById('result-desc').textContent =
            `你击败了深渊领主，征服了整座地下城！\n` +
            `剩余生命：${Game.state.player.hp}/${Game.state.player.maxHp} · 金币：${this.state.gold} · 卡组：${Game.state.permanentDeck.length} 张\n` +
            `击败怪物：${this.state.defeatedEnemies} · 累计钥匙：${this.state.totalCollectedKeys}`;
        document.getElementById('next-floor-btn').style.display = 'none';
    },

    // ============================================================
    // 战斗衔接
    // ============================================================

    enterBattleAt(row, col) {
        const tile = this.state.tiles[row][col];
        if (!tile || tile.type !== 'monster' || tile.cleared) return;

        const enemyIds = tile.data.enemyIds;
        const enemyNames = enemyIds.map(id => {
            const def = window.ENEMIES[id];
            return def ? def.icon + ' ' + def.name : id;
        }).join(' + ');

        this.addLog('system', `⚔️ 遭遇战斗！${enemyNames}`);

        this.hideMonsterPreview();
        this.state.battlePending = { enemyIds, reward: this.battleReward(tile), tilePos: { row, col } };
        Game.startBattleFromMap(enemyIds);
    },

    /**
     * 战斗结束后回到地图
     * ⚠️ 修复：不再直接返回地图，而是走"战斗胜利 → 三选一奖励 → 返回地图"流程
     */
    resumeAfterBattle(result) {
        const pending = this.state.battlePending;

        if (result === 'victory' && pending) {
            // 标记怪物格子为已清除
            const tile = this.state.tiles[pending.tilePos.row][pending.tilePos.col];
            tile.cleared = true;
            tile.type = 'floor';

            // ⚠️ V0.4: 精英怪给30金币，普通怪给10金币，Boss给100
            const { boss: isBoss, gold: goldReward } = pending.reward;
            this.state.defeatedEnemies += pending.enemyIds.length;
            this.state.gold += goldReward;
            this.addLog('player', `💰 击败怪物，获得 ${goldReward} 金币！`);

            // 把玩家移到原怪物位置
            this.state.playerPos = { ...pending.tilePos };

            // ⚠️ 检查是否击败了最终Boss
            if (this.state.floorIndex >= 3 && isBoss) {
                this.state.bossDefeated = true;
                this.addLog('system', `👑 深渊领主已被击败！出口已解锁！`);
            }
        }

        this.state.battlePending = null;

        Game.showScreen('map-screen');
        this.renderMap();
        this.renderExploreHUD();
    },

    // ============================================================
    // 商人系统
    // ============================================================
    openShop() {
        // 渲染商店界面
        const modal = document.getElementById('shop-modal');
        if (!modal) return;

        const itemsList = document.getElementById('shop-items-list');
        const goldEl = document.getElementById('shop-gold-display');
        if (goldEl) goldEl.textContent = this.state.gold;

        const floorIdx = this.state.floorIndex;

        itemsList.innerHTML = Object.values(SHOP_ITEMS).map(item => {
            const bought = this.state.boughtItems[item.id];
            const canAfford = this.state.gold >= item.cost;
            const isPotionFull = item.id === 'potion' && Game.state.player.hp >= Game.state.player.maxHp;
            const disabled = bought || !canAfford || isPotionFull;
            let btnText = bought ? '已售罄' : (isPotionFull ? '生命已满' : (canAfford ? '购买' : '金币不足'));
            return `<div class="shop-item ${bought ? 'sold-out' : ''}">
                <div class="shop-item-info">
                    <div class="shop-item-name">${item.name}</div>
                    <div class="shop-item-desc">${item.desc}</div>
                </div>
                <div class="shop-item-action">
                    <span class="shop-item-cost">💰${item.cost}</span>
                    <button class="btn btn-small btn-primary shop-buy-btn" 
                            onclick="GameMap.buyItem('${item.id}')"
                            ${disabled ? 'disabled' : ''}>
                        ${btnText}
                    </button>
                </div>
            </div>`;
        }).join('');

        modal.classList.add('active');
    },

    closeShop() {
        const modal = document.getElementById('shop-modal');
        if (modal) modal.classList.remove('active');
        this.renderExploreHUD();
    },

    buyItem(itemId) {
        const item = SHOP_ITEMS[itemId];
        if (!item) return;

        // ⚠️ 防重复点击：如果正在处理中，直接返回
        if (this._buying) return;

        // 已买过？
        if (this.state.boughtItems[itemId]) {
            this.addLog('system', `❌ ${item.name} 已经购买过了`);
            return;
        }

        // 金币不足？
        if (this.state.gold < item.cost) {
            this.addLog('system', `❌ 金币不足！需要 ${item.cost}，当前 ${this.state.gold}`);
            return;
        }

        // 特殊处理：生命药水满血时禁止
        if (itemId === 'potion' && Game.state.player.hp >= Game.state.player.maxHp) {
            this.addLog('system', `❌ 生命值已满，无需购买生命药水`);
            return;
        }

        // 特殊处理：移除卡牌需要先弹窗选择，确认后才扣费
        if (itemId === 'remove_card') {
            if (Game.state.permanentDeck.length <= 5) {
                this.addLog('system', `❌ 卡组不能少于 5 张！`);
                return;
            }
            this._buying = true;  // 锁定，防止重复
            this.showRemoveCardUI();
            return;
        }

        // 普通商品：扣费 → 执行效果
        this.state.gold -= item.cost;
        this.state.boughtItems[itemId] = true;
        // ⚠️ 按楼层保存商人库存
        const floorIdx = this.state.floorIndex;
        if (!this.state.floorBoughtItems[floorIdx]) this.state.floorBoughtItems[floorIdx] = {};
        this.state.floorBoughtItems[floorIdx][itemId] = true;

        item.effect(this);
        this.addLog('player', `✅ 购买 ${item.name}（-${item.cost} 金币）`);
        this.openShop();  // 刷新商店界面（不关闭）
        this.renderExploreHUD();
    },

    /**
     * 显示获得卡牌的弹窗
     */
    showCardObtained(card) {
        // 用 deck-modal 显示获得的卡牌
        const listEl = document.getElementById('deck-list');
        const modal = document.getElementById('deck-modal');
        if (!listEl || !modal) return;

        listEl.innerHTML = `
            <div class="deck-row" style="flex-direction:column;align-items:center;padding:15px;">
                <div style="font-size:40px;margin-bottom:8px;">${card.icon}</div>
                <div style="font-size:18px;font-weight:bold;margin-bottom:4px;">${card.name}</div>
                <div style="color:var(--accent-yellow);margin-bottom:4px;">费用: ${card.cost}</div>
                <div style="color:var(--text-secondary);text-align:center;">${card.description}</div>
                <button class="btn btn-primary" style="margin-top:15px;" onclick="GameMap.closeDeck()">✓ 确定</button>
            </div>
        `;
        modal.classList.add('active');
    },

    /**
     * 显示移除卡牌 UI
     */
    showRemoveCardUI() {
        const deck = Game.state.permanentDeck;  // ⚠️ 修正：permanentDeck 在 Game.state 中
        const counts = {};
        deck.forEach(id => counts[id] = (counts[id] || 0) + 1);

        // 不能移除最后 5 张
        if (deck.length <= 5) {
            this.addLog('system', '❌ 卡组不能少于 5 张！');
            this._buying = false;
            return;
        }

        const listEl = document.getElementById('deck-list');
        const modal = document.getElementById('deck-modal');
        if (!listEl || !modal) return;

        const rows = Object.keys(counts).map(id => {
            const def = CARDS[id];
            if (!def) return '';
            return `<div class="deck-row">
                <span class="deck-count">×${counts[id]}</span>
                <span class="deck-icon">${def.icon}</span>
                <span class="deck-name">${def.name}</span>
                <span style="color:var(--text-secondary);font-size:12px;">${def.cost}费 ${def.description}</span>
                <button class="btn btn-small btn-secondary" onclick="GameMap.confirmRemoveCard('${id}')">移除</button>
            </div>`;
        }).join('');

        listEl.innerHTML = rows + `
            <div style="text-align:center;padding:10px;">
                <button class="btn btn-secondary" onclick="GameMap.cancelRemoveCard()">取消</button>
            </div>
        `;
        modal.classList.add('active');
    },

    /**
     * 确认移除卡牌（扣费 + 移除）
     */
    confirmRemoveCard(cardId) {
        if (!this._buying || this.state.boughtItems.remove_card || this.state.gold < SHOP_ITEMS.remove_card.cost) return;
        const deck = Game.state.permanentDeck;
        const idx = deck.indexOf(cardId);
        if (idx < 0) return;

        // ⚠️ 卡组数量保护
        if (deck.length <= 5) {
            this.addLog('system', '❌ 卡组不能少于 5 张！');
            return;
        }

        // 扣费
        const item = SHOP_ITEMS.remove_card;
        this.state.gold -= item.cost;
        this.state.boughtItems[item.id] = true;
        // ⚠️ 按楼层保存
        const floorIdx = this.state.floorIndex;
        if (!this.state.floorBoughtItems[floorIdx]) this.state.floorBoughtItems[floorIdx] = {};
        this.state.floorBoughtItems[floorIdx][item.id] = true;

        // 移除卡牌
        deck.splice(idx, 1);
        this.addLog('player', `🗑️ 移除卡牌：${CARDS[cardId].name}（-${item.cost} 金币）`);

        this._buying = false;
        this.closeDeck();
        this.openShop();  // 刷新商店
        this.renderExploreHUD();
    },

    /**
     * 取消移除卡牌（不扣费）
     */
    cancelRemoveCard() {
        this._buying = false;
        this.closeDeck();
        this.addLog('system', '🚫 取消移除卡牌，未扣除金币');
    },

    closeDeck() {
        const modal = document.getElementById('deck-modal');
        if (modal) modal.classList.remove('active');
    },

    healPlayer(amount) {
        const player = Game.state.player;
        const before = player.hp;
        player.hp = Math.min(player.maxHp, player.hp + amount);
        const actual = player.hp - before;
        if (actual > 0) this.addLog('player', `💚 恢复 ${actual} HP`);
    },

    // ============================================================
    // 日志
    // ============================================================
    addLog(type, text) {
        this.state.exploreLog.push({ type, text, time: Date.now() });
        if (this.state.exploreLog.length > 50) this.state.exploreLog.shift();
        this.renderExploreLog();
    },

    // ============================================================
    // 渲染
    // ============================================================
    renderMap() {
        const grid = document.getElementById('map-grid');
        if (!grid) return;

        const { rows, cols, tiles, playerPos } = this.state;
        grid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
        grid.style.gridTemplateRows = `repeat(${rows}, minmax(0, 1fr))`;
        grid.innerHTML = '';

        // ========== ⚠️ 动态计算格子尺寸 ==========
        // 思路：读取 .map-container 的实际可用宽高 → 扣除 padding/gap → 算出最大正方形边长
        // 保证所有行和列完整显示，不被 overflow 截断
        this.calcTileSize();

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const tile = tiles[r][c];
                const isPlayer = r === playerPos.row && c === playerPos.col;
                const div = document.createElement('div');
                div.className = `map-tile ${tile.type}`;
                div.dataset.row = r;
                div.dataset.col = c;

                if (tile.type === 'wall') {
                    div.textContent = '█';
                } else if (isPlayer) {
                    div.textContent = '🧙';
                    div.classList.add('tile-player');
                } else if (tile.type === 'monster' && !tile.cleared) {
                    // 精英怪用不同图标
                    div.textContent = tile.data?.isElite ? '👺' : '👹';
                    if (tile.data?.isElite) div.classList.add('tile-elite');
                    if (this.battleReward(tile).boss) {
                        div.textContent = '👑';
                        div.classList.add('tile-boss');
                    }
                } else if (tile.type === 'key_yellow' && !tile.cleared) {
                    div.textContent = '🟡';
                } else if (tile.type === 'key_blue' && !tile.cleared) {
                    div.textContent = '🔵';
                } else if (tile.type === 'key_red' && !tile.cleared) {
                    div.textContent = '🔴';
                } else if (tile.type === 'door_blue' && !tile.cleared) {
                    div.textContent = '🚪';
                    div.classList.add('door-blue');
                } else if (tile.type === 'door_red' && !tile.cleared) {
                    div.textContent = '🚪';
                    div.classList.add('door-red');
                } else if (tile.type === 'card_chest' && !tile.cleared) {
                    div.textContent = '🎴';
                } else if (tile.type === 'chest' && !tile.cleared) {
                    div.textContent = '📦';
                } else if (tile.type === 'exit') {
                    div.textContent = tile.cleared ? '🚪' : '🔒';
                } else if (tile.type === 'merchant') {
                    div.textContent = '🧑‍⚖️';
                } else if (tile.type === 'rest') {
                    div.textContent = this.state.restUsed ? '🏕️' : '⛺';
                } else if (tile.type === 'trap') {
                    div.textContent = tile.data.activated ? '✅' : '🔧';
                } else if (tile.type === 'trap_door') {
                    div.textContent = tile.data.open ? '🟩' : '🚧';
                } else if (tile.type === 'event' && !tile.cleared) {
                    div.textContent = '❓';
                } else {
                    div.textContent = '';
                }

                // ⚠️ 怪物悬停信息预览
                if (tile.type === 'monster' && !tile.cleared && tile.data?.enemyIds) {
                    div.addEventListener('mouseenter', () => this.showMonsterPreview(tile));
                    div.addEventListener('mouseleave', () => this.hideMonsterPreview());
                }

                div.addEventListener('click', () => this.clickTile(r, c));
                grid.appendChild(div);
            }
        }
    },

    /**
     * 根据 .map-container 实际可用空间动态计算格子尺寸
     * 关键：扣除 padding、gap，取宽高两个方向的约束最小值
     */
    calcTileSize() {
        const container = document.querySelector('.map-container');
        const grid = document.getElementById('map-grid');
        if (!container || !grid) return;

        const { rows, cols } = this.state;

        // 获取容器可用宽高（扣除 padding）
        const containerWidth = container.clientWidth - 8;  // 减 padding 4*2
        const containerHeight = container.clientHeight - 8;

        // grid gap
        const gap = parseFloat(getComputedStyle(grid).columnGap) || 0;
        // 计算理论最大格子边长：width/cols vs height/rows，取较小值
        // 还要减去 gap 的影响：每行/每列有 (cols-1) 个 gap
        const tileWidth = Math.floor((containerWidth - (cols - 1) * gap) / cols);
        const tileHeight = Math.floor((containerHeight - (rows - 1) * gap) / rows);

        // 取较小值保证正方形 + 完整显示
        let tileSize = Math.min(tileWidth, tileHeight);

        // 兜底：极小窗口至少 20px，超出就允许容器滚动
        tileSize = Math.max(tileSize, 20);

        // 应用：grid 的总尺寸 = tileSize * cols + (cols-1)*gap
        const gridWidth = tileSize * cols + (cols - 1) * gap;
        const gridHeight = tileSize * rows + (rows - 1) * gap;

        grid.style.width = gridWidth + 'px';
        grid.style.height = gridHeight + 'px';

        // 通过 CSS 变量设置图标字号（随格子大小缩放）
        const fontSize = Math.floor(tileSize * 0.6);
        document.documentElement.style.setProperty('--tile-font-size', fontSize + 'px');
    },

    renderExploreHUD() {
        const floorDef = FLOOR_MAPS[`floor_${this.state.floorIndex + 1}`];
        const floorEl = document.getElementById('explore-floor');
        if (floorEl) floorEl.textContent = `${this.state.floorIndex + 1} - ${floorDef?.name || ''}`;

        const hpEl = document.getElementById('explore-hp-text');
        if (hpEl && Game.state.player) {
            hpEl.textContent = `${Game.state.player.hp}/${Game.state.player.maxHp}`;
        }
        const goldEl = document.getElementById('explore-gold');
        if (goldEl) goldEl.textContent = this.state.gold;

        // 黄色钥匙（出口钥匙）
        const keysEl = document.getElementById('explore-keys');
        if (keysEl) keysEl.textContent = `${this.state.keys}/${this.state.exitKeysRequired}`;

        // V0.4: 蓝/红钥匙
        const blueEl = document.getElementById('explore-keys-blue');
        if (blueEl) blueEl.textContent = this.state.keys_blue || 0;
        const redEl = document.getElementById('explore-keys-red');
        if (redEl) redEl.textContent = this.state.keys_red || 0;

        // 侧栏钥匙进度
        const sideY = document.getElementById('sidebar-yellow-keys');
        if (sideY) sideY.textContent = `${this.state.keys}/${this.state.exitKeysRequired}`;
        const sideB = document.getElementById('sidebar-blue-keys');
        if (sideB) sideB.textContent = this.state.keys_blue || 0;
        const sideR = document.getElementById('sidebar-red-keys');
        if (sideR) sideR.textContent = this.state.keys_red || 0;

        // 探索目标
        const goalEl = document.getElementById('explore-goal');
        if (goalEl) {
            if (this.state.floorIndex >= 3) {
                goalEl.textContent = this.state.bossDefeated ? '👑 已击败深渊领主！前往出口通关' : '👹 击败深渊领主解锁出口';
            } else {
                goalEl.textContent = this.state.keys >= this.state.exitKeysRequired ? '黄钥匙已集齐，可前往出口或继续探索' : `收集 ${this.state.exitKeysRequired} 把黄钥匙。蓝门选牌，精英可选。`;
            }
        }
    },

    renderExploreLog() {
        const el = document.getElementById('explore-log-content');
        if (!el) return;
        el.innerHTML = this.state.exploreLog
            .map(e => `<div class="log-entry ${e.type}">${e.text}</div>`)
            .join('');
        el.scrollTop = el.scrollHeight;
    },

    backToMenu() {
        this.state.active = false;
        Game.showScreen('menu-screen');
    }
};

window.GameMap = GameMap;
window.FLOOR_MAPS = FLOOR_MAPS;
window.SHOP_ITEMS = SHOP_ITEMS;
