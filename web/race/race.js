import {layout} from './layout.js';
import {createWorld} from './world.js';
import {hud,format} from './hud.js';
import {racingInput} from './input.js';
import {pilot,advance} from './rules.js';

const BEST='tq-ce-yunling-v1';
function readBest() {
    try {
        const value=Number(localStorage.getItem(BEST));
        if(Number.isFinite(value)&&value>0) return value;
    } catch { /* Storage is optional. */ }
    return Infinity;
}

export function createRace(stage,back) {
    stage.innerHTML=layout;
    const $=key=>stage.querySelector(`[data-${key}]`);
    const panel=stage.querySelector('.rc-panel'),instruments=stage.querySelector('.rc-hud');
    const loading=stage.querySelector('.rc-load'),drawHud=hud(stage);
    let world,promise,me,phase='off',overview=false;
    let remaining=0,frameId,last=0,lifetime=0;
    const racing=()=>phase==='countdown'||phase==='running';
    const input=racingInput(stage,racing,exit);
    function show(next) {
        phase=next;
        panel.hidden=racing()||overview;
        instruments.hidden=!racing();
        $('menu').hidden=phase!=='menu';
        $('result').hidden=phase!=='result';
        $('view').setAttribute('aria-pressed',String(overview));
        $('view').title=overview?'跟随视角':'赛道鸟瞰';
        $('view').setAttribute('aria-label',$('view').title);
        stage.classList.toggle('rc-live',racing());
    }
    function menu() {
        me=pilot();input.clear();overview=false;
        const best=readBest();
        $('best').textContent=Number.isFinite(best)?format(best):'--:--.--';
        show('menu');
    }
    function exit() {
        if(overview) {overview=false;show(phase);return;}
        if(racing()) menu();else back();
    }
    function finish() {
        overview=false;input.clear();show('result');
        $('heading').textContent='挑战完成';
        $('final').textContent=format(me.elapsed);
        $('detail').textContent=`过门 ${me.gate} 次　漏门 ${me.misses} 次`;
        if(me.elapsed<readBest()) {
            try {
                localStorage.setItem(BEST,String(me.elapsed));
                $('heading').textContent='本机新纪录';
            } catch { $('detail').textContent+=' · 未能保存'; }
        }
    }
    function start() {
        menu();remaining=3;last=performance.now();show('countdown');
    }
    $('solo').onclick=$('again').onclick=start;
    $('exit').onclick=exit;$('return').onclick=back;
    $('view').onclick=()=>{overview=!overview;show(phase);};
    function frame(now) {
        if(stage.hidden||!world) return;
        let dt=Math.min(.25,Math.max(0,(now-last)/1000));last=now;
        if(phase==='countdown') {
            remaining-=dt;
            if(remaining<=0) {dt=-remaining;show('running');}
        }
        if(phase==='running') {
            advance(me,input.read(),dt);
            if(me.finished) finish();
        }
        if(racing()) {
            $('count').hidden=phase!=='countdown';
            $('count').textContent=Math.max(1,Math.ceil(remaining));
            drawHud(me);
        }
        world.render(me,overview?'overview':racing()?'race':'menu',dt);
        frameId=requestAnimationFrame(frame);
    }
    async function enter() {
        const attempt=++lifetime;
        phase='loading';loading.hidden=false;panel.hidden=instruments.hidden=true;$('view').hidden=true;
        promise??=createWorld(stage.querySelector('.rc-world')).catch(e=>{promise=null;throw e;});
        world=await promise;
        if(attempt!==lifetime) return;
        loading.hidden=true;$('view').hidden=false;menu();
        last=performance.now();frame(last);
    }
    function leave() {
        lifetime++;cancelAnimationFrame(frameId);input.clear();phase='off';
    }
    return {enter,leave,snapshot:()=>({mode:'race',active:true,phase,overview,me:{...me},render:world?.stats()})};
}
