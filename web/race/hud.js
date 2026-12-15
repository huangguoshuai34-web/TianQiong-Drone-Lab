import {GATES,LAPS,LENGTH,TOTAL,FINISH,SPEED,gateFor,clamp} from './rules.js';
import {point} from './track.js';

export function format(t) {
    const pad=n=>String(Math.floor(n)).padStart(2,'0');
    return `${pad(t/60)}:${pad(t%60)}.${pad(t*100%100)}`;
}
const xy=({x,z})=>[180+x*2.05,133+z*2.05];
function trackMap() {
    const canvas=document.createElement('canvas');canvas.width=360;canvas.height=290;
    const c=canvas.getContext('2d');
    c.beginPath();
    for(let s=0;s<LENGTH;s+=2) c.lineTo(...xy(point(s)));
    c.closePath();
    c.lineWidth=17;c.strokeStyle='#d4e8ff';c.stroke();
    c.lineWidth=12;c.strokeStyle='#3d556b';c.stroke();
    for(const g of GATES){c.beginPath();c.arc(...xy(point(g.s)),5,0,Math.PI*2);c.fillStyle='#87e8ff';c.fill();}
    const [x,y]=xy(point(FINISH));
    for(let i=0;i<4;i++)for(let j=0;j<3;j++) {
        c.fillStyle=(i+j)%2?'#0b1522':'#fff';c.fillRect(x+i*6,y+j*6-28,6,6);
    }
    c.fillStyle='white';c.fillRect(x,y-28,3,28);
    return canvas;
}
export function hud(stage) {
    const one=name=>stage.querySelector('[data-'+name+']');
    const canvas=one('mini'),ctx=canvas.getContext('2d'),base=trackMap();
    const fields={};
    function text(key,value){const el=fields[key]??=one(key);if(el.textContent!==String(value))el.textContent=value;}
    return me=>{
        const gate=gateFor(me);
        text('lap',`${Math.min(LAPS,1+Math.floor(Math.max(0,me.s)/LENGTH))} / ${LAPS}`);
        text('clock',format(me.elapsed));
        const amount=me.gate-(me.s>=LENGTH?GATES.length:0);
        text('passed',`${amount} / ${GATES.length}`);
        text('speed',Math.round(me.speed));text('height',me.h.toFixed(1));
        text('battery',Math.max(0,100-Math.floor(me.elapsed/4))+'%');
        one('gauge').style.setProperty('--speed',`${me.speed/SPEED*256}deg`);
        one('progress').style.width=clamp(me.s/TOTAL*100,0,100)+'%';
        const direction=!gate?'':`${Math.abs(gate.x-me.x)>1.8?(me.x<gate.x?'向右 ':'向左 '):''}${Math.abs(gate.h-me.h)>1.8?(me.h<gate.h?'升高':'降低'):''}`;
        text('next',me.hold>0?'漏门 · 回到门前':Math.abs(me.x)>5.25?'偏离航线 · 减速':
            gate?`${String(gate.index+1).padStart(2,'0')} 号门  ·  ${Math.ceil(gate.s-me.s)} m   ${direction}`:`终点  ·  ${Math.ceil(TOTAL-me.s)} m`);
        one('next').classList.toggle('warn',me.hold>0||Math.abs(me.x)>5.25);
        ctx.clearRect(0,0,360,290);ctx.drawImage(base,0,0);
        if (gate) {
            ctx.beginPath();ctx.arc(...xy(point(gate.s)),10,0,Math.PI*2);
            ctx.lineWidth=4;ctx.strokeStyle='#ffdd7a';ctx.stroke();
        }
        {
            const a=point(me.s,me.x);
            ctx.save();ctx.translate(...xy(a));ctx.rotate(-a.yaw);
            ctx.beginPath();
            ctx.moveTo(0,-19);ctx.lineTo(13,14);ctx.lineTo(0,9);ctx.lineTo(-13,14);ctx.closePath();
            ctx.fillStyle='#23ceff';ctx.strokeStyle='#ffffff';ctx.lineWidth=3;ctx.fill();ctx.stroke();ctx.restore();
        }
    };
}
