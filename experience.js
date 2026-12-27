// 引导偏好独立于冒险存档。读写受限时仅本次页面内记忆。
const Guide = {
    locked:false, memory:new Set(),
    pages:{
        map:[
            ['移动与战斗','用 WASD 或方向键移动，也可以点击上下左右相邻的格子。遇到怪物会进入卡牌战斗。','.map-container'],
            ['收集钥匙','前三层收齐黄钥匙再去出口。蓝钥匙打开选牌房，红钥匙打开可选精英房。踩机关能打开捷径。','.map-hud-right'],
            ['准备决战','在商人处买牌或删牌，休息点恢复生命，神秘事件可交换资源。第四层击败深渊领主，再到出口确认通关。','.map-sidebar-left']
        ],
        battle:[
            ['能量与费用','每回合恢复 3 点能量，抽 5 张牌。卡牌左上角标出费用，0 费牌不需要能量。','.card-area'],
            ['选敌与防守','先点选怪物，再点击攻击牌。头顶显示意图和攻击次数。护盾能抵挡攻击，剩余护盾在下一回合开始清空。','.battle-area'],
            ['结束回合','点结束回合后，剩余手牌进入弃牌堆，敌人依次行动。抽牌堆空时洗入弃牌堆。胜利后可选一张牌加入永久卡组或跳过。','.right-actions']
        ]
    },
    seen(id){
        try{return this.memory.has(id) || localStorage.getItem('card-dungeon.guide.'+id)==='1';}
        catch{return this.memory.has(id);}
    },
    mark(id){
        this.memory.add(id);
        try{localStorage.setItem('card-dungeon.guide.'+id,'1');}catch{}
    },
    tip(id){
        const text={key_blue:'蓝钥匙用于开启本层的选牌房。',key_red:'红门后是可选精英挑战。',trap:'开启的机关门会一直保持畅通。',merchant:'每层商人库存独立，每项只能购买一次。',status:'在卡牌图鉴中点击卡牌可查看状态说明。'};
        if(!Save.active || Dev.active || !text[id] || this.seen(id))return;
        this.mark(id);
        GameMap.addLog('system','提示 · '+text[id]);
    },
    start(id){
        if(this.locked || Dev.active || (id!=='review' && (!Save.active || this.seen(id))))return;
        this.id=id;
        this.steps=id==='review'?[...this.pages.map,...this.pages.battle]:this.pages[id];
        this.index=0;
        this.locked=true;
        this.screen=document.querySelector('.screen.active');
        this.screen.inert=true;
        document.getElementById('guide-modal').classList.add('active');
        this.paint();
    },
    paint(){
        this.highlight?.classList.remove('lit');
        const [title,text,selector]=this.steps[this.index];
        this.highlight=this.id==='review'?null:document.querySelector(selector);
        this.highlight?.classList.add('lit');
        const box=document.getElementById('guide-modal');
        box.dataset.position=selector==='.card-area'||selector==='.right-actions'?'top':'bottom';
        if(this.id==='review')box.dataset.position='center';
        document.getElementById('guide-title').textContent=(this.index+1)+' / '+this.steps.length+' · '+title;
        document.getElementById('guide-text').textContent=text;
        const next=document.getElementById('guide-next');
        next.textContent=this.index+1<this.steps.length?'下一步':this.id==='map'?'开始探索':this.id==='battle'?'开始战斗':'完成';
        next.focus?.();
    },
    next(){if(++this.index<this.steps.length)this.paint();else this.close();},
    close(){
        if(!this.locked)return;
        if(this.id!=='review')this.mark(this.id);
        this.highlight?.classList.remove('lit');
        this.screen.inert=false;
        this.locked=false;
        document.getElementById('guide-modal').classList.remove('active');
    }
};
window.Guide=Guide;
const Display={
    async toggle(){
        try{
            if(document.fullscreenElement)await document.exitFullscreen();
            else if(document.fullscreenEnabled && document.documentElement.requestFullscreen)
                await document.documentElement.requestFullscreen();
            else throw Error();
        }catch{alert('浏览器不支持或未允许全屏，请使用浏览器的全屏菜单。');}
    },
    sync(){
        document.querySelectorAll('.fullscreen').forEach(btn=>btn.textContent=document.fullscreenElement?'⊟ 退出全屏':'⛶ 全屏');
        if(Game.state.screen==='map')requestAnimationFrame(()=>GameMap.calcTileSize());
    }
};
window.Display=Display;
document.addEventListener('fullscreenchange',()=>Display.sync());
document.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||document.fullscreenElement)return;
    const active=id=>document.getElementById(id).classList.contains('active');
    if(Guide.locked)Guide.close();
    else if(active('card-detail'))document.getElementById('card-detail').classList.remove('active');
    else if(active('deck-modal'))Game.closeDeck();
    else if(active('dev-modal'))Dev.close();
});
// 阻止键盘焦点穿过弹窗，尤其避免在编辑调试参数时激活背后的正式冒险按钮。
document.addEventListener('DOMContentLoaded',()=>{
    const panels=[...document.querySelectorAll('.deck-modal')];
    const sync=()=>{
        const visible=panels.filter(node=>node.classList.contains('active'));
        const top=visible.sort((a,b)=>Number(getComputedStyle(b).zIndex)-Number(getComputedStyle(a).zIndex))[0];
        document.querySelectorAll('.screen').forEach(node=>node.inert=!!top);
        for(const node of panels)node.inert=!!top && node!==top && visible.includes(node);
        if(top && !top.contains(document.activeElement))top.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
    };
    const observer=new MutationObserver(sync);
    for(const panel of panels)observer.observe(panel,{attributes:true,attributeFilter:['class']});
});
