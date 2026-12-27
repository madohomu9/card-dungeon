/**
 * enemies.js - 怪物配置数据
 * 所有怪物的静态定义，与核心逻辑分离便于扩展
 * 每只怪物包含：id、名称、最大HP、图标、行动模式
 */

const ENEMIES = {
    // ========== 史莱姆（入门怪） ==========
    slime: {
        id: 'slime',
        name: '绿色史莱姆',
        maxHp: 20,
        icon: '🟢',
        color: '#4ade80',
        // 行动模式列表，游戏会循环执行
        // type: 'attack' 攻击 / 'defend' 防御 / 'buff' 增益
        actions: [
            { type: 'attack', damage: 5, description: '粘液喷射' },
            { type: 'defend', shield: 4, description: '凝胶护盾' },
            { type: 'attack', damage: 7, description: '撞击' }
        ]
    },

    // ========== 骷髅战士 ==========
    skeleton: {
        id: 'skeleton',
        name: '骷髅战士',
        maxHp: 35,
        icon: '💀',
        color: '#e5e5e5',
        actions: [
            { type: 'attack', damage: 8, description: '骨刃斩击' },
            { type: 'attack', damage: 6, description: '骨刺' },
            { type: 'defend', shield: 6, description: '骨盾' },
            { type: 'attack', damage: 10, description: '狂怒一击' }
        ]
    },

    // ========== 蝙蝠群 ==========
    bats: {
        id: 'bats',
        name: '蝙蝠群',
        maxHp: 25,
        icon: '🦇',
        color: '#a855f7',
        actions: [
            { type: 'attack', damage: 4, times: 2, description: '连续撕咬' }, // 多次攻击
            { type: 'attack', damage: 9, description: '俯冲' },
            { type: 'defend', shield: 3, description: '振翅防御' }
        ]
    },

    // ========== 哥布林 ==========
    goblin: {
        id: 'goblin',
        name: '哥布林斥候',
        maxHp: 45,
        icon: '👺',
        color: '#f97316',
        actions: [
            { type: 'attack', damage: 7, description: '匕首刺击' },
            { type: 'attack', damage: 12, description: '重锤' },
            { type: 'defend', shield: 8, description: '铁皮盾' }
        ]
    },

    // ========== V0.4 精英怪物 ==========
    elite_guard: {
        id: 'elite_guard',
        name: '精英守卫',
        maxHp: 60,
        icon: '👺',
        color: '#9333ea',
        isElite: true,
        actions: [
            { type: 'attack', damage: 14, description: '利刃斩击' },
            { type: 'defend', shield: 12, description: '钢铁防御' },
            { type: 'attack', damage: 8, times: 2, description: '双重打击' }
        ]
    },

    elite_mage: {
        id: 'elite_mage',
        name: '精英法师',
        maxHp: 45,
        icon: '🧙',
        color: '#9333ea',
        isElite: true,
        actions: [
            { type: 'attack', damage: 16, description: '暗影箭' },
            { type: 'defend', shield: 8, description: '魔法护盾' },
            { type: 'attack', damage: 10, description: '法术冲击' }
        ]
    },

    // ========== 深渊领主（最终Boss） ==========
    abyssal_lord: {
        id: 'abyssal_lord',
        name: '深渊领主',
        maxHp: 100,
        icon: '👹',
        color: '#dc2626',
        isBoss: true,
        enrageThreshold: 0.5,      // 血量低于50%触发狂暴
        enraged: false,             // 是否已狂暴（只触发一次）
        enrageDamageBonus: 3,        // 狂暴后攻击+3
        actions: [
            { type: 'attack', damage: 12, description: '重击' },
            { type: 'defend', shield: 10, description: '防御姿态' },
            { type: 'attack', damage: 7, times: 2, description: '连续攻击' },
            { type: 'attack', damage: 9, description: '暗影冲击' }
        ]
    },
    waves: [
        ['slime'],                    // 第1层
        ['slime', 'slime'],           // 第2层
        ['skeleton'],                 // 第3层
        ['bats'],                     // 第4层
        ['skeleton', 'bats'],         // 第5层
        ['goblin'],                   // 第6层 Boss
        ['goblin', 'skeleton'],       // 第7层
        ['slime', 'slime', 'slime']   // 第8层
    ]
};

/**
 * 根据怪物ID创建怪物实例
 */
function createEnemyInstance(enemyId) {
    const def = ENEMIES[enemyId];
    if (!def) {
        console.error('未找到怪物:', enemyId);
        return null;
    }
    return {
        ...def,
        hp: def.maxHp,
        shield: 0,
        actionIndex: 0,
        intent: def.actions[0] // 下一次行动意图
    };
}

/**
 * 获取指定层的怪物波次
 */
function getWaveEnemies(floorIndex) {
    const waveDef = ENEMIES.waves[floorIndex] || ENEMIES.waves[0];
    return waveDef.map(id => createEnemyInstance(id)).filter(e => e !== null);
}

window.ENEMIES = ENEMIES;
window.createEnemyInstance = createEnemyInstance;
window.getWaveEnemies = getWaveEnemies;
