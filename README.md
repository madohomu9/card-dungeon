# 代码地下城 (Code Dungeon)

> 一款回合制卡牌游戏，纯 HTML/CSS/JavaScript 实现，适合作为大学课程设计项目。

## 🎮 游戏介绍

你是一名勇敢的冒险者，深入由代码构成的神秘地下城。使用各种卡牌攻击怪物、防御自己，击败所有怪物即可通关！

## ✨ 功能特性

- 🏰 **主菜单系统** - 开始游戏、查看说明
- ⚔️ **回合制战斗** - 玩家回合 vs 怪物回合
- 🃏 **卡牌系统** - 抽牌堆、手牌、弃牌堆，自动洗牌
- 🛡️ **护盾机制** - 护盾优先抵挡伤害
- 💡 **怪物意图** - 提前知晓敌人下一次行动
- 📜 **战斗日志** - 实时记录战斗过程
- 📈 **多层进度** - 8 层地下城，难度递增

## 📁 文件结构

```
card-dungeon/
├── index.html      # 游戏页面
├── style.css       # 界面样式（深色地下城风格）
├── game.js         # 核心游戏逻辑
├── cards.js        # 卡牌配置数据
├── enemies.js      # 怪物配置数据
├── README.md       # 项目说明
└── assets/         # 素材文件夹（预留）
```

## 🚀 运行方式

### 方法一：VS Code + Live Server（推荐）

1. 使用 VS Code 打开项目文件夹
2. 安装 Live Server 扩展（如果还没安装）
3. 右键点击 `index.html`，选择 "Open with Live Server"
4. 浏览器会自动打开游戏页面

### 方法二：Python 简单服务器

```bash
# 进入项目目录
cd card-dungeon

# Python 3
python -m http.server 8000

# 然后在浏览器访问
http://localhost:8000
```

### 方法三：直接打开

直接双击 `index.html` 也能运行（部分浏览器可能需要允许本地文件脚本执行）。

## 🎯 操作说明

| 操作 | 方式 |
|------|------|
| 出牌 | 点击手牌中的卡牌 |
| 选择目标 | 点击怪物卡片（多怪物时） |
| 结束回合 | 点击右下角"结束回合"按钮 |

## 🃏 卡牌一览

| 名称 | 费用 | 类型 | 效果 |
|------|------|------|------|
| ⚔️ 打击 | 1 | 攻击 | 造成 6 点伤害 |
| 🗡️ 重击 | 2 | 攻击 | 造成 12 点伤害 |
| 🛡️ 防御 | 1 | 技能 | 获得 5 点护盾 |

## 👹 怪物一览

| 名称 | HP | 特征 |
|------|----|------|
| 🟢 绿色史莱姆 | 20 | 入门怪，行动简单 |
| 🦇 蝙蝠群 | 25 | 有连续攻击 |
| 💀 骷髅战士 | 35 | 攻守兼备 |
| 👺 哥布林斥候 | 45 | Boss 级别 |

## 🏗️ 架构设计

### 核心模块

```
Game (游戏主控)
├── 状态管理 (state)
│   ├── screen       当前界面
│   ├── turn         回合数
│   ├── floor        当前层数
│   ├── player       玩家数据
│   ├── enemies      怪物列表
│   ├── drawPile     抽牌堆
│   ├── hand         手牌
│   ├── discardPile  弃牌堆
│   └── battleLog    战斗日志
├── 回合系统
│   ├── startPlayerTurn()
│   ├── endPlayerTurn()
│   └── enemyTurn()
├── 战斗逻辑
│   ├── dealDamageToEnemy()
│   ├── dealDamageToPlayer()
│   └── gainShield()
├── 卡牌操作
│   ├── drawCards()
│   └── playCard()
└── UI渲染
    ├── renderBattle()
    ├── renderPlayer()
    ├── renderEnemies()
    ├── renderCards()
    └── renderLog()
```

### 数据流

```
配置数据 (cards.js / enemies.js)
    ↓
构建初始状态 (buildStarterDeck / createEnemyInstance)
    ↓
游戏主循环 (Game.state)
    ↓
卡牌执行 → 伤害/护盾计算 → UI渲染更新
    ↓
状态变更 → 检查胜负 → 下一回合
```

## 🛠️ 开发规范

- 纯原生 HTML/CSS/JavaScript，无外部依赖
- 配置数据与核心逻辑分离（`cards.js` / `enemies.js`）
- 关键代码添加中文注释
- 预留素材文件夹，方便后续替换美术资源
- 深色复古像素风格 UI

## 📝 后续扩展方向

- [ ] 更多卡牌和怪物
- [ ] 遗物系统
- [ ] 商店系统
- [ ] 地图选择
- [ ] 音效和动画
- [ ] 存档功能
- [ ] 难度选择

## 📄 License

MIT License - 仅供学习交流使用
