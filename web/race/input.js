import {controls} from './rules.js';

const bindings={
    KeyW:'boost',ArrowUp:'boost',KeyS:'brake',ArrowDown:'brake',Space:'brake',
    KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyR:'up',KeyF:'down'
};
export function racingInput(stage,enabled,exit) {
    const pressed=new Map(),keys=stage.querySelectorAll('[data-pilot]');
    const active=key=>[...pressed.values()].includes(key);
    function draw(){for (const key of keys) key.classList.toggle('engaged',active(key.dataset.pilot));}
    function clear(){pressed.clear();draw();}
    function release(id){if (pressed.delete(id)) draw();}
    for(const key of keys) {
        key.onpointerdown=e=>{
            if(!enabled()) return;
            e.preventDefault();key.setPointerCapture(e.pointerId);
            pressed.set(e.pointerId,key.dataset.pilot);draw();
        };
        key.onlostpointercapture=key.onpointercancel=key.onpointerup=e=>release(e.pointerId);
        key.oncontextmenu=e=>e.preventDefault();
    }
    window.addEventListener('keydown',e=>{
        if (stage.hidden||document.activeElement?.tagName==='INPUT'||e.metaKey||e.ctrlKey||e.altKey) return;
        if(e.code==='Escape'&&!e.repeat) {exit();return;}
        if(!enabled()||!bindings[e.code])return;
        e.preventDefault();
        if(!e.repeat){pressed.set(e.code,bindings[e.code]);draw();}
    });
    window.addEventListener('keyup',e=>release(e.code));
    window.addEventListener('blur',clear);
    document.addEventListener('visibilitychange',()=>{if(document.hidden) clear();});
    return {clear,read:()=>controls({power:active('brake')?-1:+active('boost'),
        steer:active('right')-active('left'),lift:active('up')-active('down')})};
}
