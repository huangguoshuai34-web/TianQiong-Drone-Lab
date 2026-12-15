// Classroom practice rubrics; these are not licensing or aircraft certification criteria.
export const DRONE_CLEARANCE=Object.freeze({radius:.68,centreHeight:.42,gatePostHalfWidth:.2});
export const ASSESSMENT_MODES=Object.freeze({
    basic:Object.freeze({title:'基础飞行',takeoff:15,hover:30,landing:35,safety:20}),
    challenge:Object.freeze({title:'航线挑战',takeoff:10,hover:15,landing:15,route:45,safety:15})
});
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

// Test the aperture at the crossing itself. A half-open segment credits arrival on
// the plane once and never credits departure from an aircraft spawned on the plane.
export function checkpointIntersection(from,to,checkpoint){
    const dz=to.z-from.z;if(Math.abs(dz)<1e-9)return null;
    const t=(checkpoint.z-from.z)/dz;if(t<=1e-9||t>1+1e-9)return null;
    const x=from.x+(to.x-from.x)*t,height=from.height+(to.height-from.height)*t;
    const centre=height+DRONE_CLEARANCE.centreHeight,r=DRONE_CLEARANCE.radius;
    const open=checkpoint.type==='ring'
        ?Math.hypot(x-checkpoint.x,centre-checkpoint.y)<=checkpoint.radius-checkpoint.tube-r
        :Math.abs(x-checkpoint.x)<=checkpoint.w/2-DRONE_CLEARANCE.gatePostHalfWidth-r&&centre>=r&&centre<=checkpoint.h-r;
    return open?{t,x,height,z:checkpoint.z}:null;
}

export function landingQuality(landing,padRadius=1.2){
    if(!landing||landing.offset>padRadius)return 0;
    const precision=1-clamp((landing.offset-.15)/(padRadius-.15),0,1)*.7;
    const vertical=1-clamp((landing.descentSpeed-.3)/1.2,0,1)*.85;
    const lateral=1-clamp(((landing.horizontalSpeed||0)-.3)/1.7,0,1)*.85;
    return clamp(precision*.7+Math.min(vertical,lateral)*.3,0,1);
}

// Safety credit is released only alongside demonstrated tasks. Landing uses its
// completion weight here; its accuracy is assessed once in the landing item.
export function progressSafety(f){
    const rules=ASSESSMENT_MODES[f.mode];
    const completedWeight=(f.takeoffDone?rules.takeoff:0)+(f.hoverDone?rules.hover:0)
        +(f.landingDone?rules.landing:0)+(f.mode==='challenge'?f.checkpointIndex*5:0);
    const progress=clamp(completedWeight/(100-rules.safety),0,1),available=Math.round(rules.safety*progress);
    return {progress,available,earned:Math.max(0,available-f.collisionEvents*8-f.boundaryEvents*5)};
}

export function flightAssessment(f,route){
    const rules=ASSESSMENT_MODES[f.mode],challenge=f.mode==='challenge';
    const quality=landingQuality(f.lastLanding);
    const safety=progressSafety(f);
    const breakdown=[
        {id:'takeoff',label:'平稳起飞',earned:f.takeoffDone?rules.takeoff:0,max:rules.takeoff},
        {id:'hover',label:'连续稳定悬停',earned:f.hoverDone?rules.hover:0,max:rules.hover},
        {id:'landing',label:'精准柔和着陆',earned:f.landingDone?Math.round(rules.landing*quality):0,max:rules.landing}
    ];
    if(challenge)breakdown.push({id:'route',label:'按序穿越航线',earned:f.checkpointIndex*5,max:rules.route});
    breakdown.push({id:'safety',label:'安全飞行',earned:safety.earned,max:rules.safety});
    const score=clamp(breakdown.reduce((sum,item)=>sum+item.earned,0),0,100);
    const badges=[];
    if(f.hoverDone)badges.push({id:'steady',label:'悬停高手'});
    if(f.landingDone&&quality>=.98)badges.push({id:'precision',label:'精准着陆'});
    if(f.bestCombo>=3)badges.push({id:'combo3',label:'三连穿越'});
    if(f.bestCombo>=6)badges.push({id:'combo6',label:'六连进阶'});
    if(challenge&&f.checkpointIndex===route.length)badges.push({id:'route',label:'航线达人'});
    if(f.bestCombo===route.length)badges.push({id:'combo9',label:'九连全通'});
    if(f.completed&&f.collisionEvents===0&&f.boundaryEvents===0)badges.push({id:'safe',label:'零失误完成'});
    if(f.completed&&!f.assisted)badges.push({id:'independent',label:'独立操控'});
    return {
        mode:f.mode,title:rules.title,score,progress:safety.progress,safetyAvailable:safety.available,grade:f.completed?(score>=95?'S':score>=85?'A':score>=70?'B':'C'):'练习中',
        stars:f.completed?(score>=95?3:score>=80?2:1):0,breakdown,
        checkpointIndex:f.checkpointIndex,checkpointCount:challenge?route.length:0,
        nextCheckpoint:challenge?(route[f.checkpointIndex]||null):null,
        combo:f.combo,bestCombo:f.bestCombo,badges,assisted:f.assisted,
        feedback:f.feedback?{...f.feedback}:null
    };
}
