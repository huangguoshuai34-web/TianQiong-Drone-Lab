import {icon} from '../vendor/lucide.js';

export function createMapPicker({entry,canEnter,notify,onEnter,onExit,train}) {
    const root=document.createElement('section');
    root.className='race-shell';
    root.hidden=true;
    root.setAttribute('aria-label','模拟飞行');
    root.innerHTML=`<div class="race-picker" role="dialog" aria-labelledby="map-title">
        <header><button class="race-icon" title="返回" aria-label="返回" data-back>${icon('chevron-right')}</button>
        <h1 id="map-title">选择飞行地图</h1></header>
        <div class="race-maps">
        <button data-campus><img src="race/training.jpg" alt=""><span class="race-tag">${icon('graduation-cap')} 单人训练</span>
            <strong>飞行训练场</strong><small>基础训练 · 航线闯关</small>${icon('arrow-up-right')}</button>
        <button data-circuit><img src="race/circuit.jpg" alt=""><span class="race-tag">${icon('timer')} 个人计时</span>
            <strong>云岭竞速场</strong><small>双圈竞速 · 25 m/s</small>${icon('arrow-up-right')}</button>
        </div><p role="status"></p></div><div class="race-stage" hidden></div>`;
    document.body.append(root);
    const picker=root.firstElementChild,stage=root.lastElementChild;
    const back=picker.querySelector('[data-back]'),circuit=picker.querySelector('[data-circuit]');
    let racing,token=0;
    function open() {
        if (!root.hidden) return;
        const missing=canEnter();
        if (missing.length) {notify('请先完成组装，再模拟飞行：'+missing.join('、'));return;}
        onEnter();
        root.hidden=false;
        document.body.classList.add('in-flight');
        picker.querySelector('[data-campus]').focus();
    }
    function showMaps() {
        token++;
        racing?.leave();
        stage.hidden=true;
        picker.hidden=false;
        circuit.focus();
    }
    function close() {
        showMaps();
        root.hidden=true;
        document.body.classList.remove('in-flight');
        onExit();
        entry.focus();
    }
    async function race() {
        const id=++token;
        const message=picker.querySelector('p');
        message.textContent='正在加载赛道…';
        try {
            const {createRace}=await import('./race.js');
            if (id!==token) return;
            racing??=createRace(stage,showMaps);
            stage.hidden=false;
            picker.hidden=true;
            await racing.enter();
            if (id===token) message.textContent='';
        } catch (err) {
            if (id!==token) return;
            console.error(err);
            showMaps();
            message.textContent='赛道载入失败，请检查模型文件后重试。';
        }
    }
    back.onclick=close;
    picker.querySelector('[data-campus]').onclick=()=>{close();train();};
    circuit.onclick=()=>race();
    window.addEventListener('keydown',e=>{
        if (!root.hidden && !picker.hidden && e.key==='Escape') close();
    });
    return {open,get active(){return !root.hidden;},snapshot:()=>stage.hidden?{active:true,mode:'picker'}:racing.snapshot()};
}
