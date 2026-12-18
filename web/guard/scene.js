import * as T from 'three';
import {buildGrounds} from './grounds.js';
import {createTarget} from './targets.js';
import {createGear} from './gear.js';

const clamp=T.MathUtils.clamp, damp=T.MathUtils.damp;
const tau=2*Math.PI;
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));

export function createScene(canvas){
    const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
    const camera=new T.PerspectiveCamera(57,1,.05,400);
    const scene=new T.Scene();
    let ground,gear;
    try {ground=buildGrounds(scene,renderer);gear=createGear();}
    catch(error){ground?.dispose();renderer.dispose();renderer.forceContextLoss();throw error;}
    const toTarget=new T.Vector3(),view=new T.Vector3(),startExit=new T.Vector3(),endExit=new T.Vector3();
    let target,kind,clock=0,step=0,walk=0,yaw=0,pitch=.135,zoom=0,guide=0,exitTime=-1,w,h;
    let x=0,z=10,eye=1.68,seed=0;
    function reset(type,exam,first){
        target?.dispose();
        kind=type;
        target=createTarget(kind);
        target.root.scale.setScalar(kind==='bird'?1.25:1.42);
        scene.add(target.root);
        if(first){x=0;z=10;eye=1.68;}
        clock=zoom=walk=step=guide=0;
        exitTime=-1;
        seed=exam?(Math.random()-.5)*1.9:0;
        path();
        yaw=Math.atan2(-x,z+15);
        pitch=.14;
    }
    function path(){
        const bird=kind==='bird';
        const a=clock*(bird?.58:.36)+seed+(bird?-1:kind==='authorized'?.97:0);
        const radius=bird?9:kind==='authorized'?8:3.7;
        const y=(bird?8.3:kind==='authorized'?7.8:7.35)+.55*Math.cos(1.22*clock);
        target.root.position.set(radius*Math.sin(a),y,(bird?-15:kind==='authorized'?-12:-6.5)+1.55*Math.cos(a));
        const ry=bird?Math.atan2(radius*Math.cos(a),-1.55*Math.sin(a)):-.35+.38*Math.sin(a);
        target.root.rotation.set(.03*Math.sin(a*2),ry,(bird?.2:.075)*Math.cos(a),'YXZ');
    }
    function depart(){
        exitTime=0;guide=0;
        startExit.copy(target.root.position);
        endExit.set(kind==='bird'?-19:12,kind==='unknown'?14:10,-50);
    }
    function look(dx,dy){
        const rate=(1-.66*zoom)*1.75/Math.max(canvas.clientHeight,180);
        yaw=angle(yaw+dx*rate);
        pitch=clamp(pitch-dy*rate,-1.24,1.45);
        guide=0;
    }
    function focus(){guide=.84;}
    function draw(dt,s){
        if(canvas.clientWidth!==w||canvas.clientHeight!==h){
            w=canvas.clientWidth;h=canvas.clientHeight;
            if(!w||!h)return;
            renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.65,Math.sqrt(2300000/(w*h))));
            renderer.setSize(w,h,false);
            camera.aspect=w/h;
        }
        const leaving=exitTime>=0;
        const timeScale=s.studying?0:s.busy?.33:1;
        clock+=dt*timeScale;
        if(leaving){
            exitTime+=dt;
            const f=T.MathUtils.smoothstep(exitTime,0,3.4);
            target.root.position.lerpVectors(startExit,endExit,f);
            target.root.rotation.y=angle(Math.PI+Math.atan2(startExit.x-endExit.x,startExit.z-endExit.z));
            target.root.rotation.x=.08;
        }else if(!s.studying)path();
        target.update(s.t,dt,1);
        ground.update(s.t);
        const mag=Math.hypot(s.side,s.forward);
        const pace=(s.crouch?1.45:s.run?5.9:3.5)*dt/Math.max(1,mag);
        const sn=Math.sin(yaw),cs=Math.cos(yaw);
        if(mag>.01){
            const p=ground.move(x,z,(s.side*cs+s.forward*sn)*pace,(s.side*sn-s.forward*cs)*pace);
            x=p.x;z=p.z;
        }
        eye=damp(eye,s.crouch?1.08:1.68,10,dt);
        step+=pace*4.2*Math.min(mag,1);
        walk=damp(walk,mag>.01?1:0,9,dt);
        camera.position.set(x,eye+walk*.035*Math.sin(step),z);
        toTarget.copy(target.root.position).sub(camera.position);
        const bearing=Math.atan2(toTarget.x,-toTarget.z);
        const elevation=Math.atan2(toTarget.y,Math.hypot(toTarget.x,toTarget.z));
        if(guide>0||leaving||s.studying){
            const speed=leaving?5:11;
            yaw=angle(yaw+damp(0,angle(bearing-yaw),speed,dt));
            pitch=damp(pitch,elevation,speed,dt);
            guide=Math.max(0,guide-dt);
        }
        zoom=damp(zoom,leaving?0:s.studying?1:s.zoom?.86:0,9,dt);
        camera.rotation.set(pitch,-yaw,0,'YXZ');
        const minFov=T.MathUtils.radToDeg(2*Math.atan(3.5/(toTarget.length()*camera.aspect)));
        camera.fov=57-(57-clamp(minFov,18,57))*zoom;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        view.copy(target.root.position).project(camera);
        const visible=view.z>0&&view.z<1&&Math.abs(view.x)<.97&&Math.abs(view.y)<.92;
        const offset=Math.hypot(view.x*w,view.y*h)/2;
        const projected=h/(2*Math.tan(camera.fov*Math.PI/360)*toTarget.length());
        const r=clamp(projected*target.root.scale.x*.97,24,w*.25);
        const aligned=visible&&offset<Math.max(r*.86,Math.min(w,h)*.074,34);
        renderer.render(scene,camera);
        gear.render(renderer,{aspect:camera.aspect,tool:s.tool,t:s.t,dt,moving:mag>.01,zoom,progress:s.progress,verified:s.verified,active:s.busy});
        return {x,z,yaw,pitch,eye,visible,aligned,r,tx:(view.x+1)*w/2,ty:(1-view.y)*h/2,
            dx:angle(bearing-yaw),dy:elevation-pitch,range:toTarget.length(),point:target.root.position.toArray(),departed:exitTime>=3.1};
    }
    function dispose(){
        target?.dispose();gear.dispose();ground.dispose();renderer.dispose();renderer.forceContextLoss();
    }
    return {draw,reset,depart,look,focus,dispose};
}
