import * as T from 'three';
import {createFlightLab} from './flight.js';
import {AssemblyAssessment} from './assembly-assessment.js';
import {createStudio} from './assembly-studio.js';
import {createGuides,tooltips} from './assembly-guides.js';
import {createGestures} from './assembly-gestures.js';
import {localPoint} from './mobile-landscape.js';
import {bindReport} from './assembly-report.js';
import {icon,mountIcons} from './vendor/lucide.js';

const $=id=>document.getElementById(id),host=$('canvasHost'),modal=$('modal');
mountIcons();tooltips();
const studio=createStudio(host),{root,parts,renderer,camera,controls}=studio;
const {screenPoint,draw:drawGuides}=createGuides(studio);
const byId=id=>parts.find(p=>p.id===id),canvas=renderer.domElement;
const assessment=new AssemblyAssessment(parts.map(p=>p.id));
const steps=[['电池与供电',['battery']],['旋翼组件',['prop0','prop1','prop2','prop3']],
    ['上盖与云台',['shell','gimbal']],['飞控与机臂',['board','arm0','arm1','arm2','arm3']]];
const order=steps.flatMap(([,ids])=>ids).map(byId),storageKey='tq-ce-mini5-v1';
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let guardLab=null,flightLab,gestures,drag=null,pending=null,explode=0,xray=false,selected=byId('battery');
let mode='learn',direction='disassemble',mistakes=0,history=[],start=Date.now(),elapsed=0,legacyAssessment=false;
const detached=()=>parts.filter(p=>p.detached),seconds=()=>elapsed+Math.floor((Date.now()-start)/1000);
const matching=p=>p.detached===(direction==='assemble');
function toast(text){
    $('toast').textContent=text;$('toast').classList.add('show');clearTimeout(toast.timer);
    toast.timer=setTimeout(()=>$('toast').classList.remove('show'),1950);
}
function restore(){
    try{
        const d=JSON.parse(localStorage.getItem(storageKey));if(!d)return;
        for(const p of parts)p.detached=Array.isArray(d.detached)&&d.detached.includes(p.id);
        history=Array.isArray(d.history)?d.history.filter(h=>h&&typeof h==='object').slice(0,100):[];
        mistakes=Number.isFinite(d.mistakes)?Math.max(0,Math.floor(d.mistakes)):0;
        elapsed=Number.isFinite(d.elapsed)?Math.max(0,d.elapsed):0;
        if(['disassemble','assemble'].includes(d.direction))direction=d.direction;
        assessment.restore(d.assessment);legacyAssessment=d.legacyAssessment===true||(!d.assessment&&!!(history.length||detached().length));
        for(const p of detached())p.group.position.copy(p.exploded);
    }catch{toast('未能读取上次进度，本次实训从整机开始。');}
}
function save(){
    try{localStorage.setItem(storageKey,JSON.stringify({detached:detached().map(p=>p.id),history,mistakes,
        elapsed:seconds(),direction,assessment:assessment.serialize(),legacyAssessment}));}
    catch{toast('浏览器未允许本地保存，本次仍可继续练习。');}
}
function timer(){const sec=seconds();$('timer').textContent=[Math.floor(sec/60),sec%60].map(i=>String(i).padStart(2,'0')).join(':');}
function check(p,op=direction){
    if(mode==='free')return '';
    const removal=op==='disassemble';
    const need=removal?p.deps.map(byId).filter(q=>!q.detached):parts.filter(q=>q.detached&&q.deps.includes(p.id));
    if(!need.length)return '';
    if(mode==='exam')return '操作顺序不正确';
    return (removal?'请先拆下：':'请先安装：')+need.map(q=>q.name).join('、');
}
function available(){return (direction==='assemble'?[...order].reverse():order).filter(p=>matching(p)&&!check(p));}
function validate(p){
    if(!matching(p)){toast(p.detached?'该组件已拆下':'该组件已安装');return false;}
    const error=check(p);
    if(error){mistakes++;toast(error);save();return false;}
    return true;
}
function commit(p,source){
    if(!validate(p))return false;
    const removing=!p.detached,action=removing?'拆下':'安装';
    p.detached=removing;
    assessment.commit(p.id,removing?'disassemble':'assemble',mode!=='free');
    history.unshift({time:new Date().toLocaleTimeString('zh-CN',{hour12:false}),name:p.name,action,source});
    if(history.length>100)history.length=100;
    const done=parts.every(q=>q.detached===removing);
    if(done&&removing)direction='assemble';
    if(mode==='learn')selected=available()[0]||p;
    if(xray&&(p.id==='shell'||done))setXray(false);
    setExplosion(0);save();updateUI();
    const result=done?(removing?'拆解完成，已切换到组装模式':'组装完成，可进入模拟飞行'):`已${action} ${p.name}`;
    if(source==='hand')gestures.message(result,done?'本阶段已完成':'张手对准下一个抓取点',850);
    else toast(result);
    if(done&&!removing&&mode==='exam'){
        showReport();
    }
    return true;
}
function select(p){selected=p;updateUI();}
function updateUI(){
    const n=detached().length,removing=direction==='disassemble',done=removing?n:parts.length-n;
    const p=selected,info=assessment.snapshot(mistakes);
    flightLab?.updateEntry();studio.invalidate();
    $('modelStatus').textContent=explode?'分解预览':xray?'上盖透视':n?`已拆下 ${n} 件`:'整机装配';
    $('taskTitle').textContent=mode==='exam'?`考核进度 · ${mistakes} 次错误`:removing?'拆解进度':'组装进度';
    $('progressText').textContent=mode==='exam'?`${info.uniqueOperations} / 24`:`${done} / 12`;
    $('progressBar').style.width=(mode==='exam'?info.progress:done/12*100)+'%';
    $('installedCount').textContent=12-n;$('removedCount').textContent=n;
    for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',mode===b.dataset.mode);
    for(const id of ['disassemble','assemble'])$(id).setAttribute('aria-pressed',direction===id);
    const ordered=removing?steps:[...steps].reverse();let active=false;
    $('steps').innerHTML=mode==='exam'?'<p class="notice">独立考核进行中，顺序提示已隐藏。</p>':ordered.map(([name,ids],i)=>{
        const count=ids.filter(id=>byId(id).detached===removing).length,all=count===ids.length,current=!all&&!active;
        if(current)active=true;
        return `<div class="step ${all?'done':current?'active':''}"><i>${all?icon('check'):i+1}</i>${name}<small>${all?'已完成':current?'进行中':`${count} / ${ids.length}`}</small></div>`;
    }).join('');
    for(const q of parts){
        const b=q.button;b.classList.toggle('active',p===q);b.classList.toggle('detached',q.detached);
        b.setAttribute('aria-pressed',p===q);b.setAttribute('aria-label',`${q.name}，${q.detached?'已拆下':'已安装'}`);
        b.dataset.tip=`${q.name} · ${q.detached?'已拆下':'已安装'}`;
    }
    const shelf=$('partsShelf'),btn=p.button;
    if(btn.offsetLeft<shelf.scrollLeft)shelf.scrollLeft=btn.offsetLeft;
    if(btn.offsetLeft+btn.offsetWidth>shelf.scrollLeft+shelf.clientWidth)shelf.scrollLeft=btn.offsetLeft+btn.offsetWidth-shelf.clientWidth;
    $('partName').textContent=p.name;$('partDescription').textContent=p.description;$('partCategory').textContent=p.category;
    $('partState').textContent=p.detached?'已拆下':'已安装';$('partState').classList.toggle('detached',p.detached);
    const action=$('actionBtn');action.disabled=false;
    if(!matching(p)&&!available().length){
        action.innerHTML=removing?icon('arrow-down-to-line')+'切换到组装':icon('arrow-up-from-line')+'切换到拆解';
    }else{
        action.innerHTML=removing?icon('arrow-up-from-line')+'拆下当前组件':icon('arrow-down-to-line')+'安装当前组件';
        action.disabled=!matching(p);
    }
    $('nextBtn').disabled=mode==='exam'||!available().length;
}

// The mouse keeps its original grip offset; the hand cursor follows the part's designated anchor.
const ray=new T.Raycaster(),pointer=new T.Vector2(),plane=new T.Plane(),hit=new T.Vector3();
function pointRay(x,y){pointer.set(2*x-1,1-2*y);ray.setFromCamera(pointer,camera);}
function pick(x,y){
    pointRay(x,y);
    for(const h of ray.intersectObject(root,true)){
        const id=h.object.userData.part;
        if(xray&&id==='shell'&&!byId(id).detached)continue;
        return id?byId(id):null;
    }
    return null;
}
function beginDrag(p,x,y,source){
    if(drag||modal.open||flightLab?.active||guardLab)return false;
    if(source==='hand')direction=p.detached?'assemble':'disassemble';
    select(p);if(!validate(p))return false;
    const home=p.home.clone().add(p.grip);
    plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new T.Vector3()),home);
    pointRay(x,y);if(!ray.ray.intersectPlane(plane,hit))return false;
    const grip=screenPoint(p.group.position.clone().add(p.grip));
    const offset=source==='hand'?[0,0]:[grip.x-x,grip.y-y];
    drag={p,source,origin:[x,y],offset,ready:false,anchor:screenPoint(home)};
    controls.enabled=false;
    if(p.detached)studio.socketPreview(p);
    if(explode)setExplosion(0);
    $('toast').classList.remove('show');moveDrag(x,y);return true;
}
function moveDrag(x,y){
    if(!drag)return;
    const {p,offset,source,anchor,origin}=drag,w=host.clientWidth,h=host.clientHeight;
    const px=x+offset[0],py=y+offset[1],hand=source==='hand';
    pointRay(px,py);if(!ray.ray.intersectPlane(plane,hit))return;
    p.group.position.copy(hit).sub(p.grip);
    const socket=$('handSocket'),distance=Math.hypot(w*(px-anchor.x),h*(py-anchor.y));
    const moved=Math.hypot((x-origin[0])*w,(y-origin[1])*h);
    if(p.detached){
        const r=T.MathUtils.clamp(Math.min(w,h)*(hand?.107:.085),hand?39:28,hand?66:51);
        const wasReady=drag.ready;
        drag.ready=moved>10&&distance<=r*(drag.ready?1.3:1);
        if(wasReady!==drag.ready)studio.socketPreview(drag.ready?null:p);
        if(drag.ready)p.group.position.copy(p.home);
        else if(distance<r*1.6&&moved>10)p.group.position.lerp(p.home,(1.6-distance/r)*.72);
        socket.hidden=false;socket.style.cssText=`width:${2*r}px;height:${2*r}px;left:${anchor.x*w}px;top:${anchor.y*h}px`;
        socket.classList.toggle('ready',drag.ready);socket.classList.toggle('high',anchor.y>.63);
        socket.querySelector('b').textContent=drag.ready?'已对齐':'安装位置';
    }else{
        drag.ready=moved>=(drag.ready?26:36);
    }
    if(!hand)gestures.status(drag.ready?`松开${p.detached?'安装':'拆下'} · ${p.name}`:p.detached?'移入安装圆环':'向外拖动',drag.ready);
    studio.invalidate(true);
}
function endDrag(cancel=false){
    if(!drag)return;
    const {p,ready,source}=drag;drag=null;controls.enabled=true;
    studio.socketPreview(null);
    $('handSocket').hidden=true;gestures.status('');
    if(!cancel&&ready)commit(p,source);
    else if(!cancel){
        const reason=p.detached?'尚未对准安装位置':'移动距离不足';
        if(source==='hand')gestures.message('已放回原位',reason,850);else toast(reason+'，已放回原位');
    }
    studio.invalidate(true);
}
function cancelInteraction(){pending=null;endDrag(true);controls.enabled=true;gestures?.reset();}
function coords(e){return localPoint(canvas,e.clientX,e.clientY);}
canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary||drag)return;
    const [x,y]=coords(e),grip=screenPoint(selected.group.position.clone().add(selected.grip));
    const onPoint=!$('selectionPoint').hidden&&Math.hypot((x-grip.x)*host.clientWidth,(y-grip.y)*host.clientHeight)<15;
    const p=onPoint?selected:pick(x,y);
    if(!p)return;
    e.stopImmediatePropagation();canvas.setPointerCapture(e.pointerId);pending={p,x,y,id:e.pointerId};
    select(p);
},{capture:true});
canvas.addEventListener('pointermove',e=>{
    if(!pending||pending.id!==e.pointerId)return;
    const [x,y]=coords(e);
    if(!drag&&Math.hypot((pending.x-x)*host.clientWidth,(pending.y-y)*host.clientHeight)>6){
        if(!beginDrag(pending.p,pending.x,pending.y,'mouse')){pending=null;return;}
    }
    if(drag?.source==='mouse')moveDrag(x,y);
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
    if(pending?.id!==e.pointerId)return;pending=null;
    if(drag?.source==='mouse')endDrag(type!=='pointerup');
});
window.addEventListener('blur',cancelInteraction);
window.addEventListener('keydown',e=>{if(e.key==='Escape')cancelInteraction();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelInteraction();});

function setExplosion(value){
    explode=value;$('explode').value=Math.round(value*100);$('explodeValue').textContent=$('explode').value+'%';
    $('explode').style.setProperty('--level',$('explodeValue').textContent);$('toggleExplode').setAttribute('aria-pressed',!!value);
    $('modelStatus').textContent=value?'分解预览':xray?'上盖透视':detached().length?`已拆下 ${detached().length} 件`:'整机装配';
    studio.fit(explode);studio.invalidate();
}
function setXray(on){
    xray=on;$('xray').setAttribute('aria-pressed',on);
    for(const obj of byId('shell').group.children){
        obj.userData.solid??=obj.material;
        if(on&&!obj.userData.ghost){
            const translucent=obj.material.clone();translucent.transparent=true;translucent.depthWrite=false;
            translucent.opacity=.126;translucent.color?.set(0x47c1b2);obj.userData.ghost=translucent;
        }
        obj.material=on?obj.userData.ghost:obj.userData.solid;
    }
    studio.invalidate(true);updateUI();
}
function changeDirection(d){
    cancelInteraction();direction=d;setExplosion(0);
    if(mode!=='exam')selected=available()[0]||selected;
    updateUI();save();
}
function view(type){cancelInteraction();studio.view(type,explode);}
function reset(){
    cancelInteraction();parts.forEach(p=>p.detached=false);history=[];mistakes=0;elapsed=0;start=Date.now();timer();
    assessment.reset();legacyAssessment=false;selected=byId('battery');setXray(false);changeDirection('disassemble');view('perspective');
}
function showModal(html){
    cancelInteraction();$('modalContent').innerHTML=html;mountIcons(modal);
    modal.querySelector('h2').id='dialogTitle';if(!modal.open)modal.showModal();modal.scrollTop=0;
}
const showReport=bindReport({showModal,snapshot:()=>({model:'无人机 教学示意',date:new Date().toISOString(),mode,direction,
    durationSeconds:seconds(),detachedCount:detached().length,orderErrors:mistakes,score:assessment.snapshot(mistakes).score,
    operations:history,assessment:assessment.snapshot(mistakes),legacyAssessment})});
$('closeModal').onclick=()=>modal.close();modal.addEventListener('click',e=>{if(e.target===modal)modal.close();});
$('helpBtn').onclick=()=>showModal(`<h2>拆装操作指南</h2>
    <h3>手势抓取</h3><p>开启摄像头后，面向镜头张开拇指与食指。用两指中点对准抓取点，捏合并保持片刻。绿色为拆下，橙色为装回，抓取后会自动切换模式。</p>
    <p>拆解时保持捏合并移开，组装时移入定位圆环。看到绿色确认提示后张开两指。跟踪短暂中断会保留抓取，连续约 0.9 秒丢失或按 Esc 会放回原位。</p>
    <h3>鼠标与视角</h3><p>拖动零件或使用当前组件按钮拆装。空白处拖动旋转，滚轮缩放。选中组件后可在下方组件库查看位置。爆炸视图只用于观察，抓取后自动收拢。</p>
    <p>摄像头画面只在本机识别，不上传或保存。打开报告或离开窗口会取消当前抓取。</p>`);
$('modelInfo').onclick=()=>showModal(`<h2>四旋翼无人机教学模型</h2><p>社区版使用程序化教学模型，包含电池、上盖、飞控主板、三轴云台、四个机臂和四组旋翼。</p><p>内部结构、尺寸与拆装约束均为教学示意，未经工程数据校准，不能作为真实设备维修指导。</p>`);
$('resetAll').onclick=()=>{
    showModal('<h2>重新开始本次实训？</h2><p>恢复完整机体，并清空本轮时长、拆装进度和操作记录。</p><button class="primary-button" id="confirmReset">重新开始</button>');
    $('confirmReset').onclick=()=>{reset();modal.close();toast('已恢复完整机体');};
};
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{
    cancelInteraction();
    if(b.dataset.mode==='exam'){
        showModal('<h2>开始拆装考核</h2><p>本轮进度将清空。独立完成 12 个组件的拆卸与回装，记录操作时长与顺序错误。</p><button class="primary-button" id="startExam">开始考核</button>');
        $('startExam').onclick=()=>{mode='exam';reset();modal.close();};
    }else{mode=b.dataset.mode;updateUI();}
};
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>view(b.dataset.view);
$('resetView').onclick=()=>view('perspective');$('zoomIn').onclick=()=>{if(!drag)studio.zoom(.84);};$('zoomOut').onclick=()=>{if(!drag)studio.zoom(1.19);};
$('xray').onclick=()=>{cancelInteraction();setXray(!xray);};
$('explode').oninput=e=>{cancelInteraction();setExplosion(+e.target.value/100);};
$('toggleExplode').onclick=()=>{cancelInteraction();setExplosion(explode?0:1);};
$('disassemble').onclick=()=>changeDirection('disassemble');$('assemble').onclick=()=>changeDirection('assemble');
$('actionBtn').onclick=()=>{
    cancelInteraction();
    if(!matching(selected)&&!available().length)changeDirection(direction==='disassemble'?'assemble':'disassemble');
    else commit(selected,'button');
};
$('nextBtn').onclick=()=>{
    cancelInteraction();const options=available();if(!options.length||mode==='exam')return;
    const next=options[(options.indexOf(selected)+1)%options.length];select(next);studio.view('perspective',explode);
};
for(const p of parts){
    const b=p.button=document.createElement('button');b.className='part-card';b.dataset.part=p.id;
    const name=({battery:'智能电池',gimbal:'云台相机'})[p.id]||p.name.replace('螺旋桨','旋翼');
    b.innerHTML=`<span class="state-dot"></span><img alt="" draggable="false" src="${p.thumbnail}"><strong>${name}</strong>`;
    b.onclick=()=>{cancelInteraction();select(p);};$('partsShelf').append(b);
}
restore();selected=available()[0]||selected;
gestures=createGestures({parts,check,screenPoint,pick,getDrag:()=>drag,getSelected:()=>selected,beginDrag,moveDrag,endDrag,toast});
flightLab=createFlightLab({canEnter:()=>detached().map(p=>p.name),notify:toast,
    onEnter:()=>{cancelInteraction();gestures.stop();setExplosion(0);setXray(false);parts.forEach(p=>p.group.position.copy(p.home));},
    onExit:()=>{studio.resize(0);view('perspective');updateUI();}
});
$('simulateFlight').innerHTML=icon('navigation')+'模拟飞行';
// 独立实训不检查装配进度，返回工作台时保留拆装进度。
const guardEntry=document.createElement('button');
guardEntry.id='guardEntry';
guardEntry.className='flight-entry';
guardEntry.innerHTML=icon('shield-check')+'反制实训';
$('simulateFlight').after(guardEntry);
guardEntry.onclick=async()=>{
    if(guardLab||flightLab.active||guardEntry.disabled)return;
    guardEntry.disabled=true;
    const host=document.createElement('section');
    host.id='guardLab';
    function close(){
        guardLab=null;
        host.remove();
        document.body.classList.remove('in-flight');
        studio.resize(explode);
        studio.invalidate(true);
        guardEntry.disabled=false;
        guardEntry.focus();
    }
    try {
        const {createLab}=await import('./guard/lab.js');
        if(flightLab.active||modal.open){guardEntry.disabled=false;return;}
        cancelInteraction();
        gestures.stop();
        document.body.classList.add('in-flight');
        document.body.append(host);
        guardLab=createLab(host,close);
    } catch(err) {
        console.error(err);
        close();
        toast('反制实训加载失败，请刷新后重试。');
    }
};
if(location.hash==='#guard')guardEntry.click();
window.addEventListener('pagehide',()=>{save();gestures.stop();});
new ResizeObserver(()=>{if(!flightLab.active&&!guardLab){endDrag(true);studio.resize(explode);}}).observe(host);
const target=new T.Vector3();let last=performance.now();
function animate(now){
    requestAnimationFrame(animate);
    const dt=Math.min(.1,(now-last)/1000);last=now;if(flightLab.active||guardLab)return;
    for(const p of parts){
        if(drag?.p===p)continue;
        target.copy(p.home).lerp(p.exploded,p.detached?1:explode);
        const pos=p.group.position,distance=pos.distanceToSquared(target);if(!distance)continue;
        if(distance<.000009||reduced)pos.copy(target);else pos.lerp(target,1-Math.exp(-dt*13));
        studio.invalidate(true);
    }
    studio.prepare(dt,drag);gestures.tick(now);
    if(studio.draw()||gestures.active!==animate.wasActive)drawGuides(selected,explode,drag,gestures.active);
    animate.wasActive=gestures.active;
}
studio.resize(explode);view('perspective');updateUI();timer();setInterval(timer,1000);setInterval(save,10000);
$('loading').remove();requestAnimationFrame(animate);

// Diagnostics are read-only; camera permission is only requested by the camera button.
window.aerolab={
    getState:()=>({mode,direction,selected:selected.id,detached:detached().map(p=>p.id),mistakes,history:[...history],
        assessment:assessment.snapshot(mistakes),cameraActive:gestures.active,explode,xray,
        drag:drag?{id:drag.p.id,source:drag.source,ready:drag.ready,position:drag.p.group.position.toArray()}:null,gesture:gestures.frame}),
    getHandTargets:()=>gestures.targets.map(t=>({...t})),
    homeScreen:id=>screenPoint(byId(id).home.clone().add(byId(id).grip)),
    partScreen:id=>{const p=byId(id),v=screenPoint(p.group.position.clone().add(p.grip));return{x:v.x*host.clientWidth,y:v.y*host.clientHeight};},
    getFlightState:()=>flightLab.getState(),
    getGuardState:()=>guardLab?.snapshot?.()??{active:false}
};
