import * as T from 'three';
import {paint,seeded,contactShadows} from '../flight-field-kit.js';
import {hills} from '../flight-horizon.js';
import {treeGeometry} from '../flight-groves.js';
import {LENGTH} from './rules.js';
import {point} from './track.js';

function tower({box,rod},x,z) {
    const steel=0x424959;
    box(x,8.6,z,5.8,.42,5.8,0xb9b8b5);
    box(x,10.2,z,4.6,2.9,4.6,0x6b8292);
    box(x,9.25,z,4.75,1.25,4.75,0xe2dfd1);
    box(x,11.86,z,5.7,.3,5.7,steel);
    rod([x,11,z],[x,16,z],.048,steel);
    for(const a of [-2,2]) for(const b of [-2,2]) {
        box(x+a,5.9,z+b,.36,11.8,.36,steel);
        for(const y of [0,4.3]) rod([x+a,y,z+b],[x-a,y+4.3,z+b],.12,steel);
        box(x+1.14*a,10.7,z+1.14*b,.13,2,.13,steel);
        box(x,4.4,z+b,4.15,.24,.24,steel);
        box(x+a,4.4,z,.24,.24,4.15,steel);
    }
}

function surroundings(kit,grass,canopy) {
    const {box,instance,scene}=kit,random=seeded(709);
    for(const i of [0,1]) hills(scene,i);
    grass.colorSpace=T.SRGBColorSpace;
    grass.wrapS=grass.wrapT=T.RepeatWrapping;grass.repeat.set(41,41);grass.anisotropy=8;
    const lawn=new T.Mesh(new T.PlaneGeometry(980,980).rotateX(-Math.PI/2),
        new T.MeshLambertMaterial({map:grass,color:0xd0bf96}));
    lawn.receiveShadow=true;scene.add(lawn);
    const {shade}=contactShadows(kit);
    const crowns=[treeGeometry(false),treeGeometry(true)];
    const leaf=new T.MeshBasicMaterial({vertexColors:true});
    canopy.colorSpace=T.SRGBColorSpace;
    const branches=new T.MeshBasicMaterial({map:canopy,vertexColors:true,side:T.DoubleSide,alphaTest:.34});
    function tree(x,z,h) {
        const {core,foliage}=crowns[+(random()<.2)],angle=random()*6;
        const tint=[0xe2d795,0xe6f8da,0xcbe5bd,0xf8eccf][Math.floor(random()*4)];
        instance(core,leaf,tint,x,0,z,h,h,h,angle,false,false);
        if (Math.max(Math.abs(x),Math.abs(z))<110) {
            instance(foliage,branches,tint,x,0,z,h,h,h,angle,false,false);
            shade(x,z,h*10,h*9);
        }
    }
    for(let i=0;i<77;i++) {
        for(const side of [-1,1]) {
            const d=i*4.3-157+random()*4;
            tree(side*(101+random()*42),d,1.3+random()*2.4);
            tree(d,side*(86+random()*41),1.3+random()*2.4);
        }
    }
    const stone=new T.DodecahedronGeometry(1);
    for (let i=0;i<68;i++) {
        const x=-47+random()*95,z=-14-random()*19;
        if(i%3===0) tree(x,z,.48+random()*.84);
        else {
            const r=.5+random()*1.75;
            instance(stone,kit.matte,i%2?0x968376:0x655d50,x,0,z,r*1.44,r,r,random()*6);
            shade(x,z,5*r,4*r);
        }
    }
    for(let i=0;i<18;i++) tree(-54+random()*9,-17+random()*64,.42+random()*.71);
    const net=paint(512,128,(c,w,h)=>{
        c.strokeStyle='#9b9ca4';c.lineWidth=1.7;c.beginPath();
        for(let i=-h;i<w+h;i+=15) {
            c.moveTo(i,0);c.lineTo(i+h,h);c.moveTo(i,0);c.lineTo(i-h,h);
        }
        c.stroke();
    });
    const wire=new T.MeshBasicMaterial({map:net,side:T.DoubleSide,alphaTest:.13});
    function fence(x,z,n,a) {
        for(let i=-n;i<n;i++) {
            const X=x+(i+.5)*9*Math.cos(a),Z=z-(i+.5)*9*Math.sin(a);
            kit.panel(X,1.9,Z,9,2.6,wire,a);
            box(X,.35,Z,9,.7,.36,0x989083,a);
            box(X,3.22,Z,9,.08,.12,0x6c7382,a);
            box(X+4.5*Math.cos(a),1.75,Z-4.5*Math.sin(a),.12,3.5,.12,0x646770,a);
        }
    }
    for(const side of [-1,1]) {
        fence(0,7+side*72,10,0);fence(90*side,7,8,Math.PI/2);
    }
    tower(kit,-83,-8);tower(kit,81,13);
    const paints=[0x2a4f72,0xa74531,0x36596c,0xb65341,0x626e61];
    function container(x,y,z,n) {
        const color=paints[n%5];
        box(x,y+1.45,z,3.15,2.9,9.8,color);
        for(const side of [-1,1]) {
            for(let k=0;k<24;k++) box(x+side*1.57,y+1.45,z-4.68+k*.405,.12,2.78,.17,color);
            for(const c of [-1,1]) box(x+side*.86,y+1.45,z+c*4.94,.06,2.89,.05,0x9d9282);
        }
        for(const h of [.07,2.87]) box(x,y+h,z,3.36,.14,10,color);
    }
    for (const [x,z] of [[-88,11],[-87,-29],[-67,-55],[54,-57],[21,-17],[80,-22],[53,38],[-8,20]]) {
        for(let i=0;i<3;i++) container(x+3.48*i,0,z,i);
        container(x+3.48,3,z,3+Math.floor(random()*2));
    }
    for(const [x,z] of [[63,55],[71,33],[-37,-60]]) {
        box(x,3,z,17,6,8,0xe4dfcc);
        box(x,6.1,z,17.3,.25,8.3,0x686968);
        box(x+4,6.7,z,3,1.2,3,0xacaeab);
        for(let i=0;i<6;i++) for(const y of [1.6,4.5]) box(x-7+2.8*i,y,z,2,1.7,8.2,0x25374a);
    }
    const pad=paint(256,256,(c,w,h)=>{
        c.fillStyle='#716f6e';c.fillRect(0,0,w,h);c.strokeStyle='#ffbd4a';c.lineWidth=9;
        c.beginPath();c.arc(128,128,101,0,Math.PI*2);c.stroke();
        c.fillStyle='white';c.font='bold 128px Arial';c.textAlign='center';c.fillText('H',128,173);
    });
    instance(new T.PlaneGeometry().rotateX(-Math.PI/2),new T.MeshLambertMaterial({map:pad}),0xffffff,-81,.07,50,13,1,13,0,false);
}

export function buildGrounds(kit,grass,canopy) {
    surroundings(kit,grass,canopy);
    const {box,instance}=kit;
    const tyre=new T.TorusGeometry(.52,.205,7,18).rotateX(-Math.PI/2);
    const cone=new T.CylinderGeometry(.05,.31,.92,12),stripe=new T.CylinderGeometry(.15,.21,.2,12);
    const chevrons=paint(384,112,(c,w,h)=>{
        c.fillStyle='#132344';c.fillRect(0,0,w,h);c.shadowColor='#0d86ff';c.shadowBlur=25;
        for(let j=0;j<3;j++) {
            const x=45+j*108;c.beginPath();c.moveTo(x,12);c.lineTo(x+48,56);c.lineTo(x,100);
            c.lineWidth=23;c.strokeStyle='#55caff';c.stroke();
        }
    });
    const board=new T.MeshBasicMaterial({map:chevrons,toneMapped:false});
    for (let i=0;i<114;i++) for(const side of [-1,1]) {
        const s=LENGTH*i/114,p=point(s,side*7.55);
        if(i%5<3) {
            const color=i%4===1?0xd54c36:0xe6dfcf;
            box(p.x,.32,p.z,.57,.64,4.8,color,p.yaw);
            box(p.x,.12,p.z,.85,.24,4.8,0x817e75,p.yaw);
        } else if(i%5===3) {
            for(let j=0;j<3;j++) instance(tyre,kit.matte,0x21232a,p.x,.195+j*.39,p.z,1,1,1);
        } else {
            const a=point(s,side*6.97);
            instance(cone,kit.matte,0xff5a0a,a.x,.51,a.z,1,1,1);
            instance(stripe,kit.matte,0xffffff,a.x,.53,a.z,1,1,1);
            box(a.x,.075,a.z,.69,.09,.69,0xef4608,a.yaw);
        }
    }
    for (const [s,turn] of [[14,1],[43,1],[72,1],[158,1],[189,1],[216,1],[224,1],[311,-1],[331,-1],[395,1],[413,1],[438,1],[523,1]]) {
        const a=point(s,-turn*7.3);
        const yaw=a.yaw+turn*.78;
        box(a.x,1.17,a.z,3.92,1.24,.17,0x1c252e,yaw);
        const boardFace=turn>0?board:board.clone();
        if(turn<0) {boardFace.map=chevrons.clone();boardFace.map.repeat.x=-1;boardFace.map.offset.x=1;}
        kit.panel(a.x+.1*Math.sin(yaw),1.17,a.z+.1*Math.cos(yaw),3.8,1.12,boardFace,yaw);
    }
}
