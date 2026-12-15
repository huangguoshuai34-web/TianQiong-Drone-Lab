import * as T from 'three';
import {paint,seeded} from '../flight-field-kit.js';
import {GATES,LENGTH,RAMPS,wrap,rampHeight,FINISH} from './rules.js';

const path=[[-70,22],[-70,-10],[-63,-32],[-37,-49],[3,-50],[44,-47],[65,-31],
    [70,-7],[57,7],[35,9],[5,4],[-19,5],[-32,21],[-19,35],[22,35],[39,46],
    [27,62],[-20,62],[-56,59],[-70,45]];
const curve=new T.CatmullRomCurve3(path.map(([x,z])=>new T.Vector3(x,0,z)),true);
curve.arcLengthDivisions=2400;
export function point(s,lane=0) {
    const t=wrap(s)/LENGTH;
    const v=curve.getPointAt(t),front=curve.getTangentAt(t);
    return {x:v.x-front.z*lane,z:v.z+front.x*lane,yaw:Math.atan2(-front.x,-front.z)};
}
const flat=new T.PlaneGeometry().rotateX(-Math.PI/2);
const sign=map=>new T.MeshBasicMaterial({map,toneMapped:false,side:T.DoubleSide});

function asphalt() {
    const random=seeded(732);
    const texture=paint(1024,1024,(c,w,h)=>{
        c.fillStyle='#555258';c.fillRect(0,0,w,h);
        for(let i=0;i<700;i++) {
            const x=random()*w,y=random()*h,r=random()*105;
            const g=c.createRadialGradient(x,y,0,x,y,r);
            g.addColorStop(0,random()<.5?'#f3c0961c':'#21191d38');g.addColorStop(1,'#85797400');
            c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
        }
        for(let i=0;i<60;i++) {
            c.strokeStyle='#2424275a';c.lineWidth=random()*2;
            let x=random()*w,y=random()*h;
            c.beginPath();c.moveTo(x,y);
            for(let j=0;j<12;j++) c.lineTo(x+=random()*14-3,y+=random()*16-6);
            c.stroke();
        }
        for (const x of [12,1002]) {c.fillStyle='#eef0e7';c.fillRect(x,0,10,h);}
        for (const x of [30,990]) {c.fillStyle='#282f39';c.fillRect(x,0,3,h);}
        for (let i=0;i<=7;i++) {c.fillStyle='#97d9ff';c.fillRect(509,155*i,6,21);}
        for(const y of [340,402,464]) {
            c.beginPath();c.moveTo(402,y+50);c.lineTo(512,y);c.lineTo(622,y+50);
            c.lineWidth=23;c.strokeStyle='#f7f7f1';c.stroke();
        }
        const pixels=c.getImageData(0,0,w,h);
        for(let i=0;i<pixels.data.length;i+=4) {
            const n=random()*49-25;
            for(let j=i;j<i+3;j++) pixels.data[j]+=n;
        }
        c.putImageData(pixels,0,0);
    },12);
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    return texture;
}

function road(kit) {
    const vertices=[],uv=[],indices=[],n=1500;
    for (let i=0;i<=n;i++) {
        const s=LENGTH*i/n;
        for(const side of [-1,1]) {
            const p=point(s,side*6.85);
            vertices.push(p.x,.045+rampHeight(s),p.z);
            uv.push(side>0?1:0,30*i/n);
        }
        const k=i*2;
        if (i) indices.push(k-2,k-1,k,k,k-1,k+1);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);geo.computeVertexNormals();
    const road=new T.Mesh(geo,new T.MeshLambertMaterial({map:asphalt(),side:T.DoubleSide}));
    road.receiveShadow=true;kit.scene.add(road);
    for (const r of RAMPS) for(let j=-13;j<13;j++) {
        const s=r+j+.5,h=rampHeight(s);
        for(const side of [-1,1]) {
            const {x,z,yaw}=point(s,side*6.74);
            kit.box(x,h*.5,z,.3,h+.15,1.17,j%2?0xffb318:0x292c32,yaw);
        }
    }
}

function line(kit,s,label) {
    const {x,z,yaw}=point(s);
    const cloth=paint(1024,128,(c,w,h)=>{
        const g=c.createLinearGradient(0,0,0,h);
        g.addColorStop(0,'#385da9');g.addColorStop(.25,'#1e4390');g.addColorStop(.9,'#102f66');g.addColorStop(1,'#3961a1');
        c.fillStyle=g;c.fillRect(0,0,w,h);
        c.fillStyle='#f6fcff';c.font='italic 900 94px Arial';c.textAlign='center';c.fillText(label,w/2,97);
        c.transform(1,0,-.37,1,30,0);
        for(let i=-1;i<34;i++) for(let j=0;j<4;j++) {
            if((i+j)%2===0 || (i>6 && i<25))continue;
            c.globalAlpha=Math.abs(i-16)/18;c.fillRect(i*32,j*32,32,32);
        }
    });
    const face=sign(cloth);
    kit.box(x,7.12,z,15.1,1.65,.13,0x162954,yaw);
    kit.panel(x+.1*Math.sin(yaw),7.15,z+.1*Math.cos(yaw),14.7,1.75,face,yaw);
    for (const side of [-1,1]) {
        const a=point(s,7.15*side);
        kit.box(a.x,3.95,a.z,.63,8,.68,0x163375,yaw);
        kit.box(a.x,.45,a.z,1.1,.9,1.5,0xbab4a5,yaw);
        for(let k=0;k<3;k++) kit.box(a.x,4.2+k*.38,a.z,.65,.15,.7,0xf2f6ff,yaw);
    }
    if (s===FINISH) {
        for(let i=-13;i<13;i++) for(let j=-2;j<2;j++) {
            const a=point(s+j*.5,(i+.5)*.5);
            kit.instance(flat,kit.matte,(i+j)%2?0x181f2d:0xf3f6f6,a.x,.065,a.z,.505,1,.55,yaw,false);
        }
    }
}

function gates(kit) {
    const frame=new T.TorusGeometry(3.43,.195,8,72);
    const strip=new T.TorusGeometry(3.43,.082,8,72);
    const neon=new T.MeshBasicMaterial({color:0xebfbff,toneMapped:false});
    const glow=new T.MeshBasicMaterial({color:0x126bff,toneMapped:false});
    const bloom=paint(512,512,(c)=>{
        const g=c.createRadialGradient(256,256,0,256,256,256);
        g.addColorStop(.58,'#0c69ff00');g.addColorStop(.76,'#1b76ff77');g.addColorStop(.81,'#268cffce');
        g.addColorStop(.86,'#316cff66');g.addColorStop(1,'#127bff00');c.fillStyle=g;c.fillRect(0,0,512,512);
    });
    const halo=new T.MeshBasicMaterial({map:bloom,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});
    GATES.forEach(({s,x:lane,h,box},i)=>{
        const {x,z,yaw}=point(s,lane);
        const dx=Math.sin(yaw),dz=Math.cos(yaw);
        if (!box) {
            kit.instance(frame,glow,0xffffff,x,h,z,1,1,1,yaw);
            kit.instance(strip,neon,0xffffff,x+dx*.17,h,z+dz*.17,1,1,1,yaw,false);
            kit.panel(x+dx*.24,h,z+dz*.24,8.5,8.5,halo,yaw);
            for(let a=0;a<8;a++) {
                const k=a*Math.PI/4;
                const cx=x+3.43*Math.cos(k)*dz,cz=z-3.43*Math.cos(k)*dx;
                kit.box(cx,h+3.43*Math.sin(k),cz,.38,.38,.46,0x243452,yaw);
            }
        } else {
            for (const side of [-1,1]) {
                const a=point(s,lane+side*3.7);
                kit.box(a.x,h,a.z,.32,6.45,.32,0x185cf6,yaw,glow);
                kit.box(x,h+side*3.1,z,7.6,.32,.32,0x185cf6,yaw,glow);
                kit.box(a.x+.18*dx,h,a.z+.18*dz,.12,6,.09,0xffffff,yaw,neon);
                kit.box(x+.18*dx,h+side*3.1,z+.18*dz,7.1,.12,.09,0xffffff,yaw,neon);
            }
        }
        if(h>4) {
            for (const side of [-1,1]) {
                const a=point(s,lane+side*1.3);
                kit.rod([x,h-3.36,z],[a.x,rampHeight(s),a.z],.065,0x435162);
            }
        }
        const number=sign(paint(160,84,(c,w,h)=>{
            c.fillStyle='#0b2d60';c.fillRect(0,0,w,h);c.fillStyle='white';c.font='italic bold 64px Arial';
            c.textAlign='center';c.fillText(String(i+1).padStart(2,'0'),80,66);
        }));
        kit.panel(x,h+3.96,z,1.6,.84,number,yaw);
    });
}

export function buildTrack(kit) {
    road(kit);
    line(kit,0,'START');line(kit,FINISH,'FINISH');
    gates(kit);
}
