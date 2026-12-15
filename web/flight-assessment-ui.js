import {CHALLENGE_ROUTE} from './flight-course.js';

export const FLIGHT_MODE_NAMES={basic:'基础训练',challenge:'航线闯关'};
const BEST_KEY='tq-ce-flight-best-v2';
const node=(tag,text,className)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(className)e.className=className;return e;};
function readBests(){try{const saved=JSON.parse(localStorage.getItem(BEST_KEY)||'{}'),clean={};if(saved&&typeof saved==='object'&&!Array.isArray(saved))for(const id of ['basic:manual','basic:assisted','challenge:manual','challenge:assisted']){const b=saved[id];if(b&&Number.isFinite(b.score)&&b.score>=0&&b.score<=100&&Number.isFinite(b.airtime)&&b.airtime>0)clean[id]={score:b.score,airtime:b.airtime,date:typeof b.date==='string'?b.date:''};}return clean;}catch{return {};}}
const bestId=s=>`${s.assessment.mode}:${s.assessment.assisted?'assisted':'manual'}`;
export function recordFlightBest(s){
    if(!s.completed||!s.assessment)return false;
    const all=readBests(),id=bestId(s),old=all[id];
    if(old&&(old.score>s.score||(old.score===s.score&&old.airtime<=s.airtime)))return false;
    all[id]={score:s.score,airtime:s.airtime,date:new Date().toISOString()};
    try{localStorage.setItem(BEST_KEY,JSON.stringify(all));return true;}catch{return false;}
}
export function renderAssessment(el,s){
    const a=s.assessment;if(!a)return;
    el('flightLiveScore').textContent=s.score;
    el('flightGrade').textContent=s.completed?`${a.grade} 级 · ${'★'.repeat(a.stars)}${'☆'.repeat(3-a.stars)}`:'累计教学分';
    el('flightCombo').textContent=a.mode==='challenge'?`连击 ×${a.combo} · 最佳 ${a.bestCombo}`:'起飞 · 稳定 · 精准';
    el('flightModePath').textContent=a.mode==='challenge'?`起飞 → 悬停 → 航线 ${a.checkpointIndex}/9 → 降落`:'起飞 → 悬停 → 精准降落';
    const target=s.takeoffDone&&s.hoverDone?a.nextCheckpoint:null;
    el('flightTarget').textContent=s.completed?'训练完成，查看本轮评价':!s.takeoffDone?'第一步 · 自动起飞至 2 m':!s.hoverDone?'第二步 · H 区稳定悬停 8 秒':target?`下一站 · ${target.label}`:'返回 H 区 · 精准降落';
    el('flightTargetMeta').textContent=!s.takeoffDone||!s.hoverDone?'目标：H 区半径 1 m · 高度 2 ± 0.4 m':target?`距目标 ${Math.hypot(target.x-s.x,target.z-s.z).toFixed(1)} m · 建议高度 ${target.targetHeight.toFixed(1)} m`:`降落中心距离 ${Math.hypot(s.x,s.z).toFixed(2)} m · 中心 0.15 m 内可获精度满分`;
    el('flightAssistTag').textContent=a.assisted?'已使用辅助返航':'本轮自主操控';
    const best=readBests()[bestId(s)];el('flightPersonalBest').textContent=best?`本机${a.assisted?'辅助':'自主'}最佳：${best.score} 分 · ${best.airtime.toFixed(1)} 秒`:'完成本轮后记录本机最佳成绩';
    const breakdown=el('flightBreakdown');breakdown.replaceChildren();
    for(const part of a.breakdown){const row=node('div',undefined,'flight-score-row');row.append(node('span',part.label),node('b',`${part.earned} / ${part.max}`));const track=node('i'),fill=node('span');fill.style.width=Math.max(0,Math.min(100,part.earned/part.max*100))+'%';track.append(fill);row.append(track);breakdown.append(row);}
    const badges=el('flightBadges');badges.replaceChildren();if(a.badges.length)a.badges.forEach(b=>badges.append(node('span',`✦ ${b.label}`)));else badges.append(node('small','完成稳定悬停、连续穿越或精准着陆可解锁成就。'));
    el('flightRouteSection').hidden=a.mode!=='challenge';
    const route=el('flightRoute');
    if(!route.children.length)CHALLENGE_ROUTE.forEach((g,i)=>{const li=node('li');li.append(node('b',String(i+1).padStart(2,'0')),node('span',g.label.slice(3)));route.append(li);});
    [...route.children].forEach((li,i)=>{li.classList.toggle('done',i<a.checkpointIndex);li.classList.toggle('current',i===a.checkpointIndex);li.querySelector('b').textContent=i<a.checkpointIndex?'✓':String(i+1).padStart(2,'0');});
    el('flightPanelTitle').textContent=a.mode==='challenge'?'航线闯关实训':'基础飞行实训';
    el('flightPanelIntro').textContent=a.mode==='challenge'?'完成起飞与悬停后，按编号穿过 6 座训练门、3 个圆环，再返回 H 区降落。':'完成起飞、定点悬停与精准降落，练习基础操控与位置判断。';
    el('flightScoreRules').textContent=a.mode==='challenge'?'起飞 10 + 悬停 15 + 降落 15 + 航线 45 + 安全 15。':'起飞 15 + 悬停 30 + 降落 35 + 安全 20。';
}
export function renderFlightResult(box,s,newBest=false){
    const a=s.assessment;box.replaceChildren();
    box.append(node('strong',`${FLIGHT_MODE_NAMES[a.mode]}完成 · ${s.score} 分 · ${a.grade} 级`));
    box.append(node('div',`${'★'.repeat(a.stars)}${'☆'.repeat(3-a.stars)}`,'flight-result-stars'));
    box.append(node('p',`用时 ${s.airtime.toFixed(1)} 秒 · 最佳悬停 ${Math.min(8,s.hoverBest).toFixed(1)} 秒\n降落偏差 ${s.lastLanding.offset.toFixed(2)} m · 接地速度 ${Math.abs(s.lastLanding.speed??s.lastLanding.verticalSpeed??0).toFixed(2)} m/s\n碰撞 ${s.collisionEvents} 次 · 越界 ${s.boundaryEvents} 次`));
    const parts=node('p');for(const p of a.breakdown)parts.append(node('span',`${p.label} ${p.earned}/${p.max}　`));box.append(parts);
    box.append(node('small',`${a.assisted?'已使用辅助返航，本轮标记为辅助完成。':'本轮自主操控完成。'}${newBest?' 已刷新本机同模式最佳成绩！':''}`));
    const badges=node('div',undefined,'flight-badges');a.badges.forEach(b=>badges.append(node('span',`✦ ${b.label}`)));box.append(badges);
}
export function createFlightChime(){
    let enabled=false,ctx;
    return {get enabled(){return enabled;},toggle(){enabled=!enabled;if(enabled)this.unlock();return enabled;},unlock(){if(!enabled)return;try{ctx??=new (window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')ctx.resume().catch(()=>{});}catch{}},play(kind){if(!enabled||!ctx||ctx.state!=='running')return;const t=ctx.currentTime;for(const [i,f] of (kind==='warning'?[220,165]:[659,880]).entries()){const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(0,t+i*.09);g.gain.linearRampToValueAtTime(.045,t+i*.09+.015);g.gain.exponentialRampToValueAtTime(.001,t+i*.09+.18);o.connect(g);g.connect(ctx.destination);o.start(t+i*.09);o.stop(t+i*.09+.2);}}};
}
