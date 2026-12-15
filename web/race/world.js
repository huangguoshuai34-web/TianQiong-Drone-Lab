import * as T from 'three';
import {flightAircraft} from '../flight-aircraft.js';
import {RGBELoader} from '../vendor/RGBELoader.js';
import {daylight} from '../flight-horizon.js';
import {fieldKit,paint} from '../flight-field-kit.js';
import {point,buildTrack} from './track.js';
import {buildGrounds} from './grounds.js';
import {rampHeight} from './rules.js';

export async function createWorld(host) {
    const textures=new T.TextureLoader();
    const [grass,canopy,sky]=await Promise.all([
        textures.loadAsync('./assets/flight/grass-color.jpg'),
        textures.loadAsync('./assets/flight/tree-canopy.png'),
        new RGBELoader().loadAsync('./assets/flight/daylight-sky.hdr').catch(()=>null)
    ]);
    const renderer=new T.WebGLRenderer({antialias:true,alpha:false});
    renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=.96;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.08,1800);
    const sun=daylight(scene,sky),kit=fieldKit(scene,[],{});
    scene.fog=new T.Fog(0xc6daf7,35,320);
    buildGrounds(kit,grass,canopy);
    buildTrack(kit);
    kit.flush();
    host.append(renderer.domElement);
    const shadowMat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:paint(128,128,c=>{
        const shade=c.createRadialGradient(64,64,0,64,64,64);
        shade.addColorStop(0,'#0d0f2270');shade.addColorStop(1,'#0d0f2200');c.fillStyle=shade;c.fillRect(0,0,128,128);
    })});
    const foot=new T.PlaneGeometry(3.8,3.8).rotateX(-Math.PI/2);
    function aircraft() {
        const drone=flightAircraft(),body=new T.Group(),rotors=[];
        body.add(drone);drone.rotation.y=Math.PI;
        drone.traverse(o=>{
            if(/^Rotor[0-3]$/.test(o.name)) rotors.push(o);
            if(o.isMesh) o.castShadow=true;
        });
        const shadow=new T.Mesh(foot,shadowMat);
        scene.add(body,shadow);
        return {body,rotors,shadow};
    }
    const {body,rotors,shadow}=aircraft();
    const up=new T.Vector3(0,1,0),offset=new T.Vector3(),eye=new T.Vector3();
    let w,h,lastMode='',lastSide=0;
    function render(me,mode,dt) {
        const width=host.clientWidth,height=host.clientHeight;
        if (!width||!height) return;
        const overview=mode==='overview',side=mode==='menu'?Math.min(width*.18,165):0;
        if (width!==w||height!==h||side!==lastSide||mode!==lastMode) {
            w=width;h=height;lastSide=side;lastMode=mode;
            renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.35,1650/w));
            renderer.setSize(w,h,false);
            camera.fov=overview?43:54;
            camera.setViewOffset(w,h,side,0,w,h);
            camera.updateProjectionMatrix();
            scene.fog.near=overview?210:35;scene.fog.far=overview?590:320;
        }
        const pos=point(me.s,me.x);
        if (overview) {
            const r=Math.max(188,241/camera.aspect);
            camera.position.set(0,.85*r,10+.52*r);camera.lookAt(0,0,8);
            sun({x:0,z:0});
        } else {
            const d=5.95+me.speed*.04;
            const facing=point(me.s+Math.min(me.speed*.11,2.6)).yaw;
            offset.set(0,1.48+.022*me.speed,d).applyAxisAngle(up,facing);
            camera.position.set(pos.x,me.h,pos.z).add(offset);
            eye.set(pos.x,me.h+1.17,pos.z);
            camera.lookAt(eye);
            sun(pos);
        }
        camera.updateMatrixWorld();
        body.position.set(pos.x,me.h-.2,pos.z);
        body.rotation.set(-me.speed*.006,pos.yaw,-me.vx*.035,'YXZ');
        rotors.forEach((r,j)=>r.rotation.y+=(j===0||j===3?1:-1)*dt*63);
        shadow.position.set(pos.x,.078+rampHeight(me.s),pos.z);
        renderer.render(scene,camera);
    }
    return {render,stats:()=>({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
        rotors:rotors.length})};
}
