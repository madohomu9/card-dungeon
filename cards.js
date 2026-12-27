/**
 * cards.js - 卡牌配置数据
 * 所有卡牌的静态定义，与核心逻辑分离便于扩展
 * 每张卡牌包含：id、名称、费用、类型、效果描述、效果函数
 */

function strikeAndStack(game,base,id,layers) {
    const target = game.target();
    game.dealDamageToEnemy(base,target);
    game.stack(target,id,layers);
}

const CARDS = {
    // ========== 攻击卡牌 ==========
    strike: {
        id: 'strike',
        name: '打击',
        cost: 1,
        type: 'attack',
        icon: '⚔️',
        description: '造成 6 点伤害',
        // 执行卡牌效果
        play: (game) => {
            game.dealDamageToEnemy(6);
        }
    },

    heavy_strike: {
        id: 'heavy_strike',
        name: '重击',
        cost: 2,
        type: 'attack',
        icon: '🗡️',
        description: '造成 12 点伤害',
        play: (game) => {
            game.dealDamageToEnemy(12);
        }
    },

    // ========== 防御卡牌 ==========
    defend: {
        id: 'defend',
        name: '防御',
        cost: 1,
        type: 'skill',
        icon: '🛡️',
        description: '获得 5 点护盾',
        play: (game) => {
            game.gainShield(5);
        }
    },

    // ========== 新增：多段攻击 ==========
    combo: {
        id: 'combo',
        name: '连击',
        cost: 1,
        type: 'attack',
        icon: '⚡',
        description: '造成两次 4 点伤害',
        play: (game) => {
            game.dealDamageToEnemy(4);
            game.dealDamageToEnemy(4);
        }
    },

    // ========== 新增：强力攻击 ==========
    heavy_attack: {
        id: 'heavy_attack',
        name: '强力打击',
        cost: 2,
        type: 'attack',
        icon: '💥',
        description: '造成 18 点伤害',
        play: (game) => {
            game.dealDamageToEnemy(18);
        }
    },

    // ========== 新增：强防御 ==========
    iron_wall: {
        id: 'iron_wall',
        name: '坚守',
        cost: 1,
        type: 'skill',
        icon: '🏰',
        description: '获得 9 点护盾',
        play: (game) => {
            game.gainShield(9);
        }
    },

    // ========== 新增：攻守兼备 ==========
    counter_attack: {
        id: 'counter_attack',
        name: '攻守兼备',
        cost: 1,
        type: 'skill',
        icon: '⚔️🛡️',
        description: '造成 5 点伤害并获得 5 点护盾',
        play: (game) => {
            game.dealDamageToEnemy(5);
            game.gainShield(5);
        }
    },

    // ========== 新增：治疗 ==========
    heal: {
        id: 'heal',
        name: '治愈',
        cost: 2,
        type: 'skill',
        icon: '💚',
        description: '恢复 8 点生命',
        play: (game) => {
            game.healPlayer(8);
        }
    },

    // ========== 新增：群体攻击 ==========
    sweep: {
        id: 'sweep',
        name: '横扫',
        cost: 2,
        type: 'attack',
        icon: '🌪️',
        description: '对所有存活怪物造成 8 点伤害',
        play: (game) => {
            game.dealDamageToAllEnemies(8);
        }
    },

    sunder: {
        id: 'sunder', name: '破甲斩', cost: 1, type: 'attack', tone: 'blade',
        description: '7伤害，施加2层易伤',
        play: g => strikeAndStack(g,7,'vulnerable',2)
    },
    execute: {
        id: 'execute', name: '处决', cost: 2, type: 'attack', tone: 'blade',
        description: '14伤害，目标生命低于30%时翻倍',
        play: g => g.dealDamageToEnemy(g.target().hp*10 < g.target().maxHp*3 ? 28 : 14)
    },
    whirlwind: {
        id: 'whirlwind', name: '旋风斩', cost: 2, type: 'attack', tone: 'blade',
        description: '全体10伤害',
        play: g => g.dealDamageToAllEnemies(10)
    },
    fury: {
        id: 'fury', name: '狂怒打击', cost: 1, type: 'attack', tone: 'blade',
        description: '10伤害，自损2血，生命≤2禁用', canPlay: p => p.hp > 2,
        play: g => { g.hit(g.state.player,2,'狂怒',true); g.dealDamageToEnemy(10); }
    },
    shield_bash: {
        id: 'shield_bash', name: '盾击', cost: 1, type: 'attack', tone: 'armor',
        description: '按盾攻击，基础至多20，不扣盾',
        play: g => g.dealDamageToEnemy(Math.min(20,g.state.player.shield))
    },
    fortress: {
        id: 'fortress', name: '铁壁', cost: 2, type: 'skill', tone: 'armor',
        description: '获得18点护盾',
        play: g => g.gainShield(18)
    },
    riposte: {
        id: 'riposte', name: '反击姿态', cost: 1, type: 'skill', tone: 'armor',
        description: '获得5盾，本轮首次受击反击6伤害',
        play: g => { g.gainShield(5); g.setStatus(g.state.player,'counter',6); }
    },
    rally: {
        id: 'rally', name: '重整旗鼓', cost: 1, type: 'skill', tone: 'armor',
        description: '获得4盾，恢复3生命',
        play: g => { g.gainShield(4); g.healPlayer(3); }
    },
    venom: {
        id: 'venom', name: '毒刃', cost: 1, type: 'attack', tone: 'medicine',
        description: '4伤害，施加3层中毒',
        play: g => strikeAndStack(g,4,'poison',3)
    },
    mist: {
        id: 'mist', name: '剧毒迷雾', cost: 2, type: 'skill', tone: 'medicine',
        description: '全体施加4层中毒',
        play: g => g.state.enemies.forEach(e=>g.stack(e,'poison',4))
    },
    rend: {
        id: 'rend', name: '撕裂', cost: 1, type: 'attack', tone: 'blade',
        description: '6伤害，施加3层流血',
        play: g => strikeAndStack(g,6,'bleed',3)
    },
    harvest: {
        id: 'harvest', name: '血之收割', cost: 2, type: 'attack', tone: 'blade',
        description: '8伤害，每层流血额外+2伤害',
        play: g => g.dealDamageToEnemy(8+2*g.target().status.bleed)
    },
    roar: {
        id: 'roar', name: '战斗怒吼', cost: 1, type: 'skill', tone: 'arcane',
        description: '本场力量+2，消耗', exhaust: true,
        play: g => g.stack(g.state.player,'strength',2)
    },
    focus: {
        id: 'focus', name: '集中精神', cost: 0, type: 'skill', tone: 'arcane',
        description: '抽2张牌，消耗', exhaust: true,
        play: g => g.drawCards(2)
    },
    surge: {
        id: 'surge', name: '潜能爆发', cost: 0, type: 'skill', tone: 'arcane',
        description: '本回合能量+2，消耗', exhaust: true,
        play: g => { g.state.player.energy += 2; g.addLog('player','能量 +2'); }
    },
    drain: {
        id: 'drain', name: '生命汲取', cost: 2, type: 'attack', tone: 'arcane',
        description: '10伤害，回复实际扣血的一半，向下取整',
        play: g => g.healPlayer(Math.floor(g.dealDamageToEnemy(10).actual/2))
    },

    // ========== 奖励卡池（战斗胜利后三选一出的卡） ==========
    // 不包含起始卡组中的 strike / defend，让奖励更有价值
    reward_pool: [
        'combo', 'combo',          // 连击（权重 2）
        'heavy_strike',
        'heavy_attack', 'heavy_attack',  // 强力打击（权重 2）
        'iron_wall', 'iron_wall',        // 坚守（权重 2）
        'counter_attack',
        'heal',
        'sweep',
        'sunder','fury','shield_bash','riposte','rally','venom','rend','focus',
        'sunder','shield_bash','riposte','venom','rend','harvest','mist','focus',
        'execute','whirlwind','fortress','harvest','roar','surge','drain'
    ],

    premium_pool: [
        'combo','heavy_attack','iron_wall','counter_attack','heal','sweep',
        'sunder','execute','whirlwind','fury','shield_bash','fortress','riposte','rally',
        'venom','mist','rend','harvest','roar','focus','surge','drain',
        'execute','fortress','mist','harvest','roar','surge','drain'
    ],

    // ========== 基础卡组（玩家初始牌组） ==========
    starter_deck: [
        'strike', 'strike', 'strike', 'strike', 'strike',  // 5 张打击
        'defend', 'defend', 'defend', 'defend',             // 4 张防御
        'heavy_strike'                                       // 1 张重击
    ]
};

/**
 * 根据卡牌ID获取卡牌实例
 * 返回一个浅拷贝，避免战斗中修改配置
 */
function getCardInstance(cardId) {
    const cardDef = CARDS[cardId];
    if (!cardDef) {
        console.error('未找到卡牌:', cardId);
        return null;
    }
    return { ...cardDef };
}

/**
 * 构建起始牌组（抽牌堆）
 * 随机打乱顺序
 */
function buildStarterDeck() {
    const deck = CARDS.starter_deck.map(id => getCardInstance(id));
    return shuffleArray(deck);
}

/**
 * 从奖励池中随机抽取 3 张不重复的卡牌
 */
function generateRewardCards(count = 3, premium = false) {
    // 权重由重复次数决定，抽取时只修改副本。
    const pool = [...(premium ? CARDS.premium_pool : CARDS.reward_pool)];
    const selected = [];

    while (selected.length < count && pool.length > 0) {
        const idx = Math.floor(Math.random() * pool.length);
        const cardId = pool.splice(idx, 1)[0];

        // 保证不重复：如果已选池中没有这张卡，才加入
        if (!selected.includes(cardId)) {
            selected.push(cardId);
        }
    }

    return selected.map(id => getCardInstance(id));
}

/**
 * 从永久卡组复制并洗牌，生成战斗用抽牌堆
 */
function buildBattleDeck(permanentDeck) {
    // permanentDeck 是卡牌 ID 数组
    const deck = permanentDeck.map(id => getCardInstance(id));
    return shuffleArray(deck);
}

/**
 * Fisher-Yates 洗牌算法
 */
function shuffleArray(array) {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

// 导出到全局
window.CARDS = CARDS;
window.getCardInstance = getCardInstance;
window.buildStarterDeck = buildStarterDeck;
window.buildBattleDeck = buildBattleDeck;
window.generateRewardCards = generateRewardCards;
window.shuffleArray = shuffleArray;
