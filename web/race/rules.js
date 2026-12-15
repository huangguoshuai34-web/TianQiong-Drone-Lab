// Track coordinates: s = metres along the centreline, x = right, h = altitude.
export const SPEED = 25, LAPS = 2, LENGTH = 568.61733, FINISH = 511;
export const TOTAL = (LAPS - 1) * LENGTH + FINISH;
export const GATES = [
    [26, 0, 3.7], [70, -1.8, 3.8], [111, 2, 4.1], [156, 0, 6.7],
    [211, -2.5, 3.7], [255, 2.3, 4.6], [300, 0, 7.3], [357, -2, 3.8],
    [398, 2.6, 5.2], [472, 0, 3.7]
].map(([s,x,h],i)=>({s,x,h,box:i===2||i===5||i===8}));
export const RAMPS = [145, 289];
export const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
export const wrap = s => ((s % LENGTH) + LENGTH) % LENGTH;
export function gateFor(p) {
    if (p.gate >= GATES.length * LAPS) return null;
    const index = p.gate % GATES.length, gate = GATES[index];
    return {...gate, index, s: gate.s + Math.floor(p.gate/GATES.length)*LENGTH};
}
export function pilot() {
    return {s:-8,x:0,h:2.35,speed:0,vx:0,vh:0,gate:0,misses:0,hold:0,elapsed:0,finished:false};
}
export function controls(input={}) {
    const axis=n=>Number.isFinite(n)?clamp(n,-1,1):0;
    return {power:axis(input.power),steer:axis(input.steer),lift:axis(input.lift)};
}
export function rampHeight(s) {
    const d=wrap(s);
    return Math.max(0,...RAMPS.map(r=>3.3*(1-Math.abs(d-r)/13)));
}
function step(p,u,dt) {
    const gate = gateFor(p);
    if (p.hold>0 && gate) {
        p.hold=Math.max(0,p.hold-dt);
        const k=1-Math.exp(-5*dt);
        p.x+=(gate.x-p.x)*k;
        p.h+=(gate.h-p.h)*k;
        p.elapsed+=dt;
        return;
    }
    const accel=u.power>0 ? 14*u.power : u.power<0 ? -32 : -7;
    p.speed=clamp(p.speed+accel*dt,0,SPEED);
    const k=1-Math.exp(-10*dt);
    p.vx+=(u.steer*8-p.vx)*k;
    p.vh+=(u.lift*6-p.vh)*k;
    p.h=clamp(p.h+p.vh*dt,1,10);
    p.x=clamp(p.x+p.vx*dt,-5.6,5.6);
    if (Math.abs(p.x)>5.25) p.speed=Math.min(p.speed,10);
    // Keep the combined command vector inside the 25 m/s envelope.
    const forward=Math.sqrt(Math.max(0,p.speed**2-p.vx**2-p.vh**2));
    const previous=p.s;
    p.s+=forward*dt;
    const floor=rampHeight(p.s)+.85;
    if (p.h<floor) {p.h=floor;p.speed=Math.min(14,p.speed);}
    if (gate && p.s>=gate.s) {
        const dx=p.x-gate.x,dy=p.h-gate.h;
        if (gate.box ? Math.abs(dx)<=3.1 && Math.abs(dy)<=2.6 : Math.hypot(dx,dy)<=2.85) p.gate++;
        else {
            // Recover just before this gate, never award a missed checkpoint.
            p.misses++;
            p.s=gate.s-4;
            p.hold=1.25;
            p.speed=p.vx=p.vh=0;
        }
    }
    if (p.s>=TOTAL && !gate) {
        p.elapsed+=dt*(TOTAL-previous)/(p.s-previous);
        p.s=TOTAL;
        p.speed=p.vx=p.vh=0;
        p.finished=true;
    } else p.elapsed+=dt;
}
export function advance(p,u,seconds) {
    // Use the same maximum simulation step across display frame rates.
    while (seconds>1e-8 && !p.finished) {
        const dt=Math.min(seconds,1/100);
        step(p,u,dt);
        seconds-=dt;
    }
}
