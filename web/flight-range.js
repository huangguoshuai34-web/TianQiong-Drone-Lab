import * as THREE from 'three';
import {paint} from './flight-field-kit.js';
import {TRAINING_GATES,TRAINING_RINGS,CHALLENGE_ROUTE} from './flight-course.js';

const cobalt=0x2156b4, ivory=0xf2f2e9, steel=0x53657a;
function arrows(c,x,y,side,count,size) {
    c.save();c.translate(x,y);c.scale(side*size,size);c.fillStyle='#f7fbff';
    for(let i=0;i<count;i++) {
        c.beginPath();c.moveTo(0,-1);c.lineTo(.7,-1);c.lineTo(1.55,0);c.lineTo(.7,1);
        c.lineTo(0,1);c.lineTo(.85,0);c.fill();c.translate(1.93,0);
    }
    c.restore();
}

function printed(map) {
    return new THREE.MeshLambertMaterial({map,side:THREE.DoubleSide,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.34});
}

function pylons(kit,shade) {
    const {box,rod,place,panel,obstacle,instance,colliders}=kit;
    const sleeve=printed(paint(128,768,(c,w,h)=>{
        c.fillStyle='#e2ebf5';c.fillRect(0,0,w,h);
        c.fillStyle='#174aba';c.fillRect(0,190,w,344);c.fillRect(0,714,w,54);
        c.translate(64,477);c.rotate(-Math.PI/2);arrows(c,0,0,1,3,40);
    }));
    for(const g of TRAINING_GATES) {
        const {x,z}=g;
        const gate=place('gate',x,z);
        gate.traverse(o=>{if(o.isMesh&&o.material.name==='Training blue'){
            o.material=o.material.clone();o.material.color.set(cobalt);
        }});
        const label=printed(paint(1024,128,(c,w,h)=>{
            c.fillStyle='#1647ab';c.fillRect(0,0,w,h);
            c.fillStyle='#366cda';c.fillRect(0,0,w,6);c.fillRect(0,h-6,w,6);
            for(const s of [-1,1]) arrows(c,w/2+225*s,h/2,s,3,30);
            c.fillStyle='white';c.textAlign='center';c.textBaseline='middle';
            c.font='700 54px "Microsoft YaHei",sans-serif';c.fillText(g.label,w/2,h/2+3);
        }));
        for(const s of [-1,1]) {
            panel(x,5.107,z+s*.178,6.4,.84,label,s===1?0:Math.PI);
            const px=x+s*3.8;
            box(px,2.26,z,.51,4.1,.41,ivory);
            for(const k of [-1,1]) {
                panel(px,2.26,z+k*.211,.52,4.1,sleeve,k===1?0:Math.PI);
                rod([px,4.3,z+k*.126],[x+s*3.04,5.36,z+k*.126],.035,ivory);
            }
            for(let i=0;i<6;i++) rod([px+s*.18*(i%2?1:-1),4.3+i*.18,z],[px-s*.18*(i%2?1:-1),4.48+i*.18,z],.022,steel);
            obstacle(px,2.7,z,.4,5.4,.4);
            shade(px,z,2.6,2.6);
        }
        obstacle(x,5.1,z,8,.85,.4);
    }
    const stripe=new THREE.TorusGeometry(2.8,.145,10,14,Math.PI/8);
    for(const {x,z,y,radius,tube} of TRAINING_RINGS) {
        place('ring',x,z);
        for(let j=0;j<16;j++) {
            const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),j*Math.PI/8);
            instance(stripe,kit.matte,j%4===0?ivory:0xe9791b,x,y,z,1,1,1,q);
        }
        colliders.push({type:'ring',x,z,y,radius,tube});
        for(const s of [-1,1]) {
            obstacle(x+s*2.6,1.4,z,.14,2.8,.14);
            obstacle(x+s*2.6,.09,z,1,.18,1.3);
            shade(x+s*2.6,z,2.6,2.6);
        }
    }
}

function courseMarkings(kit,shade) {
    const {box,instance,matte}=kit;
    const breaks=[0,.1,.22,.31,.43,.49,.54];
    const radius=y=>.158-y*.224;
    const bands=breaks.slice(1).map((end,i)=>new THREE.CylinderGeometry(radius(end),radius(breaks[i]),end-breaks[i],16));
    function cone(x,z,scale=1) {
        box(x,.02,z,.39*scale,.065,.39*scale,0x363d4c);
        bands.forEach((geo,i)=>instance(geo,matte,i===1||i===3?ivory:0xf14316,x,.052+(breaks[i]+breaks[i+1])*.5*scale,z,scale,scale,scale));
        shade(x,z,1.1,1.1);
    }
    for(const s of [-1,1]) {
        for(const z of [-7.5,-13,-19,-25,-32,-40,-51,-64,-72]) cone(s*5.05,z);
        for(const g of CHALLENGE_ROUTE.slice(1)) {
            for(const dz of [-5,0,5])cone(g.x+s*(g.type==='gate'?4.8:3.75),g.z+dz,.78);
        }
        for (const z of [4.5,8.5]) cone(s*5.2,z,.86);
        for (const x of [-27,-22,-17,-12,-7,7,12,17,22,27]) cone(x,10.8,.78);
        for (let i=0;i<19;i++) box(s*4.16,.002,-6-i*2,.055,.01,1.3,0xe7e3ba,0,matte,false);
        for (const g of TRAINING_GATES) {
            box(g.x,.008,g.z+s*1.5,7.4,.015,.078,ivory,0,matte,false);
            box(g.x+s*3.49,.008,g.z,.075,.015,3,ivory,0,matte,false);
        }
        box(0,.004,s*180,360,.02,.23,0xffb525,0,matte,false);
        box(s*180,.004,0,.23,.02,360,0xffb525,0,matte,false);
        for(let p=-180;p<180;p+=12) {
            for(const [x,z] of [[p*s,180*s],[180*s,-p*s]]) {
                box(x,.41,z,.115,.82,.115,0xf5a328);
                box(x,.66,z,.124,.13,.124,ivory);
            }
        }
    }
    for (let z=-7;z>-47;z-=3.5)box(0,.009,z,.11,.01,1.05,0xefeac6,0,matte,false);
}

function sails(kit,shade) {
    const {scene,box,rod,obstacle}=kit, flags=[];
    const cloth=printed(paint(256,1024,(c,w,h)=>{
        const b=c.createLinearGradient(0,0,214,33);
        b.addColorStop(0,'#0a2a73');b.addColorStop(.32,'#1544a3');b.addColorStop(1,'#2d61bd');
        c.fillStyle=b;c.fillRect(0,0,w,h);
        for(const y of [570,678]) {
            c.lineWidth=55;c.strokeStyle=y===570?'#f2f6ff':'#87b9ff';
            c.beginPath();c.moveTo(-5,y);c.lineTo(265,y+178);c.stroke();
        }
        c.strokeStyle=c.fillStyle='white';c.lineWidth=9;
        for(const x of [60,196])for(const y of [278,370]){
            c.beginPath();c.moveTo(128,332);c.lineTo(x,y+12);c.lineTo(x,y);c.stroke();
            c.beginPath();c.ellipse(x,y,32,8,0,0,7);c.fill();
        }
        c.fillRect(103,309,50,45);c.font='bold 28px Arial';c.textAlign='center';c.fillText('AEROLAB',128,448);
    }));
    for(const [x,z,h,s] of [[-6,-8.4,3.65,1],[7.52,-8.3,3.65,-1],[-11,8,3.65,1],[11,8,3.65,-1],[-27,-26,3.6,1],[28,-33,3.6,-1]]) {
        box(x,.043,z,.58,.092,.58,steel);shade(x,z,1.3,1.3);
        obstacle(x,.5*h,z,.08,h,.08);
        rod([x,0,z],[x,h-.52,z],.026,0x222e41);
        const curve=t=>[x+s*.92*(1-Math.cos(t*Math.PI/2)),h-.52+.52*Math.sin(t*Math.PI/2),z];
        for(let i=0;i<10;i++)rod(curve(i/10),curve((i+1)/10),.025,0x222e41);
        const geo=new THREE.PlaneGeometry(1,1,16,22),p=geo.attributes.position;
        for(let i=0;i<p.count;i++) {
            const u=p.getX(i)+.5,v=p.getY(i)+.5;
            const low=.45+.29*u,high=h-.52+.52*Math.sqrt(1-(1-u)**2);
            p.setXYZ(i,s*u*.92,low+(high-low)*v,0);
            if(s<0)geo.attributes.uv.setX(i,1-u);
        }
        const flag=new THREE.Mesh(geo,cloth);
        flag.position.set(x,0,z);flag.castShadow=true;scene.add(flag);
        flags.push(p);
    }
    return t=>{
        for (const p of flags) {
            for(let i=0;i<p.count;i++) {
                const x=p.getX(i),y=p.getY(i);
                p.setZ(i,x*(1-y/4.18)*(.18*Math.sin(t*2.7+x*5+y)+.06*Math.sin(t*4+x*9-y*2)));
            }
            p.needsUpdate=true;
        }
    };
}

export function buildRange(kit,shade) {
    pylons(kit,shade);
    courseMarkings(kit,shade);
    const wave=sails(kit,shade);
    const guide=new THREE.Group();kit.scene.add(guide);
    const aqua=new THREE.MeshBasicMaterial({color:0x56e9ff,transparent:true,opacity:.92,depthWrite:false});
    const halo=new THREE.Mesh(new THREE.TorusGeometry(1.05,.055,8,48),aqua);
    halo.rotation.x=Math.PI/2;guide.add(halo);
    const arrow=new THREE.Mesh(new THREE.ConeGeometry(.3,.65,4),aqua);
    arrow.rotation.z=Math.PI;arrow.position.y=.75;guide.add(arrow);
    const disc=new THREE.CylinderGeometry(.35,.35,.025,20);
    const markers=CHALLENGE_ROUTE.map(g=>{
        const m=new THREE.Mesh(disc,new THREE.MeshBasicMaterial({transparent:true}));
        m.position.set(g.x,.046,g.z);kit.scene.add(m);return m;
    });
    return (time,position,assessment)=>{
        wave(time);
        const challenge=assessment?.mode==='challenge',index=assessment?.checkpointIndex||0;
        markers.forEach((m,i)=>{
            m.visible=challenge;
            m.material.color.set(i<index?0x69df9c:i===index?0x61e7fb:0x91b7c5);
            m.material.opacity=i<=index ? .9 : .3;
        });
        guide.visible=challenge && position.hoverDone && !position.completed;
        const target=assessment?.nextCheckpoint;
        if(guide.visible)guide.position.set(target?.x||0,(target?.type==='ring'?7.2:target?6.5:1.2)+Math.sin(time*2)*.16,target?.z||0);
    };
}
