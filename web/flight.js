import * as THREE from 'three';
import {OrbitControls} from 'three/addons/OrbitControls.js';
import {FlightDynamics,FLIGHT_LESSON} from './flight-core.js';
import {createMapPicker} from './race/picker.js';
import {localRect} from './mobile-landscape.js';
import {createTrainingEnvironment} from './flight-environment.js';
import {CHALLENGE_ROUTE,TRAINING_RINGS} from './flight-course.js';
import {FLIGHT_MODE_NAMES,recordFlightBest,renderAssessment,renderFlightResult,createFlightChime} from './flight-assessment-ui.js';

export function createFlightLab({canEnter,onEnter,onExit,notify}){
    const dynamics=new FlightDynamics();let active=false,renderer,scene,camera,orbit,aircraft,rotors=[],flightModel,modelInfo,lastTime=0,view='follow',sessionId='',persisted=false,reported=false,drawTime=0,environment,sceneReady=false,loadingPromise,resizeObserver,animationId=0,entryToken=0;
    const keys=new Set(),sticks={left:{x:0,y:0},right:{x:0,y:0}},bindings=[],chime=createFlightChime();let mode='basic',feedbackId=0,feedbackTimer=0;
    const shell=document.createElement('section');shell.id='flightLab';shell.className='flight-lab';shell.hidden=true;
    const droneIcon='<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M13 17h14v10H13zM20 27v5m-4 0h8M13 19 6 11m21 8 7-8M13 25l-7 5m21-5 7 5"/><ellipse cx="7" cy="10" rx="6" ry="2.3"/><ellipse cx="33" cy="10" rx="6" ry="2.3"/><ellipse cx="6" cy="30" rx="5" ry="2"/><ellipse cx="34" cy="30" rx="5" ry="2"/></svg>';
    const gaugeIcon='<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M7 31a17 17 0 1 1 26 0M20 5v5M6 17l5 2m23-2-5 2M10 8l3 5m17-5-3 5M20 25l9-12"/><circle cx="20" cy="25" r="3"/></svg>';
    const batteryIcon='<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M15 6V3h10v3M12 7h16v29H12z"/><path fill="currentColor" stroke="none" d="M15 17h10v16H15z"/></svg>';
    shell.innerHTML=`<div class="flight-world"><div id="flightCanvas"></div>
    <div class="flight-mission"><h1>飞行训练 <span><b id="flightLiveScore">0</b><small> / 100</small></span></h1><div class="flight-mode-switch" aria-label="训练模式"><button data-flight-mode="basic" class="active">基础训练</button><button data-flight-mode="challenge">航线闯关 · 9 站</button></div><p id="flightModePath">起飞 → 悬停 → 精准降落</p><small id="flightStatus">待起飞 · 机体装配完整</small><div class="mission-progress"><span id="flightMissionProgress"></span></div><div class="flight-target"><strong id="flightTarget">第一步 · 自动起飞至 2 m</strong><small id="flightTargetMeta"></small></div><div class="flight-score-meta"><span id="flightGrade">累计教学分</span><span id="flightCombo">起飞 · 稳定 · 精准</span></div></div>
    <nav class="flight-toolbar" aria-label="训练工具"><button id="flightBack">← 返回拆装</button><span></span><button data-flight-view="follow" class="active">跟随</button><button data-flight-view="showcase">看模型</button><button data-flight-view="orbit">自由</button><button data-flight-view="top">俯视</button><span></span><select id="flightCruise" aria-label="飞行速度"><option value="3">练习 · 3 m/s</option><option value="8">巡航 · 8 m/s</option><option value="15">快速 · 15 m/s</option><option value="25">极速 · 25 m/s</option></select><button id="flightHome">辅助返航</button><button id="flightSound" aria-pressed="false">音效关</button><button id="flightPause">暂停</button><button id="flightOpenDetails">训练详情 ☰</button></nav>
    <div id="flightFeedback" class="flight-feedback" role="status" hidden></div>
    <div class="flight-minimap"><canvas id="flightMap" width="400" height="360" aria-label="实时训练场地图"></canvas><span>360 × 360 m · 实时位置</span></div>
    <div class="flight-telemetry"><div><i>${droneIcon}</i><section><small>高度</small><strong id="flightHeight">0.0</strong><span>m</span></section></div><div><i>${gaugeIcon}</i><section><small>速度</small><strong id="flightSpeed">0.0</strong><span>m/s</span></section></div><div><i>${batteryIcon}</i><section><small>模拟电量</small><strong id="flightBattery">100</strong><span>%</span></section></div></div>
    <div class="flight-instruments"><span>HDG <b id="flightYaw">000</b>°</span><span>TIME <b id="flightTime">00:00</b></span><span>辅助定高</span></div>
    <div class="flight-controls"><div class="flight-stick-wrap main-stick"><div class="flight-stick" id="rightStick" aria-label="方向摇杆：前后与左右"><span>⌃</span><span>⌄</span><b>‹</b><b>›</b><i></i></div><small>方向 · W A S D</small></div><div class="flight-stick-wrap altitude-stick"><div class="flight-stick" id="leftStick" aria-label="左摇杆：升降与偏航"><span>升</span><span>降</span><b>↶</b><b>↷</b><i></i></div><small>升降 / 偏航 · R F / Q E</small></div></div>
    <div class="flight-action-buttons"><button id="flightUp" aria-label="按住上升"><i>⬆</i>上升</button><button id="flightDown" aria-label="按住下降"><i>⬇</i>下降</button><button id="flightHover"><i>◎</i>悬停</button><button id="flightLand"><i>${droneIcon}</i>降落</button></div>
    <button id="flightTakeoff" class="flight-start"><i>▶</i><span>开始训练</span></button>
    <div class="flight-hint" id="flightHint" role="status">点击开始训练，自动起飞至 2 m。</div>
    <div class="flight-pause-mask" id="flightPauseMask" hidden><strong>训练已暂停</strong><p>切换窗口后自动暂停，点击继续恢复。</p><button id="flightResume">继续训练 →</button></div></div>
    <aside class="flight-panel" id="flightDetails" hidden><button id="flightCloseDetails" class="flight-close" aria-label="关闭训练详情">×</button><div class="flight-panel-heading"><h2 id="flightPanelTitle">基础飞行实训</h2><span>组装 → 试飞</span></div><p class="flight-intro" id="flightPanelIntro">完成起飞、定点悬停与起降区降落，建立基础操控感知。</p>
    <ol class="flight-tasks"><li id="flightTask1"><b>01</b><div><strong>模拟起飞</strong><p>机体检查完成，爬升至 2 m。</p></div><em></em></li><li id="flightTask2"><b>02</b><div><strong>定点悬停</strong><p>起降区中心 1 m 内、高度 2 ± 0.4 m，低速稳定保持 8 秒。</p><div class="flight-task-track"><span id="flightHoverBar"></span></div><small id="flightHoverTime">0.0 / 8.0 秒</small></div><em></em></li><li id="flightTask3"><b>03</b><div><strong>精准降落</strong><p>返回起降区中心 1.2 m 内，点击降落完成着陆。</p></div><em></em></li></ol>
    <section id="flightRouteSection" class="flight-route-section" hidden><h3>按序通过 · 重复穿越不计分</h3><ol id="flightRoute" class="flight-route"></ol><p>从门环的一侧真正穿到另一侧。地图连线仅为顺序提示，可自行绕开障碍。</p></section>
    <section class="flight-assessment"><h3>本轮评分 <span id="flightAssistTag">本轮自主操控</span></h3><div id="flightBreakdown"></div><p id="flightScoreRules"></p><small>安全分随任务进度获得；碰撞每次扣 8 分，越界每次扣 5 分，安全项最低 0 分。降落按中心偏差与接地速度计分。</small><div id="flightBadges" class="flight-badges"></div><p id="flightPersonalBest"></p></section>
    <div class="flight-keys"><h3>操控方式 · 美国手布局</h3><p><kbd>W</kbd><kbd>S</kbd> 前后　<kbd>A</kbd><kbd>D</kbd> 左右</p><p><kbd>R</kbd><kbd>F</kbd> 升降　<kbd>Q</kbd><kbd>E</kbd> 偏航</p><p><kbd>T</kbd> 起飞　<kbd>空格</kbd> 悬停　<kbd>L</kbd> 降落</p><p>按机头方向运动；松杆辅助制动与定高。可拖动屏幕双摇杆练习。模式在落地后切换，切换会开始新一轮。</p></div>
    <label class="flight-wind"><input type="checkbox" id="flightWind"> 轻微扰动练习 <span>可选</span></label>
    <div class="flight-result" id="flightResult" hidden></div><div class="flight-panel-buttons"><button id="flightExport">导出训练记录 ↗</button><button id="flightHistory">历史记录</button><button id="flightRestart">重新训练</button></div>
    <div class="flight-course"><strong>CAAC 操控员执照备考课程 · 拟对接</strong><p>预留培训机构课程接入。当前为基础操控教学模拟，目标与评分为平台自定义，未对接官方考试大纲或认证考核。</p><small>简化辅助飞行动力学 · 训练边界 ±180 m / 高度 80 m</small></div></aside>`;
    document.body.append(shell);const el=id=>shell.querySelector('#'+id);
    el('flightPanelIntro').after(el('flightResult'));
    const entry=document.createElement('button');entry.id='simulateFlight';entry.className='flight-entry';entry.textContent='↗ 模拟飞行';document.querySelector('.workspace-tabs').append(entry);
    const statusNames={grounded:'待起飞',takingoff:'起飞爬升',flying:'飞行中',landing:'正在降落'};
    function clearInput(){keys.clear();for(const name of ['left','right']){sticks[name].x=sticks[name].y=0;}bindings.forEach(reset=>reset());}
    function updateEntry(){const missing=canEnter();entry.classList.toggle('locked',missing.length>0);entry.title=missing.length?'请先完成组装：'+missing.join('、'):'机体已装配完整，可进入模拟飞行';entry.setAttribute('aria-label',missing.length?'模拟飞行，需先完成组装':'模拟飞行，机体已装配完整');}
    function saveSession(reason='进行中'){
        const s=dynamics.snapshot();if(!sessionId||s.airtime<.1)return;
        const record={id:sessionId,date:new Date().toISOString(),lesson:FLIGHT_MODE_NAMES[s.assessment.mode],criteriaSource:'平台自定义教学目标；非官方考试标准',result:s.completed?'完成':reason,metrics:s};
        try{let records=JSON.parse(localStorage.getItem('tq-ce-flight-v1')||'[]');if(!Array.isArray(records))records=[];records=records.filter(r=>r.id!==sessionId);records.unshift(record);localStorage.setItem('tq-ce-flight-v1',JSON.stringify(records.slice(0,20)));persisted=true;}catch{if(!persisted)notify('飞行记录暂无法保存，可使用导出功能。');}
    }
    function buildScene(){
        renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;el('flightCanvas').append(renderer.domElement);
        scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(48,1,.08,1900);camera.position.set(0,3.3,9);orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=true;orbit.minDistance=2;orbit.maxDistance=260;orbit.maxPolarAngle=Math.PI*.49;orbit.enabled=false;
        environment=createTrainingEnvironment(scene,renderer);
        aircraft=new THREE.Group();scene.add(aircraft);
        loadingPromise=environment.ready.then(assets=>{
            const drone=assets.drone.clone(true);flightModel=drone;
            const box=new THREE.Box3().setFromObject(drone),size=box.getSize(new THREE.Vector3());let source='procedural',meshCount=0,triangles=0;const textures=new Set();
            drone.traverse(o=>{if(/^Rotor[0-3]$/.test(o.name))rotors.push(o);if(o.isMesh){meshCount++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;for(const m of Array.isArray(o.material)?o.material:[o.material])for(const t of Object.values(m||{}))if(t?.isTexture)textures.add(t.uuid);}});
            rotors.sort((a,b)=>a.name.localeCompare(b.name));
            modelInfo={source,dimensions:{x:size.x,y:size.y,z:size.z},bounds:{min:{x:box.min.x,y:box.min.y,z:box.min.z},max:{x:box.max.x,y:box.max.y,z:box.max.z}},meshCount,triangles,textureCount:textures.size,groundOffset:.16};
            drone.rotation.y=Math.PI;aircraft.add(drone);
            dynamics.colliders=environment.colliders;dynamics.gates=environment.gates;sceneReady=true;
        });
        resizeObserver=new ResizeObserver(resize);resizeObserver.observe(el('flightCanvas'));resize();
    }
    function discardScene(){
        resizeObserver?.disconnect();const disposed=new Set();
        scene?.traverse(o=>{if(o.geometry&&!disposed.has(o.geometry)){disposed.add(o.geometry);o.geometry.dispose();}for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!m||disposed.has(m))continue;disposed.add(m);for(const value of Object.values(m))if(value?.isTexture&&!disposed.has(value)){disposed.add(value);value.dispose();}m.dispose();}});
        scene?.background?.dispose?.();scene?.environment?.dispose?.();orbit?.dispose();renderer?.dispose();renderer?.domElement.remove();renderer=scene=camera=orbit=aircraft=environment=loadingPromise=flightModel=modelInfo=undefined;rotors=[];sceneReady=false;
    }
    function resize(){if(!renderer||!active)return;const r=el('flightCanvas').getBoundingClientRect();if(!r.width||!r.height)return;renderer.setSize(r.width,r.height);camera.aspect=r.width/r.height;camera.updateProjectionMatrix();}
    async function enter(){
        if(active)return;
        const missing=canEnter();if(missing.length){notify('请先完成组装，再模拟飞行：'+missing.join('、'));return;}
        const token=++entryToken;onEnter();active=true;document.body.classList.add('in-flight');shell.hidden=false;
        el('flightStatus').textContent='正在加载立体训练场…';el('flightTakeoff').disabled=true;
        try{if(!renderer)buildScene();resize();await loadingPromise;if(!active||token!==entryToken)return;reset();resize();el('flightTakeoff').focus();lastTime=performance.now();animationId=requestAnimationFrame(frame);}
        catch(e){if(!active||token!==entryToken)return;notify('训练场加载失败，请检查本地模型文件后重新打开：'+e.message);exit();discardScene();}
    }
    function exit(){entryToken++;cancelAnimationFrame(animationId);animationId=0;saveSession(dynamics.completed?'完成':'已退出');clearInput();active=false;shell.hidden=true;document.body.classList.remove('in-flight');onExit();updateEntry();entry.focus();}
    function reset(nextMode=mode){
        mode=nextMode;clearInput();dynamics.reset(mode);sessionId=globalThis.crypto?.randomUUID?.()||String(Date.now());persisted=false;reported=false;clearTimeout(feedbackTimer);el('flightFeedback').hidden=true;
        el('flightWind').checked=false;el('flightCruise').value='3';el('flightResult').hidden=true;el('flightPauseMask').hidden=true;el('flightPause').textContent='暂停';drawTime=0;el('flightDetails').hidden=true;setView('follow');if(camera){camera.position.set(0,1.61,5.25);camera.lookAt(0,1.1,0);}updateUI();
    }
    function pause(value){if(!active)return;clearInput();dynamics.setPaused(value);el('flightPauseMask').hidden=!value;el('flightPause').textContent=value?'继续':'暂停';updateUI();}
    function input(){
        const down=key=>keys.has(key)?1:0;
        return {forward:Math.max(-1,Math.min(1,down('KeyW')+down('ArrowUp')-down('KeyS')-down('ArrowDown')-sticks.right.y)),right:Math.max(-1,Math.min(1,down('KeyD')+down('ArrowRight')-down('KeyA')-down('ArrowLeft')+sticks.right.x)),up:Math.max(-1,Math.min(1,down('KeyR')-down('KeyF')-sticks.left.y)),yaw:Math.max(-1,Math.min(1,down('KeyQ')-down('KeyE')-sticks.left.x))};
    }
    function setView(next){view=next;if(orbit){orbit.enabled=view==='orbit';if(view==='orbit'){const offset=new THREE.Vector3(3,2.4,4).applyAxisAngle(new THREE.Vector3(0,1,0),dynamics.yaw);camera.position.set(dynamics.x+offset.x,dynamics.height+offset.y,dynamics.z+offset.z);orbit.target.set(dynamics.x,dynamics.height+.4,dynamics.z);orbit.update();}}shell.querySelectorAll('[data-flight-view]').forEach(b=>b.classList.toggle('active',b.dataset.flightView===view));}
    function command(name){if(!active||!sceneReady||dynamics.paused)return;chime.unlock();clearInput();const accepted=dynamics[name]();if(name==='returnHome'&&!accepted)notify(dynamics.events.at(-1)?.detail||'请先起飞再返航');updateUI();}
    function drawMap(s){
        const c=el('flightMap').getContext('2d'),w=400,h=360,cx=200,cy=173,scale=.79;const map=(x,z)=>[cx+x*scale,cy+z*scale];c.clearRect(0,0,w,h);c.strokeStyle='rgba(169,212,244,.2)';c.lineWidth=1;for(let i=0;i<9;i++){c.beginPath();c.moveTo(36+i*41,35);c.lineTo(36+i*41,315);c.stroke();}for(let i=0;i<8;i++){c.beginPath();c.moveTo(36,35+i*40);c.lineTo(364,35+i*40);c.stroke();}c.strokeStyle='rgba(217,231,140,.6)';c.strokeRect(cx-180*scale,cy-180*scale,360*scale,360*scale);c.fillStyle='rgba(104,210,79,.2)';c.beginPath();c.arc(cx,cy,19,0,Math.PI*2);c.fill();c.strokeStyle='#c6f59e';c.stroke();c.font='bold 22px Arial';c.textAlign='center';c.fillStyle='#eaffd2';c.fillText('H',cx,cy+8);
        for(const g of environment?.gates||[]){const [x,y]=map(g.x,g.z);c.strokeStyle='#85ccff';c.lineWidth=3;c.beginPath();c.moveTo(x-g.w*scale/2,y);c.lineTo(x+g.w*scale/2,y);c.stroke();}for(const r of TRAINING_RINGS){const [x,y]=map(r.x,r.z);c.strokeStyle='#f8cc79';c.lineWidth=2;c.beginPath();c.arc(x,y,4,0,Math.PI*2);c.stroke();}
        if(s.assessment?.mode==='challenge'){const index=s.assessment.checkpointIndex;c.setLineDash([4,5]);c.strokeStyle='rgba(173,230,247,.4)';c.lineWidth=1.5;c.beginPath();c.moveTo(cx,cy);CHALLENGE_ROUTE.forEach(g=>c.lineTo(...map(g.x,g.z)));c.lineTo(cx,cy);c.stroke();c.setLineDash([]);CHALLENGE_ROUTE.forEach((g,i)=>{const [x,y]=map(g.x,g.z);c.fillStyle=i<index?'#68e3a3':i===index?'#63e8ff':'#335c77';c.strokeStyle=i===index?'#fff':'#92b7c9';c.lineWidth=i===index?2.5:1;c.beginPath();c.arc(x,y,i===index?12:9,0,Math.PI*2);c.fill();c.stroke();c.fillStyle=i<=index?'#123345':'#e7f4ff';c.font='bold 13px Arial';c.fillText(i<index?'✓':i+1,x,y+4);});}
        const [x,y]=map(dynamics.x,dynamics.z);c.save();c.translate(x,y);c.rotate(-dynamics.yaw);c.shadowColor='#47cfff';c.shadowBlur=14;c.fillStyle='#5cd7ff';c.strokeStyle='#d3f3ff';c.lineWidth=2;c.beginPath();c.moveTo(0,-12);c.lineTo(8,9);c.lineTo(0,4);c.lineTo(-8,9);c.closePath();c.fill();c.stroke();c.restore();c.fillStyle='#e8f5ff';c.font='22px Arial';c.fillText('N',200,26);c.fillText('S',200,347);c.fillText('W',18,182);c.fillText('E',382,182);
    }
    function updateUI(){
        const s=dynamics.snapshot(),a=s.assessment;drawMap(s);renderAssessment(el,s);el('flightBattery').textContent=Math.max(0,100-Math.floor(s.airtime/12));el('flightMissionProgress').style.width=(([s.takeoffDone,s.hoverDone,s.landingDone].filter(Boolean).length+(a.mode==='challenge'?a.checkpointIndex:0))/(a.mode==='challenge'?12:3)*100)+'%';el('flightTakeoff').querySelector('span').textContent=s.completed?'训练完成':s.status==='grounded'?'开始训练':s.status==='takingoff'?'正在起飞':'训练进行中';el('flightUp').disabled=el('flightDown').disabled=s.status!=='flying'||s.paused;el('flightHeight').textContent=s.height.toFixed(1);el('flightSpeed').textContent=s.horizontalSpeed.toFixed(1);el('flightYaw').textContent=String(Math.round((-s.yaw*180/Math.PI%360+360)%360)).padStart(3,'0');el('flightTime').textContent=String(Math.floor(s.airtime/60)).padStart(2,'0')+':'+String(Math.floor(s.airtime%60)).padStart(2,'0');
        el('flightStatus').textContent=s.completed?'训练完成 · 已安全着陆':s.paused?'训练已暂停':statusNames[s.status]+' · '+(s.returning?'辅助返航':s.cruiseSpeed+' m/s 档 · '+(a.mode==='challenge'?'航线 '+a.checkpointIndex+'/9':'自由练习'));
        shell.querySelectorAll('[data-flight-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.flightMode===mode);b.disabled=s.status!=='grounded';b.setAttribute('aria-pressed',String(b.dataset.flightMode===mode));});
        for(const [i,done] of [[1,s.takeoffDone],[2,s.hoverDone],[3,s.landingDone]]){el('flightTask'+i).classList.toggle('done',done);el('flightTask'+i).querySelector('em').textContent=done?'✓':'';}
        el('flightHoverBar').style.width=Math.min(100,s.hoverHold/8*100)+'%';el('flightHoverTime').textContent=Math.min(8,s.hoverHold).toFixed(1)+' / 8.0 秒';
        el('flightTakeoff').disabled=s.status!=='grounded'||s.paused||s.completed;el('flightHover').disabled=s.status!=='flying'||s.paused;el('flightLand').disabled=!['takingoff','flying'].includes(s.status)||s.paused;el('flightHome').disabled=s.status!=='flying'||s.paused;
        let hint='点击起飞，自动爬升至教学目标高度 2 m。';
        if(s.status==='takingoff')hint='正在爬升，观察高度变化；起飞阶段由辅助控制接管。';
        if(s.status==='flying')hint=s.hoverDone?(a.nextCheckpoint?`前往 ${a.nextCheckpoint.label}，建议高度 ${a.nextCheckpoint.targetHeight.toFixed(1)} m；完整穿过开口，按顺序计分。`:'悬停任务完成。回到 H 起降区后点击降落，落点越接近中心得分越高。'):dynamics.stable?'保持稳定，正在累计连续悬停时间…':'返回 H 区域上方、高度 2 m 附近并松杆，稳定保持 8 秒。';
        if(s.status==='landing')hint='正在当前位置垂直降落，观察着陆点与 H 区域的偏差。';
        if(s.lastLanding&&!s.completed&&s.status==='grounded')hint=s.lastLanding.offset>1.2?'本次着陆偏离起降区。再次起飞，操控返回中心后降落。':a.mode==='challenge'&&a.checkpointIndex<9?'本轮航线尚未完成，起飞后按顺序通过剩余门环。':'已着陆，悬停任务尚未完成；再次起飞继续练习。';
        if(s.boundaryEvents&&dynamics.wasAtBoundary)hint='已触及教学训练边界，请操控返回场内。';
        if(s.returning)hint='辅助返航中：移出遮挡后爬升至至少 15 m，返回 H 区并下降至 2 m；推杆可随时接管。';
        if(dynamics.wasColliding)hint='接触了实体障碍物，请反向操控离开；训练门中央和圆环内部可以穿越。';
        const recent=s.events.at(-1);if(recent&&s.time-recent.seconds<5&&recent.action==='自动飞行已中止')hint=recent.detail;
        if(s.completed)hint=`${FLIGHT_MODE_NAMES[a.mode]}完成，获得 ${s.score} 分 · ${a.grade} 级。可查看评分、导出记录或挑战新一轮。`;
        el('flightHint').textContent=hint;
        if(a.feedback&&a.feedback.id!==feedbackId){feedbackId=a.feedback.id;const toast=el('flightFeedback');toast.textContent=(a.feedback.points>0?`+${a.feedback.points} `:a.feedback.points<0?`${a.feedback.points} `:'')+a.feedback.text;toast.dataset.kind=a.feedback.kind;toast.hidden=false;clearTimeout(feedbackTimer);feedbackTimer=setTimeout(()=>toast.hidden=true,3600);chime.play(a.feedback.kind);}
        if(s.completed&&!reported){reported=true;const newBest=recordFlightBest(s);renderAssessment(el,s);saveSession('完成');el('flightDetails').hidden=false;el('flightResult').hidden=false;renderFlightResult(el('flightResult'),s,newBest);el('flightDetails').scrollTop=0;}
    }
    function frame(now){
        animationId=0;if(!active)return;
        const dt=Math.min((now-lastTime)/1000,.05);lastTime=now;dynamics.step(dt,input());
        aircraft.position.set(dynamics.x,dynamics.height+.16,dynamics.z);environment.update(dynamics.time,dynamics,dynamics.snapshot().assessment);aircraft.rotation.set(dynamics.pitch,dynamics.yaw,dynamics.roll,'YXZ');
        if(dynamics.status!=='grounded'&&!dynamics.paused)rotors.forEach((r,i)=>r.rotation.y+=((i===0||i===3)?1:-1)*dt*65);
        const focus=new THREE.Vector3(dynamics.x,dynamics.height+.3,dynamics.z);
        if(view==='follow'||view==='showcase'){
            const follow=view==='follow', airborne=THREE.MathUtils.smoothstep(dynamics.height,0,2);
            const portrait=Math.max(1,(follow ? .86 : 1.06)/camera.aspect);
            const offset=follow ? new THREE.Vector3(0,1.31-.44*airborne,5.25+.92*airborne) : new THREE.Vector3(2.16,.79,-2.88);
            offset.multiplyScalar(portrait).applyAxisAngle(new THREE.Vector3(0,1,0),dynamics.yaw);
            camera.position.lerp(focus.clone().add(offset),1-Math.exp(-dt*4.6));
            // Ease the frame down to the aircraft on climb, keeping the first gate above it.
            focus.y+=(follow ? .78-.32*airborne : .36)*portrait;
            camera.lookAt(focus);
        }
        else if(view==='top'){camera.position.lerp(new THREE.Vector3(dynamics.x,Math.max(15,dynamics.height+12),dynamics.z+.01),1-Math.exp(-dt*4));camera.lookAt(focus);}
        else{orbit.target.copy(focus);orbit.update();}
        renderer.render(scene,camera);drawTime+=dt;if(drawTime>.08){drawTime=0;updateUI();}animationId=requestAnimationFrame(frame);
    }
    function bindStick(id,name){
        const base=el(id),knob=base.querySelector('i');let pointerId=null;
        const reset=()=>{pointerId=null;sticks[name].x=sticks[name].y=0;knob.style.transform='translate(-50%,-50%)';};bindings.push(reset);
        const move=e=>{if(pointerId!==e.pointerId||dynamics.paused)return;const r=localRect(base,e.clientX,e.clientY),radius=r.w*.34;let x=(r.x-r.w/2)/radius,y=(r.y-r.h/2)/radius;const length=Math.max(1,Math.hypot(x,y));x/=length;y/=length;sticks[name]={x:Math.abs(x)<.08?0:x,y:Math.abs(y)<.08?0:y};knob.style.transform='translate(calc(-50% + '+x*radius+'px),calc(-50% + '+y*radius+'px))';};
        base.addEventListener('pointerdown',e=>{if(dynamics.paused)return;e.preventDefault();pointerId=e.pointerId;base.setPointerCapture(pointerId);move(e);});base.addEventListener('pointermove',move);for(const type of ['pointerup','pointercancel','lostpointercapture'])base.addEventListener(type,e=>{if(pointerId===e.pointerId)reset();});
    }
    bindStick('leftStick','left');bindStick('rightStick','right');
    const maps=createMapPicker({entry,canEnter,notify,onEnter,onExit,train:enter});
    entry.onclick=maps.open;
    el('flightOpenDetails').onclick=()=>el('flightDetails').hidden=!el('flightDetails').hidden;el('flightCloseDetails').onclick=()=>el('flightDetails').hidden=true;
    for(const [id,key] of [['flightUp','KeyR'],['flightDown','KeyF']]){const b=el(id);b.addEventListener('pointerdown',e=>{if(b.disabled)return;e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(key);});for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,()=>keys.delete(key));}
    el('flightBack').onclick=exit;el('flightPause').onclick=()=>pause(!dynamics.paused);el('flightResume').onclick=()=>pause(false);
    el('flightTakeoff').onclick=()=>command('takeoff');el('flightHover').onclick=()=>command('hover');el('flightLand').onclick=()=>command('land');
    el('flightCruise').onchange=e=>{dynamics.setSpeed(e.target.value);e.target.blur();};
    el('flightHome').onclick=()=>command('returnHome');
    el('flightSound').onclick=()=>{const enabled=chime.toggle();el('flightSound').textContent=enabled?'音效开':'音效关';el('flightSound').setAttribute('aria-pressed',String(enabled));if(enabled)chime.play('success');};
    shell.querySelectorAll('[data-flight-mode]').forEach(b=>b.onclick=()=>{if(dynamics.status!=='grounded'||b.dataset.flightMode===mode)return;saveSession('切换模式');reset(b.dataset.flightMode);});
    el('flightWind').onchange=e=>{dynamics.wind=e.target.checked;dynamics.log('扰动设置',dynamics.wind?'开启':'关闭');};
    el('flightRestart').onclick=()=>{saveSession('重新开始');reset();};
    el('flightExport').onclick=()=>{
        saveSession(dynamics.completed?'完成':'进行中');const report={date:new Date().toISOString(),lesson:'无人机'+FLIGHT_MODE_NAMES[mode],criteria:{...FLIGHT_LESSON},route:mode==='challenge'?CHALLENGE_ROUTE:[],criteriaSource:'平台自定义教学目标，非 CAAC 官方考试标准',dynamics:'简化辅助飞行动力学',...dynamics.snapshot()};const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='无人机-飞行实训记录.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    };
    el('flightHistory').onclick=()=>{
        let records=[];try{const saved=JSON.parse(localStorage.getItem('tq-ce-flight-v1')||'[]');if(Array.isArray(saved))records=saved;}catch{}const box=el('flightResult');box.hidden=false;box.replaceChildren();const title=document.createElement('strong');title.textContent='本机飞行记录 · 最近 20 次';box.append(title);if(!records.length){const p=document.createElement('p');p.textContent='尚无飞行记录。飞行后导出或返回时自动保存。';box.append(p);}records.slice(0,20).forEach(record=>{const p=document.createElement('p');p.textContent=new Date(record.date).toLocaleString('zh-CN')+' · '+(FLIGHT_MODE_NAMES[record.metrics.assessment?.mode]||'旧版基础训练')+' · '+record.result+' · '+record.metrics.score+' 分 · '+record.metrics.airtime.toFixed(1)+' 秒'+(record.metrics.assessment?.assisted?' · 辅助':'');box.append(p);});
    };
    shell.querySelectorAll('[data-flight-view]').forEach(b=>b.onclick=()=>setView(b.dataset.flightView));
    const allowed=new Set(['KeyW','KeyS','KeyA','KeyD','KeyR','KeyF','KeyQ','KeyE','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyT','KeyL','Escape']);
    window.addEventListener('keydown',e=>{if(!active||e.ctrlKey||e.metaKey||e.altKey||!allowed.has(e.code)||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return;e.preventDefault();if(e.code==='Escape'){if(!e.repeat)pause(!dynamics.paused);return;}if(dynamics.paused)return;if(['Space','KeyT','KeyL'].includes(e.code)){if(!e.repeat)command(e.code==='Space'?'hover':e.code==='KeyT'?'takeoff':'land');}else keys.add(e.code);});
    window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{if(active)pause(true);});document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)pause(true);});window.addEventListener('pagehide',()=>{if(active)saveSession('窗口关闭');});
    function getModelState(){if(!modelInfo)return null;flightModel.updateWorldMatrix(true,false);const forward=new THREE.Vector3(0,0,1).transformDirection(flightModel.matrixWorld).toArray();return {...modelInfo,rotorCount:rotors.length,rotors:rotors.map(r=>({name:r.name,rotationY:r.rotation.y,childCount:r.children.length})),forward};}
    updateEntry();return {get active(){return active||maps.active;},updateEntry,getState:()=>maps.active?maps.snapshot():({...dynamics.snapshot(),active,view,sceneReady,model:getModelState(),world:environment?.stats,render:renderer?{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}:null})};
}
