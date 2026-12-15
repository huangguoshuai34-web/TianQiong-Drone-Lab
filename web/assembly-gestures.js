import {HandInput} from './hand-input.js';
import {icon} from './vendor/lucide.js';

const $=id=>document.getElementById(id);
const clamp=(n,low,high)=>Math.max(low,Math.min(n,high));
const edges=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];

function skeleton(ctx,points,r,active=false){
    ctx.lineCap='round';ctx.lineWidth=r*.65;ctx.strokeStyle=active?'#ffcb86':'#66f7db';
    ctx.beginPath();
    for(const [a,b] of edges){ctx.moveTo(...points[a]);ctx.lineTo(...points[b]);}
    ctx.stroke();
    for(const [i,[x,y]] of points.entries()){
        ctx.beginPath();ctx.arc(x,y,r*(i===4||i===8?1.38:1),0,2*Math.PI);
        ctx.fillStyle='#f2fff9';ctx.fill();ctx.stroke();
    }
}

// The idle scope and live preview share the same 21-landmark topology.
function idleScope(){
    const ctx=$('cameraPlaceholder').getContext('2d');
    for(let x=0;x<800;x+=20)for(let y=0;y<420;y+=20){ctx.fillStyle='#73e3cd30';ctx.fillRect(x,y,2,2);}
    ctx.translate(0,9);
    const points=[[420,364],[342,304],[305,252],[262,212],[222,185],[333,194],[319,130],[312,82],[306,45],
        [394,178],[392,106],[391,61],[390,24],[451,189],[460,121],[465,79],[467,48],
        [501,216],[523,166],[535,131],[547,102]];
    ctx.strokeStyle='#a6ead825';ctx.lineWidth=1.4;
    for(const r of [179,195,257]){ctx.beginPath();ctx.arc(393,233,r,0,Math.PI*2);ctx.stroke();}
    for(let i=0;i<2;i++)for(let y=76;y<354;y+=16){
        const x=i?679:119;ctx.fillStyle='#6cb4a67a';ctx.fillRect(x,y,y%64===12?22:7,1.5);
    }
    ctx.save();ctx.beginPath();ctx.moveTo(360,447);
    ctx.bezierCurveTo(375,328,340,370,283,261);ctx.bezierCurveTo(240,217,172,192,211,170);
    ctx.bezierCurveTo(236,155,278,206,305,208);
    const fingers=[[[333,194],[319,130],[312,82],[306,45]],[[394,178],[392,106],[391,61],[390,24]],
        [[451,189],[460,121],[465,79],[467,48]],[[501,216],[523,166],[535,131],[547,102]]];
    for(const [[x,y],[a,b],[c,d],[e,f]] of fingers){
        ctx.quadraticCurveTo(x-25,y+8,x-23,y-12);ctx.bezierCurveTo(a-22,b,c-21,d,e-18,f);
        ctx.bezierCurveTo(e-18,f-27,e+19,f-27,e+19,f);ctx.bezierCurveTo(c+22,d,a+21,b,x+21,y-12);
    }
    ctx.bezierCurveTo(510,278,464,333,488,447);ctx.closePath();
    ctx.fillStyle='#2bd3ab25';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#69e7caaa';ctx.stroke();ctx.clip();
    for(let y=0;y<442;y+=11)for(let x=150;x<590;x+=11){
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+11,y+11);ctx.lineTo(x+11,y);ctx.closePath();
        ctx.lineWidth=.85;ctx.strokeStyle='#60efd765';ctx.stroke();ctx.fillStyle='#82e6db96';ctx.fillRect(x-1,y-1,2,2);
    }
    ctx.restore();ctx.shadowBlur=13;ctx.shadowColor='#1cf4cd';skeleton(ctx,points,5);
    for(const i of [4,8]){ctx.beginPath();ctx.arc(...points[i],30,0,2*Math.PI);ctx.strokeStyle='#52efc6b8';ctx.lineWidth=2;ctx.stroke();}
}

export function createGestures({parts,check,screenPoint,pick,getDrag,getSelected,beginDrag,moveDrag,endDrag,toast}){
    const input=new HandInput(),host=$('canvasHost'),layer=$('handLayer'),cursor=$('gestureCursor'),video=$('video');
    const panel=$('gesturePanel'),btn=$('cameraBtn'),hud=$('handHud'),canvas=$('handCanvas');
    const handles=new Map(parts.map(p=>{
        const el=document.createElement('div');el.className='hand-handle';el.hidden=true;el.dataset.handPart=p.id;
        el.innerHTML=icon('crosshair')+`<span>${p.name}</span>`;layer.append(el);return [p.id,el];
    }));
    let stream=null,landmarker=null,loading=null,run=0,active=false,starting=false,lastVideo=-1,lastInfer=0;
    let targets=[],hover=null,locked=null,frame=input.result(null,''),feedbackUntil=0;
    idleScope();
    function message(title,hint,delay=0){
        if($('gestureState').textContent!==title)$('gestureState').textContent=title;
        if($('gestureHint').textContent!==hint)$('gestureHint').textContent=hint;
        feedbackUntil=performance.now()+delay;
    }
    function reset(){
        input.reset();frame=input.result(null,'');hover=locked=null;feedbackUntil=0;cursor.hidden=true;
        if(getDrag()?.source==='hand')endDrag(true);
    }
    function positionHandles(){
        targets=[];const w=host.clientWidth,h=host.clientHeight;
        const off=!!getDrag()||$('modal').open,selected=getSelected();
        const insetX=w<600?43:74,insetY=h<460?70:88;
        for(const p of parts){
            const el=handles.get(p.id),operation=p.detached?'assemble':'disassemble';
            el.hidden=off||!!check(p,operation);if(el.hidden)continue;
            const v=screenPoint(p.group.position.clone().add(p.grip));
            const ox=clamp(v.x*w,insetX,w-insetX),oy=clamp(v.y*h,insetY,h-insetY);
            let x=ox,y=oy;
            // A bounded spiral separates close projections, even with the shell in front.
            for(let k=1;k<125&&targets.some(t=>Math.hypot(x-t.x*w,y-t.y*h)<(w<540?39:52));k++){
                const r=(w<540?17:24)*Math.sqrt(k),a=k*2.4;
                x=clamp(ox+Math.cos(a)*r,insetX,w-insetX);y=clamp(oy+Math.sin(a)*r,insetY,h-insetY);
            }
            targets.push({id:p.id,x:x/w,y:y/h,operation});el.style.left=x+'px';el.style.top=y+'px';
            el.classList.toggle('assembly',p.detached);el.classList.toggle('hover',hover===p.id);
            el.classList.toggle('up',y>h-122);el.classList.toggle('next',!hover&&p===selected);
        }
    }
    function aim(x,y){
        const distances=targets.map(t=>({id:t.id,d:Math.hypot((x-t.x)*host.clientWidth,(y-t.y)*host.clientHeight)})).sort((a,b)=>a.d-b.d);
        const near=distances[0],last=distances.find(t=>t.id===hover),range=clamp(host.clientWidth*.044,27,51);
        if(last&&last.d<range+12&&last.d<near.d+10)return last.id;
        if(near&&near.d<=range)return near.id;
        const hit=pick(x,y);return targets.some(t=>t.id===hit?.id)?hit.id:null;
    }
    function status(text,ready=false){
        if(hud.textContent!==text)hud.textContent=text;
        hud.classList.toggle('ready',ready);hud.hidden=!text;
    }
    function process(points,now){
        frame=input.update(points,now,(video.videoWidth||640)/(video.videoHeight||480));
        const {x,y,visible,phase,progress,event,needsOpen,lost,ratio,pinched}=frame;
        cursor.hidden=!visible;cursor.classList.toggle('pinched',pinched);cursor.classList.toggle('lost',lost);
        cursor.style.setProperty('--pct',(phase==='hold'?100:progress*100)+'%');
        $('pinchBar').style.transform=`scaleX(${visible?clamp((.81-ratio)/.54,0,1):0})`;
        const badge=!visible?'等待手部':lost?'跟踪中断':pinched?'已捏合':'跟踪中';
        if($('cameraBadge').textContent!==badge)$('cameraBadge').textContent=badge;
        if(event==='cancel'){
            if(getDrag()?.source==='hand')endDrag(true);
            message('跟踪中断','已取消抓取，请重新张开手指',900);
        }
        const closing=phase==='pinching'||event==='grab';
        if(!closing)locked=null;
        if(!visible||lost||getDrag()||needsOpen)hover=null;
        else if(!pinched||event==='grab'){
            const next=aim(x,y);
            if(closing&&!locked){
                const last=targets.find(t=>t.id===hover);
                locked=last&&Math.hypot((x-last.x)*host.clientWidth,(y-last.y)*host.clientHeight)<62?last.id:next;
            }
            hover=locked||next;
        }
        const t=targets.find(t=>t.id===hover);
        cursor.classList.toggle('lock',!!t&&!closing);
        cursor.style.left=100*(t?.x??x)+'%';cursor.style.top=100*(t?.y??y)+'%';
        if(event==='grab'&&!getDrag()){
            const p=parts.find(p=>p.id===hover);
            if(p&&beginDrag(p,x,y,'hand')){feedbackUntil=0;hover=null;}
            else message('未抓住组件','张手后重新对准抓取点',900);
        }
        // Don't move the payload while the fingers separate, or while the tracker is uncertain.
        if(getDrag()?.source==='hand'&&visible&&!lost&&ratio<=.72)moveDrag(x,y);
        if(event==='release'&&getDrag()?.source==='hand')endDrag();
        const drag=getDrag();
        if(drag?.source==='hand'){
            const action=drag.p.detached?'安装':'拆下';
            const title=lost?'跟踪中断，保持抓取':phase==='releasing'?'正在确认':drag.ready?`张手${action} · ${drag.p.name}`:`${drag.p.detached?'对准安装圆环':'向外移动'} · ${drag.p.name}`;
            status(title,drag.ready&&!lost);
            message(lost?'暂时丢失手部':drag.p.name,lost?'等待恢复跟踪':drag.ready?'已到位，张手确认':drag.p.detached?'保持捏合，移入安装圆环':'保持捏合，移离原位');
        }else{
            if(!drag)status('');
            if(now<feedbackUntil)return;
            const target=parts.find(p=>p.id===hover);
            if(!visible)message('等待手部进入画面','张开拇指和食指');
            else if(lost)message('跟踪暂时中断','将手放回镜头');
            else if(needsOpen)message('准备抓取','张开拇指和食指');
            else if(target)message(target.name,closing?'正在锁定目标':target.detached?'捏合抓取，移至安装圆环':'捏合抓取，移离原位');
            else message(pinched?'请先松开手指':'手部已识别',pinched?'张手后重新对准目标':'对准抓取点，捏合拿取');
        }
    }
    function tick(now){
        if(!active)return;
        positionHandles();
        if($('modal').open||document.hidden){reset();return;}
        if(now-lastInfer<32)return;
        if(video.readyState<2||video.currentTime===lastVideo){
            if(now-lastInfer>210)process(null,now);
            return;
        }
        lastVideo=video.currentTime;lastInfer=now;
        try{
            const points=landmarker.detectForVideo(video,now).landmarks?.[0],ctx=canvas.getContext('2d');
            if(canvas.width!==video.videoWidth||canvas.height!==video.videoHeight){canvas.width=video.videoWidth;canvas.height=video.videoHeight;}
            ctx.clearRect(0,0,canvas.width,canvas.height);process(points,now);
            if(points?.length===21&&!frame.lost)skeleton(ctx,points.map(p=>[p.x*canvas.width,p.y*canvas.height]),canvas.width*.006,frame.pinched);
        }catch(e){failure(e);}
    }
    async function detector(){
        const {FilesetResolver,HandLandmarker}=await import('./vendor/vision_bundle.mjs');
        const vision=await FilesetResolver.forVisionTasks('./vendor/wasm');
        return HandLandmarker.createFromOptions(vision,{baseOptions:{modelAssetPath:'./vendor/hand_landmarker.task',delegate:'CPU'},
            runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.55,minHandPresenceConfidence:.55,minTrackingConfidence:.5});
    }
    function stop(){
        run++;active=starting=false;reset();targets=[];
        stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;
        layer.hidden=true;status('');canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
        $('cameraPlaceholder').hidden=false;$('cameraCaption').hidden=true;panel.classList.remove('on','warn');
        $('cameraBadge').classList.remove('live');$('cameraBadge').textContent='未开启';btn.setAttribute('aria-pressed','false');
        btn.innerHTML=icon('video')+'开启摄像头';
    }
    function failure(error){
        stop();const reason={NotAllowedError:'浏览器未授权摄像头',NotFoundError:'未检测到摄像头',NotReadableError:'摄像头被占用或已断开',SecurityError:'浏览器已禁用摄像头'}[error.name]||'摄像头或识别模型暂不可用';
        panel.classList.add('warn');$('cameraCaption').hidden=false;$('cameraBadge').textContent='连接失败';
        message(reason,'仍可使用鼠标拆装');btn.innerHTML=icon('video')+'重新连接';toast(reason);
    }
    async function start(){
        if(starting||active){stop();return;}
        const token=++run;starting=true;panel.classList.remove('warn');$('cameraCaption').hidden=true;
        btn.innerHTML=icon('x')+'取消连接';$('cameraBadge').textContent='等待授权';
        try{
            if(!loading) {
                const check=await fetch('./vendor/hand_landmarker.task',{method:'HEAD'});
                if(run!==token)return;
                if(!check.ok || check.headers.get('content-type')?.includes('text/html')) {
                    stop();
                    $('cameraBadge').textContent='未安装模型';
                    toast('请按 README 安装手势模型，或继续使用鼠标和触屏。');
                    return;
                }
            }
            if(!navigator.mediaDevices?.getUserMedia)throw new DOMException('','SecurityError');
            const media=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},facingMode:'user'},audio:false});
            if(run!==token){media.getTracks().forEach(t=>t.stop());return;}
            stream=media;video.srcObject=media;
            for(const track of media.getVideoTracks())track.onended=()=>{if(run===token)failure({name:'NotReadableError'});};
            await video.play();if(run!==token)return;
            $('cameraBadge').textContent='载入手势模型';
            loading??=detector().catch(e=>{loading=null;throw e;});
            const model=await loading;if(run!==token)return;
            landmarker=model;starting=false;active=true;lastVideo=-1;lastInfer=0;reset();
            layer.hidden=false;$('cameraPlaceholder').hidden=true;$('cameraCaption').hidden=false;
            panel.classList.add('on');$('cameraBadge').classList.add('live');$('cameraBadge').textContent='已连接';
            btn.innerHTML=icon('video-off')+'关闭摄像头';btn.setAttribute('aria-pressed','true');
            message('等待手部进入画面','张开拇指和食指');positionHandles();
        }catch(e){if(run===token)failure(e);}
    }
    btn.onclick=start;
    return {get active(){return active;},get targets(){return targets;},get frame(){return {...frame,hover};},tick,reset,stop,message,status};
}
