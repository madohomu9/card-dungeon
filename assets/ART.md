# 《卡牌地下城》V0.6.4 美术素材说明

本项目使用 16-bit 暗黑奇幻风格。所有 PNG 均随项目分发，本地运行不需要联网、账户、生成模型或 API 密钥。

## 来源、作者与使用范围

- **主体插画**由 OpenAI 内置图像生成工具根据本项目需求生成，Codex 负责提示词、图集检查和切片。使用 Windows 自带的 System.Drawing 按实际分区裁出 PNG，保留透明通道并缩小到游戏展示尺寸。属于 AI 辅助创作，并非逐像素手绘。角色边缘可能有少量抗锯齿。生成输出的使用依所用服务条款和学校的 AI 素材披露要求执行。没有采用第三方游戏的原图或外部素材包，不对生成内容的独占性作保证。
- **32×32 图块、物品、边角及闪光**由 Codex 为本项目编写本地 Node.js 像素绘制脚本生成，按像素阵列、调色板和固定种子绘制，使用 Node 内置 zlib 压缩成 PNG。作为项目自制素材沿用项目 README 的 MIT 声明。制作脚本在开发过程中运行，运行游戏只需 PNG。
- 未购买素材，未引入外部字体或外链图片。文字使用设备自带中文字体，跨系统字形会有差异。

## 随项目提交的素材清单

本版共 105 张 PNG，合计 8,023,659 字节。其中 42 张来自六份生成图像，63 张由本地像素绘制脚本生成。图集提示词列于文末。游戏通过相对路径加载成品，无需生成时的原图集和脚本。

| 制作记录 | 对应成品 | 数量 |
|---|---|---:|
| actors | characters 和 enemies 下全部角色 | 9 |
| world | backgrounds/floor1.png 至 floor4.png | 4 |
| cards | V0.5 原有卡面 | 9 |
| cards-v06 | cards 新增卡面，按下方图集顺序 | 16 |
| menu | backgrounds/gate.png | 1 |
| events | backgrounds 下 merchant、alchemist、altar | 3 |
| 本地绘制 | tiles、items、ui、effects 下全部文件 | 63 |

**授权记录范围**　项目 README 中的 MIT 声明用于本项目代码与自制像素图。生成插画另按生成服务的适用条款使用，未附第三方商业素材的许可证或转授权。课设报告建议标明 AI 辅助生成、图集切片、本地程序绘制及人工验收各自的工作范围。

## 目录

| 相对目录 | 内容 |
|---|---|
| backgrounds | gate 主菜单与结算背景、floor1–4 战斗场景、merchant / alchemist / altar 插画 |
| characters | knight、merchant 透明角色 |
| enemies | 以 enemies.js 的七个真实敌人 ID 命名 |
| cards | 以 cards.js 的25 个真实卡牌 ID 命名 |
| tiles | 四层地板与石墙，各四种变体，另有暗红地毯 |
| items | 钥匙、门、机关、宝箱、营火、火把、水晶与事件等像素图标 |
| ui、effects | 金币、皇冠、边框角饰、结算闪光及 6 个状态和消耗图标 |

## 生成提示词记录

以下各图集分别使用相应提示词加上共同风格段。原图集不参与运行。

共同风格段

 Original, cohesive meticulously crafted dark medieval fantasy 16-bit pixel art. Authentic low resolution pixel clusters and crisp stair-step contours, visible chunky square pixels, limited jewel-tone colors, deep plum shadows, subtle dithering, beautiful controlled rim lighting. No vector graphics, no soft painting or 3D. No logos, no typography.

### actors

A perfectly aligned production sprite atlas 1536x1024 with EXACTLY THREE COLUMNS AND THREE ROWS of nine isolated full-body videogame battle sprites. Transparent background. Each occupies the middle 78 percent of its own equal square area, safe margins, no overlap. Grid centers x=16.67%,50%,83.33% y=16.67%,50%,83.33%. No gridlines, no text, no frames, no cast shadows. All characters in dramatic 3/4 combat stance facing LEFT except the hero facing RIGHT. Row 1 left to right: silver fully helmeted adventurer knight facing RIGHT crimson scarf flowing left, sword and round shield; vivid green jelly slime monster; one flying purple vampire bat with wide wings. Row 2: undead skeleton soldier holding cleaver and shield; green goblin scout in brown hood with dagger; imposing elite armored orc castle guard with horned helmet and great axe. Row 3: elite hooded purple sorcerer levitating with violet crystal staff; colossal terrifying abyss king in ornate raven black plate with gold crown red cape and flaming red greatsword; mysterious elderly cloaked traveling merchant with enormous backpack and warm lantern, teal and brown fabrics.

### world

A game background atlas of EXACTLY FOUR edge-to-edge panoramic pixel landscapes stacked vertically. Canvas square 1536x1536. Four very wide horizontal strips each precisely one quarter height. No gutters no borders or dividers. Each scene is an empty atmospheric side-on battle stage of 4:1 aspect ratio, a continuous flat stone ground across bottom quarter of EACH strip for characters to stand on, ornate arches and repeating receding stone columns and haunting depth. No characters, no enemies, no writing or UI. TOP strip mossy gray dungeon with iron grates, amber wall torches and cold light shafts. SECOND strip ruined gothic keep hall with giant torn dark red banners, candles and crimson runner on stone floor. THIRD strip indigo arcane catacombs with blue-violet crystals and glowing rune gate, purple mist. BOTTOM strip infernal abyss royal hall, enormous central black and gold throne, lava braziers, blood red light and ashes.

### cards

Square seamless artwork atlas of exactly 9 square spell icons, a perfect 3x3 grid of equally sized full bleed illustrations. No gaps, frames, writing, numbers, UI or characters. Each illustration is a high contrast closeup centered, bright readable object silhouette on rich dark textured contrasting background. Row 1: silver sword slicing diagonally with orange slash trail and sparks; ornate blue steel kite shield blazoned silver cross glowing blue; immense two-handed greatsword vertical crashing into fiery ground. Row 2: pair of parallel bright gold cutting crescents slashing across red; flaming heavy executioner battleaxe red orange impact; gigantic silver rectangular tower shield, gold studs in blue frost. Row 3: crossed short sword and purple gold shield; round emerald green healing potion flask stoppered with cork, green magic wisps; broad sweeping horizontal purple energy sword arc in a violet storm. Every object carefully centered with 10% space near edges.

### menu

Widescreen 16:9 single epic game title background illustration, no text or UI. Dramatic gothic dungeon entrance at night, wide view from inside crumbling torchlit archways. LEFT 40 percent of canvas is shadowy quiet close-up masonry in deep warm dark violet reserved for game menu overlay, restrained detail there. Focus on RIGHT two thirds: a small solitary fully helmeted silver knight in flowing bright crimson cape from behind holding luminous sword, standing on a broken precipice at x=69%, y=72%, gazing at an immense labyrinthine gothic castle with glowing golden windows rising out of a misty ravine in the right half distance. A huge pale orange moon behind jagged spires, layered purple mountains, tattered red banners, hanging chains, stone bridge over chasm, torchlit foreground and glowing embers. Strong silhouette and cinematic visual storytelling. No lettering or borders.

### events

A horizontal 3:1 game illustration atlas with EXACTLY THREE square paintings side by side edge to edge, equal widths, no gutters frames UI words or letters. LEFT square: portrait mysterious kindly bearded traveling merchant in teal hood, bulging backpack, lantern, behind wooden stall with coins and wares in warmly lit ruined castle bazaar. CENTER square: hooded wandering alchemist in burgundy surrounded by smoking green flasks, test tubes, open books and candles in a dark workshop. RIGHT square: ancient tiered stone altar surrounded by violet crystals and candles under a floating purple rune inside underground indigo cavern.

### cards-v06

OpenAI 内置图像生成工具一次生成 1254×1254 的 4×4 图集（生成记录 exec-b60da2c9-e352-4407-a954-a62917ae160f）。按格向内裁去约 5 像素，用 System.Drawing 缩至 164×164。沿用上方生成插画的使用范围。每行由左到右对应以下 ID。

- sunder、execute、whirlwind、fury
- shield_bash、fortress、riposte、rally
- venom、mist、rend、harvest
- roar、focus、surge、drain

ui 下的 poison、bleed、vulnerable、strength、counter、exhaust 为本地程序绘制的 32×32 透明像素图，沿用自制素材声明。

```text
A perfect square 4 by 4 atlas of EXACTLY 16 full bleed square pixel art game card illustrations. 4 equal columns and 4 equal rows. No margins, numbers, words, frames or UI. Each separate square features one centered close-up icon with 15% padding against dark plum textured background. Original 16-bit medieval dark fantasy RPG art, bold readable silhouettes, hard stepped pixel clusters, crisp pixels with dithering, high contrast jewel tones and warm highlights. Left to right row ONE red attack theme: sword breaking a steel breastplate, executioner's heavy axe, spinning silver blades in a whirl of crimson wind, flaming red gauntlet smashing stone. Row TWO silver and blue defense: small round iron shield with impact sparks, huge steel fortress wall with battlements, shield with crossed counterstrike swords, blue rally banner with golden healing cross. Row THREE: green poison dripping dagger, swirling green poison mist with spectral skull, three crimson claw slashes, blood red crescent scythe. Row FOUR gold and violet: golden war horn sounding a roar, violet glowing eye over an open spellbook, gold lightning erupting from purple crystal, glowing red life orb with purple tendrils. Composition perfectly regular, no borders.
```
