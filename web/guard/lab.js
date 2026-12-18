import {icon} from '../vendor/lucide.js';
import {localRect} from '../mobile-landscape.js';
import {createScene} from './scene.js';
import {audioKit,instruments} from './instruments.js';

const cover='guard/cover.png',guide='guard/guide.png';
const tools=['观察仪','核验仪','处置终端'],icons=['scan-eye','clipboard-check','shield-check'];
const names={unknown:'待核实无人机',authorized:'已备案无人机',bird:'飞鸟'};
const lessons={unknown:'模拟上报后收到演练许可，目标已按预设动画返航。',authorized:'编号、区域和时段均相符，已登记放行。',bird:'识别出自然飞行的鸟类，无需进入设备处置流程。'};
const storage='tianqiong-guard-local-v1';
const stamp=n=>String(n).padStart(2,'0'),time=t=>stamp(Math.floor(t/60))+':'+stamp(Math.floor(t%60));
const button=(id,text,cls='')=>`<button type="button" data-go="${id}" class="${cls}">${text}</button>`;
const back=icon('chevron-down');

const modeName=exam=>exam?'独立考核':'引导教学';
function read(){
    try{
        const rows=JSON.parse(localStorage.getItem(storage)||'[]');
        return rows.filter(r=>Number.isFinite(r.score)&&Number.isFinite(r.seconds)&&Number.isFinite(r.date)&&Math.abs(r.date)<8e15).slice(0,20);
    }catch{return [];}
}

export function createLab(host,onExit){
    host.setAttribute('aria-label','单人反制实训');
    host.innerHTML=`
    <div class="gd-cover">
      <img alt="" src="${cover}" draggable="false">
      <div class="gd-top">${button('exit',back+' 返回主页','gd-back')}<div>${button('manual',icon('circle-help')+' 操作指南')}${button('history',icon('file-chart-column')+' 本机记录')}</div></div>
      <div class="gd-intro">
        <div class="gd-kicker">${icon('shield-check')} 天穹卫界 <i></i> 单人 · 第一人称</div>
        <h1>反制实训</h1>
        <p>走进山谷训练场，辨认空中目标。<br>查验飞行许可，决定何时放行、何时上报。</p>
        <div class="gd-actions">${button('learn','开始教学 '+icon('arrow-right'),'gd-main')}${button('exam','独立考核')}</div>
        <small>3 个目标　／　100 分　／　全程虚拟演练</small>
      </div>
    </div>
    <div class="gd-play" hidden>
      <canvas class="gd-field" tabindex="0" aria-label="三维训练场，拖动环视，点按目标观察"></canvas>
      <div class="gd-vignette"></div>
      <div class="gd-mission"><div>${icon('shield-check')}<span></span><time></time></div><strong></strong><small></small><div class="gd-progress"><b></b></div></div>
      <canvas width="900" height="90" class="gd-compass"></canvas>
      <canvas width="300" height="300" class="gd-map" aria-label="训练场地图"></canvas>
      <div class="gd-nav">${button('pause','Ⅱ 暂停')}
      ${button('sound','音效关')}</div>
      <div class="gd-marker"><i></i><i></i><i></i><i></i></div>
      <div class="gd-reticle"></div><div class="gd-arrow">➤</div>
      <div class="gd-bottom">
        <div class="gd-tip" role="status"></div>
        ${button('action','开始观察','gd-action')}
        <div class="gd-tools">${tools.map((s,i)=>button('tool'+i,`<kbd>${i+1}</kbd>${icon(icons[i])}${s}`)).join('')}</div>
      </div>
      <div class="gd-left">${button('focus',icon('focus')+' 找目标 · F')}${button('zoom',icon('zoom-in')+' 放大')}</div>
      <div class="gd-stick"><i></i></div>
      <div class="gd-right">${button('zoom',icon('zoom-in')+' 放大')}${button('focus',icon('focus')+' 找目标')}</div>
      <div class="gd-qa" hidden></div>
    </div>
    <div class="gd-overlay" hidden><div role="dialog" aria-modal="true" class="gd-dialog"></div></div>`;
    const $=s=>host.querySelector(s),all=s=>[...host.querySelectorAll(s)];
    if(!onExit)$('.gd-back').outerHTML='<span class="gd-kicker">离线试玩</span>';
    const home=$('.gd-cover'),play=$('.gd-play'),field=$('.gd-field'),qa=$('.gd-qa'),overlay=$('.gd-overlay'),panel=$('.gd-dialog');
    const marker=$('.gd-marker'),arrow=$('.gd-arrow'),aim=$('.gd-reticle'),tip=$('.gd-tip'),stick=$('.gd-stick'),knob=$('.gd-stick i');
    const clock=$('.gd-mission time'),progress=$('.gd-progress b'),action=$('.gd-action');
    const renderInstruments=instruments($('.gd-map'),$('.gd-compass')),audio=audioKit();
    const ac=new AbortController(),keys=new Set();
    const listen=(el,ev,fn,options={})=>el.addEventListener(ev,fn,{...options,signal:ac.signal});
    let world,pose,frame=0,last=0,t=0,elapsed=0,stage='home',dialog='',tool=0,zoom=false,busy=false,pct=0;
    let exam=false,queue,index,kind,rounds,round,report,stored,alive=true;
    let expires=0,drag,joy,stickX=0,stickY=0,decisionTime=0;
    const playing=()=>!play.hidden&&!dialog;
    const handsFree=()=>playing()&&['watch','check','return'].includes(stage);
    const required=()=>({watch:0,check:1,return:2}[stage]);
    function clear(){
        keys.clear();drag=joy=null;stickX=stickY=0;knob.style.transform='';
    }
    function hint(text='',seconds=2.7){
        tip.textContent=text;expires=t+seconds;
    }
    function show(name,title,html){
        dialog=name;clear();audio.update();
        overlay.hidden=false;play.inert=true;home.inert=true;
        panel.className='gd-dialog gd-'+name;
        panel.innerHTML=`<h2>${title}</h2>${html}`;
        panel.scrollTop=0;
        panel.querySelector('button')?.focus({preventScroll:true});
        last=performance.now();
    }
    function hide(){
        dialog='';overlay.hidden=true;panel.replaceChildren();
        play.inert=home.inert=false;last=performance.now();
        (home.hidden?field:$('[data-go="learn"]')).focus({preventScroll:true});
    }
    function manual(){
        const backTo=dialog==='pause'?'backPause':'dismiss';
        show('manual','操作指南',`<img src="${guide}" alt="第一人称操作示意图"><p>电脑用 WASD 移动，Shift 加速，C 蹲下，拖动鼠标或按方向键环视。右键放大，1 / 2 / 3 切换设备，E 执行，Esc 暂停。</p>
        <p>触屏用左侧摇杆移动，右侧拖动环视。点目标或按 F 可在教学中辅助对准。考核时需自己寻找目标。</p>
        <p>先观察轮廓，再核验无人机的演练记录。信息不符时先上报，收到演练许可后才能使用虚拟终端。</p>
        <small>上图为操作示意。所有设备、许可和返航均在本机模拟。</small>
        <div class="gd-actions">${button(backTo,'返回','gd-main')}</div>`);
    }
    function history(){
        const records=read();
        show('history','本机记录',`<p>当前浏览器最近 20 次完整训练，独立计分。</p>
        ${records.map(r=>`<div class="gd-row"><span>${new Date(r.date).toLocaleDateString('zh-CN')}　${modeName(r.exam)}</span><b>${time(r.seconds)}　${r.score} 分</b></div>`).join('')||'<p>完成三轮训练后，可在这里查看成绩。</p>'}
        <div class="gd-actions">${button('dismiss','返回','gd-main')}${records.length?button('all','导出记录'):''}</div>`);
    }
    function pause(){
        if(play.hidden||dialog==='result')return;
        show('pause','训练已暂停',`<p>${modeName(exam)} · 第 ${index+1} 轮　　${time(elapsed)}</p>
        <p>离开本轮会清除未完成的训练进度。</p>
        <div class="gd-actions">${button('dismiss','继续训练','gd-main')}${button('manual','操作指南')}${button('home','退出本轮')}</div>`);
    }
    function stop(){
        cancelAnimationFrame(frame);clear();audio.update();world?.dispose();world=null;pose=null;
    }
    function menu(){
        cancelAnimationFrame(frame);clear();audio.update();stage='home';home.hidden=false;play.hidden=true;

        hide();
    }
    function start(isExam){
        exam=isExam;queue=['unknown','bird','authorized'];
        if(exam)for(let i=2;i>0;i--){
            const j=Math.floor(Math.random()*(i+1));[queue[i],queue[j]]=[queue[j],queue[i]];
        }
        elapsed=t=0;rounds=[];index=0;
        home.hidden=true;play.hidden=false;hide();
        try {
            world??=createScene(field);
            next();
            cancelAnimationFrame(frame);last=performance.now();frame=requestAnimationFrame(loop);
        }catch(err){failure(err);}
    }
    function failure(err){
        console.error(err);stop();show('error','训练场加载失败','<p>请在开启硬件加速、支持 WebGL 2 的浏览器中重试。</p>'+button('home','返回实训首页','gd-main'));
    }
    function next(){
        kind=queue[index];round={target:names[kind],errors:[],points:0,begin:Math.round(elapsed)};
        world.reset(kind,exam,index===0);pose=null;zoom=false;tool=0;
        all('[data-go="focus"]').forEach(el=>el.hidden=exam);
        $('.gd-mission span').textContent=modeName(exam)+'　0'+(index+1)+' / 03';
        setStage('watch');
        if(!exam)hint(index===0?(navigator.maxTouchPoints?'拖动环视，点选空中目标进行观察':'拖动环视，点选空中目标或按 F 对准'):'新目标进入训练场',4);
    }
    function setStage(s){
        stage=s;busy=false;pct=0;clear();hint();
        qa.hidden=!['identify','decide'].includes(stage);
        play.classList.toggle('gd-deciding',!qa.hidden);
        play.classList.toggle('gd-depart',s==='depart');
        const title={watch:'识别空中目标',identify:'判断目标类别',check:'核验飞行信息',decide:'选择处理方式',return:'已获演练许可',depart:'观察目标离场'}[s];
        $('.gd-mission strong').textContent=title;
        $('.gd-mission small').textContent=exam?'独立判断，按流程操作':({
            watch:'用观察仪将目标对准屏幕中心',identify:'观察机臂、旋翼或翅膀',check:'切换核验仪，查阅演练记录',decide:'核对记录后再作决定',return:'切换处置终端，确认模拟返航',depart:kind==='unknown'?'正在演示预设返航动画':'已完成记录，无需处置'}[s]);
        progress.style.width='0%';
        if(!qa.hidden){
            qa.scrollTop=0;
            decisionTime=elapsed;zoom=false;
            const matched=kind==='authorized',classify=s==='identify';
            qa.innerHTML=classify?`<h2>镜头里是什么？</h2><p>观察外形，再选择类别。</p>
                <div>${button('drone','四旋翼无人机')}${button('bird','飞鸟')}</div>`:
                `<h2>演练记录 · ${matched?'已匹配':'未匹配'}</h2>
                 <p>${matched?'教学机 TQ-07，飞行区域与当前时段均符合记录。':'当前目标与训练场登记信息不符，尚未收到处置许可。'}</p>
                 <div>${button('allow','登记放行')}${button('report','上报核查')}${button('early','直接处置')}</div>`;
            qa.insertAdjacentHTML('beforeend','<small role="status"></small>');
        }
        refresh();
    }
    function refresh(){
        const req=required();
        all('.gd-tools button').forEach((b,i)=>{
            b.setAttribute('aria-pressed',String(i===tool));
            b.classList.toggle('gd-recommend',!exam&&i===req&&i!==tool);
        });
        all('[data-go="zoom"]').forEach(b=>{
            b.setAttribute('aria-pressed',String(zoom));
            b.innerHTML=icon(zoom?'zoom-out':'zoom-in')+(zoom?'还原':'放大');
        });
        const text=busy?['观察中','核验中','确认中'][tool]:!exam&&req!==undefined&&tool!==req?'切换'+tools[req]:['开始观察','查验记录','模拟返航'][tool];
        action.innerHTML='<kbd>E</kbd>'+text;
    }
    function useTool(i){
        if(!handsFree())return;
        if(tool!==i){tool=i;busy=false;pct=0;refresh();hint('');}
    }
    function scan(){
        if(!handsFree())return;
        if(busy){if(!exam)world.focus();return;}
        if(tool!==required()){
            if(!exam){useTool(required());hint('已切换到'+tools[tool]+'，对准目标后确认');}
            else {
                if(!round.errors.includes('设备顺序有误'))round.errors.push('设备顺序有误');
                hint('当前步骤不能使用这台设备，请重新选择');audio.ping(false);
            }
            return;
        }
        if(stage!=='return'&&!pose?.aligned){
            if(exam){hint('请先将目标移到屏幕中心');return;}
            world.focus();
        }
        busy=true;hint('');refresh();
    }
    function depart(){
        round.points+=round.errors.length?0:10;
        rounds.push(round);zoom=false;
        setStage('depart');world.depart();audio.ping();
        hint(lessons[kind],4);
    }
    function wrong(text){
        if(!round.errors.includes(text))round.errors.push(text);
        $('.gd-qa small').textContent=text;audio.ping(false);
    }
    function answer(id){
        if(!playing()||qa.hidden||elapsed-decisionTime<.18)return;
        if(stage==='identify'){
            if((id==='bird')!==(kind==='bird'))return wrong(kind==='bird'?'看翅膀的扇动，飞鸟没有旋翼。':'留意机臂末端的四组旋翼。');
            if(round.errors.every(e=>e==='设备顺序有误'))round.points+=10;
            if(kind==='bird')depart();
            else{round.beforeDecision=round.errors.length;audio.ping();setStage('check');}
        }else if(stage==='decide'){
            if(id==='early')return wrong('未获得演练许可，不能处置。');
            if(kind==='authorized'&&id!=='allow')return wrong('登记信息一致，可以记录放行。');
            if(kind==='unknown'&&id!=='report')return wrong('核验未通过，应先上报核查。');
            if(round.errors.length===round.beforeDecision)round.points+=20;
            if(kind==='authorized')depart();
            else{setStage('return');audio.ping();hint('模拟回执已收到，可以演示返航',4);}
        }
    }
    function finish(){
        clear();audio.update();stage='result';
        report={date:Date.now(),exam,seconds:Math.round(elapsed),score:rounds.reduce((sum,r)=>sum+r.points,0),rounds};
        try{localStorage.setItem(storage,JSON.stringify([report,...read()].slice(0,20)));stored=true;}catch{stored=false;}
        show('result','训练复盘',`<div class="gd-total"><b>${report.score}<small> / 100 分</small></b>${modeName(exam)}　${time(elapsed)}</div>
        ${rounds.map((r,i)=>`<div class="gd-row"><span>0${i+1}　${r.target}</span><b>${r.points} / ${queue[i]==='bird'?20:40} 分</b></div><small>${r.errors.join(' ')||lessons[queue[i]]}</small>`).join('')}
        <p>首次识别 3 × 10 分，核验判断 2 × 20 分，每轮无误另得 10 分。${stored?'已保存到本机。':'未能保存到浏览器，请导出记录。'}</p>
        <div class="gd-actions">${button(exam?'exam':'learn','再练一次','gd-main')}${button('export','导出成绩')}${button('home','实训首页')}</div>`);
    }
    function download(data){
        const link=document.createElement('a');
        link.download='天穹卫界-反制实训记录.json';
        link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),1000);
    }
    function loop(now){
        if(!alive||!world||stage==='result'||stage==='home')return;
        const dt=Math.min(.105,(now-last)*.001);last=now;
        if(!dialog){
            try{tick(dt);}catch(error){failure(error);return;}
        }
        frame=requestAnimationFrame(loop);
    }
    const axis=(r,l)=>Number(keys.has(r))-Number(keys.has(l));
    function tick(dt){
        t+=dt;elapsed+=dt;
        if(handsFree()&&(keys.has('ArrowRight')||keys.has('ArrowLeft')||keys.has('ArrowUp')||keys.has('ArrowDown'))){
            world.look(axis('ArrowRight','ArrowLeft')*dt*field.clientHeight*.8,axis('ArrowDown','ArrowUp')*dt*field.clientHeight*.65);
        }
        pose=world.draw(dt,{t,tool,zoom,busy,progress:pct,verified:['decide','return','depart'].includes(stage),studying:!qa.hidden,
            side:axis('KeyD','KeyA')+stickX,forward:axis('KeyW','KeyS')+stickY,run:keys.has('ShiftLeft')||keys.has('ShiftRight'),crouch:keys.has('KeyC')});
        const p=pose;
        clock.textContent=time(elapsed);
        renderInstruments(p,!exam);
        audio.update(kind==='bird'?0:p.range);
        if(expires<t&&tip.textContent)tip.textContent='';
        marker.hidden=!p.visible||!qa.hidden||exam&&!busy||stage==='depart';
        if(!marker.hidden){
            marker.style.transform=`translate(${p.tx-p.r}px,${p.ty-p.r*.59}px)`;
            marker.style.width=(2*p.r)+'px';marker.style.height=(1.18*p.r)+'px';
        }
        arrow.hidden=exam||p.visible||!handsFree();
        if(!arrow.hidden){
            const a=Math.atan2(-p.dy,p.dx),r=Math.min(field.clientHeight*.21,field.clientWidth*.31);
            arrow.style.transform=`translate(-50%,-50%) translate(${Math.cos(a)*r}px,${Math.sin(a)*r}px) rotate(${a}rad)`;
        }
        aim.classList.toggle('gd-on',p.aligned);
        if(busy){
            if(p.aligned||stage==='return')pct+=dt/(stage==='return'?1.15:.95);
            else{
                pct=Math.max(0,pct-dt*.17);
                if(!tip.textContent)hint('请把目标保持在中心圆内',1.6);
            }
            if(pct>=1){
                if(stage==='return')depart();
                else{audio.ping();setStage(stage==='watch'?'identify':'decide');}
            }
        }
        progress.style.width=(100*pct)+'%';
        if(stage==='depart'&&p.departed){
            if(index===2)finish();
            else{index++;next();}
        }
    }
    function dispose(){
        if(!alive)return;
        alive=false;ac.abort();stop();audio.dispose();host.replaceChildren();
    }
    const actions={
        exit(){dispose();onExit();},manual,history,home:menu,dismiss:hide,pause,backPause:pause,
        learn:()=>start(false),exam:()=>start(true),export:()=>download(report),all:()=>download(read()),
        action:scan,focus(){if(!exam&&handsFree())world.focus();},
        zoom(){if(handsFree()){zoom=!zoom;refresh();}},
        sound(){const enabled=audio.toggle();$('[data-go="sound"]').textContent=enabled?'音效开':'音效关';audio.ping();}
    };
    listen(host,'click',e=>{
        const btn=e.target.closest('[data-go]');if(!btn)return;
        const id=btn.dataset.go;
        if(id.startsWith('tool'))useTool(Number(id.slice(-1)));
        else if(actions[id])actions[id]();
        else answer(id);
    });
    listen(field,'contextmenu',e=>e.preventDefault());
    listen(field,'pointerdown',e=>{
        if(!handsFree())return;
        if(e.button===2){actions.zoom();return;}
        if(e.button!==0||drag)return;
        field.setPointerCapture(e.pointerId);
        drag={id:e.pointerId,...localRect(field,e.clientX,e.clientY),dist:0};
    });
    listen(field,'pointermove',e=>{
        if(drag?.id!==e.pointerId)return;
        const {x,y}=localRect(field,e.clientX,e.clientY),dx=x-drag.x,dy=y-drag.y;
        drag.dist+=Math.hypot(dx,dy);drag.x=x;drag.y=y;
        if(handsFree())world.look(dx,dy);
    });
    listen(field,'pointerup',e=>{
        if(drag?.id!==e.pointerId)return;
        const d=drag;drag=null;
        if(d.dist>8||!pose||!handsFree())return;
        const tapped=pose.visible&&Math.hypot(pose.tx-d.x,pose.ty-d.y)<Math.max(45,pose.r*1.3);
        if(!exam&&tapped)world.focus();
        if(tapped||pose.aligned||stage==='return')scan();
        else hint(exam?'请将目标移到屏幕中心':'拖动环视，或点「找目标」');
    });
    listen(field,'lostpointercapture',()=>{drag=null;});
    function moveStick(e){
        if(joy!==e.pointerId)return;
        const {x,y,w,h}=localRect(stick,e.clientX,e.clientY);
        const dx=x-w/2,dy=y-h/2,scale=Math.max(w*.35,Math.hypot(dx,dy));
        stickX=dx/scale;stickY=-dy/scale;
        knob.style.transform=`translate(${stickX*w*.34}px,${-stickY*w*.34}px)`;
    }
    listen(stick,'pointerdown',e=>{
        if(!handsFree()||joy!=null)return;
        stick.setPointerCapture(e.pointerId);joy=e.pointerId;moveStick(e);
    });
    listen(stick,'pointermove',moveStick);
    listen(stick,'lostpointercapture',()=>{joy=null;stickX=stickY=0;knob.style.transform='';});
    listen(window,'keydown',e=>{
        if(e.metaKey||e.altKey||e.ctrlKey)return;
        const k=e.code;
        if(k==='Escape'&&!e.repeat){
            e.preventDefault();e.stopImmediatePropagation();
            if(dialog==='manual'&&home.hidden)pause();
            else if(dialog==='result'||dialog==='error')menu();
            else if(dialog)hide();
            else if(home.hidden)pause();else if(onExit)actions.exit();
            return;
        }
        if(!handsFree())return;
        if(!['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','KeyC','KeyE','KeyF','Digit1','Digit2','Digit3','ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(k))return;
        e.preventDefault();keys.add(k);if(e.repeat)return;
        if(k==='KeyF')actions.focus();
        if(k==='KeyE')scan();
        if(k.startsWith('Digit'))useTool(Number(k.slice(-1))-1);
    },{capture:true});
    listen(window,'keyup',e=>keys.delete(e.code));
    listen(window,'blur',()=>{if(playing())pause();});
    listen(document,'visibilitychange',()=>{if(document.hidden&&playing())pause();});
    $('[data-go="learn"]').focus({preventScroll:true});
    return {dispose,snapshot:()=>({active:alive,stage,dialog,exam,index,tool,zoom,pose,seconds:elapsed,progress:pct,busy,score:stage==='result'?report.score:undefined})};
}
