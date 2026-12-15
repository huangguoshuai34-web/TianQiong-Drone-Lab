// Assisted flight trainer. Distances use teaching metres, not calibrated aircraft data.
import {TRAINING_GATES,TRAINING_RINGS,CHALLENGE_ROUTE} from './flight-course.js';
import {checkpointIntersection,flightAssessment,landingQuality,progressSafety} from './flight-assessment.js';
export const FLIGHT_LESSON=Object.freeze({targetHeight:2,hoverSeconds:8,hoverRadius:1,heightTolerance:.4,maxHeight:80,boundary:180,padRadius:1.2});
const approach=(value,target,rate,dt)=>target+(value-target)*Math.exp(-rate*dt);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export class FlightDynamics {
    constructor(){this.colliders=[];this.gates=TRAINING_GATES;this.rings=TRAINING_RINGS;this.reset();}
    reset(mode='basic'){
        this.mode=mode==='challenge'?'challenge':'basic';
        this.x=0;this.z=0;this.height=0;this.yaw=0;this.vx=0;this.vz=0;this.vy=0;
        this.roll=0;this.pitch=0;this.time=0;this.airtime=0;this.distance=0;this.maxAltitude=0;
        this.status='grounded';this.paused=false;this.wind=false;this.hoverHold=0;this.hoverBest=0;
        this.takeoffDone=false;this.hoverDone=false;this.landingDone=false;this.completed=false;
        this.boundaryEvents=0;this.wasAtBoundary=false;this.landingAttempts=0;this.lastLanding=null;this.events=[];
        this.cruiseSpeed=3;this.returning=false;this.returnWaypoint=null;this.returnAltitude=15;this.collisionEvents=0;this.wasColliding=false;this.gatePasses=[];this.ringPasses=[];this.stable=false;
        this.checkpointIndex=0;this.combo=0;this.bestCombo=0;this.assisted=false;this.feedback=null;
        this.feedbackSequence=this.feedbackSequence||0;this.lastOrderFeedbackAt=-Infinity;
        this.collisionFreeSeconds=0;this.boundaryFreeSeconds=0;
        this.log('准备就绪');
    }
    currentScore(){return flightAssessment(this,CHALLENGE_ROUTE).score;}
    assessmentFeedback(text,kind='info',points=0){this.feedback={id:++this.feedbackSequence,time:Number(this.time.toFixed(2)),text,kind,points};}
    safetyPenalty(reason){
        const penalty=reason==='collision'?8:5;
        const penaltiesBefore=this.collisionEvents*8+this.boundaryEvents*5-penalty;
        const lost=Math.min(penalty,Math.max(0,progressSafety(this).available-penaltiesBefore));
        this.combo=0;
        this.assessmentFeedback(reason==='collision'?'接触障碍，连击中断；反向操控退出':'触及训练边界，连击中断；请返回场内','warning',-lost);
    }
    recordCrossings(from,to){
        const challenge=this.mode==='challenge',checkpoints=challenge?CHALLENGE_ROUTE:[...this.gates,...this.rings];
        const crossings=checkpoints.map((checkpoint,index)=>({checkpoint,index,crossing:checkpointIntersection(from,to,checkpoint)}))
            .filter(item=>item.crossing).sort((a,b)=>a.crossing.t-b.crossing.t);
        for(const {checkpoint,index} of crossings){
            if(challenge){
                if(index<this.checkpointIndex)continue;
                if(index!==this.checkpointIndex){
                    if(this.time-this.lastOrderFeedbackAt>=4){
                        this.lastOrderFeedbackAt=this.time;
                        this.assessmentFeedback('当前请先通过 '+CHALLENGE_ROUTE[this.checkpointIndex].label,'warning');
                    }
                    continue;
                }
                const previousScore=this.currentScore();this.checkpointIndex++;this.combo++;this.bestCombo=Math.max(this.bestCombo,this.combo);
                this.log('航点完成',checkpoint.label+' · '+this.checkpointIndex+'/'+CHALLENGE_ROUTE.length);
                this.assessmentFeedback(checkpoint.label+' 完成'+(this.combo>1?' · '+this.combo+' 连击':''),'success',this.currentScore()-previousScore);
            }
            const ring=checkpoint.type==='ring',list=ring?this.rings:this.gates,passed=ring?this.ringPasses:this.gatePasses;
            const itemIndex=list.findIndex(item=>item===checkpoint||(checkpoint.id&&item.id===checkpoint.id)||(item.x===checkpoint.x&&item.z===checkpoint.z));
            if(itemIndex>=0&&!passed.includes(itemIndex)){
                passed.push(itemIndex);
                if(!challenge){this.log(ring?'穿越训练环':'穿越训练门',String(itemIndex+1));this.assessmentFeedback(ring?'精准穿环！试试航线挑战':'训练门穿越成功！试试航线挑战','success');}
            }
        }
    }
    setSpeed(value){if([3,8,15,25].includes(Number(value)))this.cruiseSpeed=Number(value);}
    segmentClear(a,b){
        const steps=Math.max(1,Math.ceil(Math.hypot(...a.map((v,i)=>v-b[i]))/.3));
        for(let i=1;i<=steps;i++){const p=a.map((v,j)=>v+(b[j]-v)*i/steps);if(Math.abs(p[0])>FLIGHT_LESSON.boundary||Math.abs(p[2])>FLIGHT_LESSON.boundary||this.collides(...p))return false;}
        return true;
    }
    returnHome(){
        if(this.status!=='flying'||this.paused)return false;
        this.returnWaypoint=null;this.returnAltitude=Math.max(15,this.height);
        const origin=[this.x,this.height,this.z];
        if(!this.segmentClear(origin,[this.x,this.returnAltitude,this.z])){
            let best=null,bestCost=Infinity;const towardHome=Math.atan2(-this.z,-this.x);
            for(const radius of [2,4,6,8,10])for(let i=0;i<16;i++){
                const angle=towardHome+i*Math.PI/8,x=this.x+Math.cos(angle)*radius,z=this.z+Math.sin(angle)*radius;
                if(!this.segmentClear(origin,[x,this.height,z])||!this.segmentClear([x,this.height,z],[x,this.returnAltitude,z]))continue;
                const cost=radius+Math.hypot(x,z)*.02;if(cost<bestCost){best={x,z,height:this.height};bestCost=cost;}
            }
            if(!best){this.log('返航暂不可用','请先手动移出障碍物遮挡区，再点击返航');return false;}
            this.returnWaypoint=best;
        }
        this.returning=true;this.assisted=true;this.log('辅助返航','必要时先移出横梁下方，爬升至至少 15 m 后返回 H 区；手动操控可取消');
        this.assessmentFeedback('辅助返航已启动，本段飞行不计穿越成绩','info');return true;
    }
    collides(x,h,z,margin=0){
        const p=[x,h+.42,z],r=.68+margin;
        return this.colliders.some(c=>c.type==='ring'?Math.hypot(Math.hypot(x-c.x,p[1]-c.y)-c.radius,z-c.z)<r+c.tube:c.type==='box'&&c.min.reduce((sum,v,i)=>sum+Math.max(v-p[i],0,p[i]-c.max[i])**2,0)<r*r);
    }
    log(action,detail=''){this.events.push({seconds:Number(this.time.toFixed(2)),action,detail});this.events=this.events.slice(-200);}
    takeoff(){
        if(this.status!=='grounded'||this.paused||this.completed)return false;
        this.landingDone=false;this.status='takingoff';this.log('起飞','辅助爬升至 2 m');return true;
    }
    hover(){
        if(this.status!=='flying'||this.paused)return false;
        this.returning=false;this.status='flying';this.log('悬停','释放水平指令，辅助制动并保持高度');return true;
    }
    land(){
        if(!['takingoff','flying'].includes(this.status)||this.paused)return false;
        this.returning=false;this.status='landing';this.log('降落','当前位置垂直下降，请提前对准起降区');return true;
    }
    setPaused(value){if(this.paused===value)return;this.paused=value;this.log(value?'暂停':'继续');}
    step(dt,input={}){
        if(this.paused||!Number.isFinite(dt)||dt<=0)return;
        // Bound integration steps so frame stalls cannot teleport the aircraft.
        let remaining=Math.min(dt,.25);
        while(remaining>1e-7){const step=Math.min(remaining,1/60);this.integrate(step,input);remaining-=step;}
    }
    integrate(dt,input){
        this.time+=dt;
        if(this.status==='grounded')return;
        const wasReturning=this.returning,wasManualFlight=this.status==='flying'&&!wasReturning;
        this.airtime+=dt;
        const dx=clamp(Number(input.right)||0,-1,1),forward=clamp(Number(input.forward)||0,-1,1);
        const up=clamp(Number(input.up)||0,-1,1),yaw=clamp(Number(input.yaw)||0,-1,1);
        if(this.status==='flying')this.yaw+=yaw*1.2*dt;
        const norm=Math.max(1,Math.hypot(dx,forward));
        let tx=(Math.cos(this.yaw)*dx-Math.sin(this.yaw)*forward)/norm*this.cruiseSpeed;
        let tz=(-Math.sin(this.yaw)*dx-Math.cos(this.yaw)*forward)/norm*this.cruiseSpeed;
        let ty=up*(this.cruiseSpeed===3?1.5:this.cruiseSpeed===8?3:5);
        if(this.returning){
            if(Math.abs(dx)+Math.abs(forward)+Math.abs(up)+Math.abs(yaw)>.08){this.returning=false;this.log('手动接管');}
            else if(this.returnWaypoint){const w=this.returnWaypoint,d=Math.hypot(w.x-this.x,w.z-this.z);tx=(w.x-this.x)*Math.min(1.7,3/Math.max(.01,d));tz=(w.z-this.z)*Math.min(1.7,3/Math.max(.01,d));ty=clamp((w.height-this.height)*1.5,-2,2);if(d<.12)this.returnWaypoint=null;}
            else{const d=Math.hypot(this.x,this.z);tx=tz=0;if(d>1&&this.height<this.returnAltitude-.2)ty=clamp((this.returnAltitude-this.height)*1.5,0,4);else if(d>1){tx=-this.x/d*Math.min(12,d*1.3);tz=-this.z/d*Math.min(12,d*1.3);ty=clamp((this.returnAltitude-this.height)*1.5,-3,3);}else{tx=-this.x*1.8;tz=-this.z*1.8;ty=clamp((2-this.height)*1.5,-3,3);if(d<.1&&Math.abs(this.height-2)<.08){this.returning=false;this.log('已返回起降区','保持 2 m 悬停，请点击降落');}}}
        }
        if(this.status==='takingoff'){tx=tz=0;ty=clamp((FLIGHT_LESSON.targetHeight-this.height)*1.8,.1,1);}
        if(this.status==='landing'){tx=tz=0;ty=-Math.min(.6,.2+this.height*.25);}
        if(this.wind&&this.status==='flying'&&!this.returning){tx+=Math.sin(this.time*.7)*.22;tz+=Math.cos(this.time*.53)*.18;}
        this.vx=approach(this.vx,tx,3.5,dt);this.vz=approach(this.vz,tz,3.5,dt);this.vy=approach(this.vy,ty,4.5,dt);
        const oldX=this.x,oldZ=this.z,oldH=this.height;
        this.x+=this.vx*dt;this.z+=this.vz*dt;this.height+=this.vy*dt;
        const hit=this.collides(this.x,this.height,this.z);
        if(hit){
            this.x=oldX;this.z=oldZ;this.height=oldH;this.vx=this.vz=this.vy=0;
            if(!this.wasColliding){this.collisionEvents++;this.safetyPenalty('collision');this.log('接触障碍物','已制动，可反向操控退出');}
            if(this.returning||this.status==='landing'||this.status==='takingoff'){
                this.returning=false;this.returnWaypoint=null;this.status='flying';
                this.log('自动飞行已中止','前方有实体障碍物，已悬停。请手动移开后再返航或降落。');
            }
        }
        if(hit){this.wasColliding=true;this.collisionFreeSeconds=0;}
        else if(this.wasColliding){
            // Braking at the surface can alternate hit/no-hit on adjacent steps.
            // Re-arm only after physically clearing the contact for a short time.
            this.collisionFreeSeconds=this.collides(this.x,this.height,this.z,.12)?0:this.collisionFreeSeconds+dt;
            if(this.collisionFreeSeconds>=.15)this.wasColliding=false;
        }
        let atBoundary=false;
        for(const [position,velocity] of [['x','vx'],['z','vz']]){
            if(Math.abs(this[position])>FLIGHT_LESSON.boundary){this[position]=clamp(this[position],-FLIGHT_LESSON.boundary,FLIGHT_LESSON.boundary);this[velocity]=0;atBoundary=true;}
        }
        if(this.height>FLIGHT_LESSON.maxHeight){this.height=FLIGHT_LESSON.maxHeight;this.vy=Math.min(0,this.vy);atBoundary=true;}
        if(atBoundary&&!this.wasAtBoundary){this.boundaryEvents++;this.safetyPenalty('boundary');this.log('触及训练边界','已限制继续越界');}
        if(atBoundary){this.wasAtBoundary=true;this.boundaryFreeSeconds=0;}
        else if(this.wasAtBoundary){
            const clear=Math.abs(this.x)<FLIGHT_LESSON.boundary-.2&&Math.abs(this.z)<FLIGHT_LESSON.boundary-.2&&this.height<FLIGHT_LESSON.maxHeight-.2;
            this.boundaryFreeSeconds=clear?this.boundaryFreeSeconds+dt:0;
            if(this.boundaryFreeSeconds>=.15)this.wasAtBoundary=false;
        }
        if(wasManualFlight&&!this.returning&&this.status==='flying'&&!hit&&!atBoundary&&(this.mode!=='challenge'||this.takeoffDone&&this.hoverDone))this.recordCrossings({x:oldX,height:oldH,z:oldZ},{x:this.x,height:this.height,z:this.z});
        this.distance+=Math.hypot(this.x-oldX,this.z-oldZ);
        this.maxAltitude=Math.max(this.maxAltitude,this.height);
        if(this.status==='takingoff'&&this.height>=1.94){
            const previousScore=this.currentScore(),firstTakeoff=!this.takeoffDone;this.status='flying';this.vy=0;this.takeoffDone=true;this.log('起飞任务完成');
            if(firstTakeoff)this.assessmentFeedback('平稳起飞达标，已获得本阶段安全分','success',this.currentScore()-previousScore);
        }
        const stable=this.status==='flying'&&Math.hypot(this.x,this.z)<=FLIGHT_LESSON.hoverRadius&&Math.abs(this.height-FLIGHT_LESSON.targetHeight)<=FLIGHT_LESSON.heightTolerance&&Math.hypot(this.vx,this.vz)<.35&&Math.abs(this.vy)<.2;
        this.stable=stable;
        if(!this.hoverDone){
            this.hoverHold=stable?this.hoverHold+dt:0;this.hoverBest=Math.max(this.hoverBest,this.hoverHold);
            if(this.hoverHold>=FLIGHT_LESSON.hoverSeconds){const previousScore=this.currentScore();this.hoverDone=true;this.hoverHold=FLIGHT_LESSON.hoverSeconds;this.log('悬停任务完成','教学目标区内连续稳定 8 秒');this.assessmentFeedback('连续稳定悬停 8 秒，任务完成','success',this.currentScore()-previousScore);}
        }
        if(this.height<=0){
            const previousScore=this.currentScore();
            const touchdownSpeed=Math.abs(this.vy),horizontalSpeed=Math.hypot(this.vx,this.vz);this.height=0;this.vx=this.vz=this.vy=0;this.status='grounded';this.roll=this.pitch=0;this.stable=false;
            this.landingAttempts++;
            this.lastLanding={offset:Math.hypot(this.x,this.z),descentSpeed:touchdownSpeed,speed:touchdownSpeed,horizontalSpeed};
            this.lastLanding.quality=landingQuality(this.lastLanding);
            const inPad=this.lastLanding.offset<=FLIGHT_LESSON.padRadius;
            this.landingDone=inPad&&this.takeoffDone&&this.hoverDone;
            this.completed=this.landingDone&&(this.mode!=='challenge'||this.checkpointIndex===CHALLENGE_ROUTE.length);
            const quality=landingQuality(this.lastLanding),landingPoints=this.currentScore()-previousScore;
            const detail=!inPad?'偏离起降区，可再次起飞并返回':!this.hoverDone?'悬停任务尚未完成，可再次起飞':!this.completed?'航线尚未完成，可再次起飞继续挑战':quality>=.98?'精准柔和着陆':quality>=.8?'着陆良好，继续提高对准精度':'着陆成功，下次更靠近 H 区中心并降低接地速度';
            this.log(this.completed?'训练完成':'已着陆',detail);
            this.assessmentFeedback(detail+' · 偏差 '+this.lastLanding.offset.toFixed(2)+' m / 接地 '+touchdownSpeed.toFixed(2)+' m/s',this.completed?'success':'warning',landingPoints);
        }
        this.roll=approach(this.roll,-dx*.16,6,dt);this.pitch=approach(this.pitch,forward*.16,6,dt);
    }
    snapshot(){
        const assessment=flightAssessment(this,CHALLENGE_ROUTE);
        return {status:this.status,paused:this.paused,x:this.x,z:this.z,height:this.height,yaw:this.yaw,
            horizontalSpeed:Math.hypot(this.vx,this.vz),verticalSpeed:this.vy,time:this.time,airtime:this.airtime,
            distance:this.distance,maxAltitude:this.maxAltitude,hoverHold:this.hoverHold,hoverBest:this.hoverBest,
            takeoffDone:this.takeoffDone,hoverDone:this.hoverDone,landingDone:this.landingDone,completed:this.completed,
            boundaryEvents:this.boundaryEvents,landingAttempts:this.landingAttempts,lastLanding:this.lastLanding,
            cruiseSpeed:this.cruiseSpeed,returning:this.returning,collisionEvents:this.collisionEvents,gatePasses:[...this.gatePasses],ringPasses:[...this.ringPasses],
            score:assessment.score,assessment,
            events:this.events.map(event=>({...event}))};
    }
}
