import * as THREE from 'three';
import {paint} from './flight-field-kit.js';

const blue=0x2456a0, metal=0x576779, chalk=0xf0eee4, dark=0x233344, glass=0x335873;

function sign(text) {
    return new THREE.MeshLambertMaterial({map:paint(1024,128,(c,w,h)=>{
        c.fillStyle='#153c79';c.fillRect(0,0,w,h);
        c.fillStyle='#ffc44c';c.fillRect(0,0,17,h);
        c.fillStyle='white';c.font='bold 68px Arial';c.textAlign='center';c.fillText(text,w/2,89);
    })});
}

function controlTower(kit,shade) {
    const {box,rod,place,panel,obstacle,trim}=kit;
    const x=-29,z=-46;
    const tower=place('tower',x,z,Math.PI);
    tower.traverse(mesh=>{
        if(!mesh.isMesh)return;
        const m=mesh.material;
        if(m.name==='Cone orange')m.color.set(0xe73223);
        if(m.name==='Lens coated glass') {m.color.set(0x416784);m.metalness=.52;m.roughness=.22;}
    });
    obstacle(x,3.55,z,6.15,7.1,5.6);obstacle(x,8.72,z,.12,3.4,.12);
    shade(x,z,12,11);
    box(x,.2,z,5.7,.42,5.22,metal);
    box(x,3.67,z,5.61,.12,5.12,blue);
    box(x,4.32,z,5.94,.2,5.36,dark);
    box(x,6.23,z,6.28,.17,5.76,metal);
    const glazing=new THREE.MeshStandardMaterial({color:0x7599ac,metalness:.68,roughness:.12,envMapIntensity:1.6});
    box(x,5.42,z,5.27,1.58,4.86,0xffffff,0,glazing);
    for(const s of [-1,1]) {
        for(const h of [6.65,7.1])rod([x+3*s,h,z-2.7],[x+3*s,h,z+2.7],.028,metal);
        for(let j=-2;j<=2;j++) {
            rod([x+3*s,6.4,z+j],[x+3*s,7.1,z+j],.024,metal);
            box(x+s*2.65,5.42,z+1.18*j,.095,1.68,.082,metal,0,trim);
            box(x+j*1.302,5.42,z+s*2.46,.08,1.68,.09,metal,0,trim);
        }
        box(x+1.55*s,2.05,z+2.52,1.55,1.41,.11,metal);
        box(x+1.55*s,2.06,z+2.595,1.37,1.24,.06,glass,0,trim);
        box(x+1.55*s,2.06,z+2.65,.055,1.26,.06,chalk);
        box(x+1.55*s,1.36,z+2.64,1.61,.075,.33,chalk);
        box(x+2.56*s,2,z+2.52,.19,3.78,.12,metal);
    }
    box(x,1.26,z+2.54,1.15,2.54,.12,dark);
    box(x,1.23,z+2.61,.98,2.34,.08,glass,0,trim);
    box(x,2.76,z+2.72,2.05,.14,.88,chalk);
    panel(x,3.95,z+2.615,4.08,.51,sign('AEROLAB   /   TWR'));
    rod([x-1.9,6.4,z+1],[x-1.9,8.2,z+1],.021,metal);
    box(x-1.9,8.2,z+1,.09,.14,.09,0xe52a13);
}

function hangar(kit,shade,x,z,s,number) {
    const {place,box,panel,obstacle,trim}=kit;
    const front=z+s*6.72;
    const hall=place('hangar',x,z,s===1?0:Math.PI);
    hall.traverse(o=>{
        if (o.isMesh&&o.material.name==='Hangar metal')o.material.color.set(0xbac1c8);
    });
    obstacle(x,4.1,z,21,8.2,14);shade(x,z,33,23);
    box(x,7.22,front,20.1,1.42,.34,blue);
    box(x,6.41,front,20.1,.18,.4,chalk);
    box(x,6.19,front,20.1,.15,.34,0xf0ae42);
    panel(x,7.22,front+.19*s,10.2,1.25,sign(`AEROLAB    /    HANGAR    ${number}`),s>0?0:Math.PI);
    for(let i=-3;i<=3;i++) {
        box(x+i*1.95,2.9,front,1.915,5.66,.13,0x9daab7);
        box(x+i*1.95,4.34,front+.08*s,1.76,.74,.09,glass,0,trim);
        box(x+i*1.95,4.34,front+.13*s,.048,.74,.04,metal);
    }
    for(let i=1;i<12;i++)box(x,i*.46,front+.082*s,13.7,.029,.04,metal);
    for(const d of [-1,1]) {
        box(x+d*8.42,1.48,front,1.28,2.96,.2,dark);
        box(x+d*8.42,2.08,front+.12*s,.85,.61,.08,glass,0,trim);
        box(x+d*10.04,7.23,z,.16,1.42,13.25,blue);
        box(x+d*10.07,6.17,z,.16,.16,13.22,0xe9aa45);
        for(let i=-5;i<=5;i++) {
            box(x+d*10.05,3.08,z+i*1.16,.16,6.1,.08,metal);
            box(x+d*10.055,4.5,z+i*1.16+.55,.08,1.12,1.04,glass,0,trim);
        }
        box(x+8*d,8.45,z,1.7,.55,2.56,0x9da6af);
        box(x+8*d,8.75,z,1.45,.05,2.21,dark);
    }
    for(let i=-4;i<=4;i++) {
        box(x+1.53*i,8.27,z,1.45,.12,9.8,0x394f66,0,trim);
        box(x+1.53*i,8.337,z,1.45,.025,.06,chalk);
    }
    box(x,.023,z+12*s,22,.055,10.6,0x888d90,0,kit.matte,false);
    box(x,3.85,z-s*6.56,19.8,.95,.12,0x526c80);
    for(let i=-5;i<=5;i++)box(x+i*1.86,3.95,z-s*6.68,.09,7.82,.22,0x7c8994);
    for(const d of [-1,1])box(x+d*7.5,1.21,z-s*6.71,1.28,2.45,.09,metal);
    for(const d of [-1,1])box(x+6.86*d,.057,z+11.7*s,.08,.01,9.2,0xf6bd4f,0,kit.matte,false);
}

function serviceVan(kit,shade,x,z,body) {
    const {box,obstacle,trim}=kit;
    box(x,.64,z,1.94,.76,4.42,body);
    box(x,1.4,z-.29,1.91,1.14,3.73,body);
    box(x,1.42,z+.94,1.928,.63,1.31,glass,0,trim);
    box(x,.98,z-.38,1.962,.19,3.45,blue);
    box(x,.56,z+2.22,1.57,.32,.08,dark);
    for(const s of [-1,1]) {
        box(x+.68*s,.84,z+2.222,.41,.21,.077,0xffeaaa);
        box(x+.78*s,.9,z-2.218,.24,.48,.052,0xb42c23);
        for(const t of [-1,1]) {
            const axle=z+t*1.42;
            kit.rod([x+s*.86,.34,axle],[x+s*1.06,.34,axle],.34,0x202934,kit.matte);
            kit.rod([x+s*1.06,.34,axle],[x+s*1.087,.34,axle],.18,0xa7b3b5);
        }
    }
    obstacle(x,1,z,2.07,2,4.5);shade(x,z,3.8,7,.083);
}

function shelter(kit,shade,x,z) {
    const {box,rod,panel,obstacle}=kit;
    const cover=new THREE.BoxGeometry(6.3,.12,2.26);
    for(let k=-1;k<=1;k++) {
        const cx=x+k*6.15;
        for(const dx of [-2.88,2.88]) for(const dz of [-1.9,1.9]) {
            rod([cx+dx,0,z+dz],[cx+dx,2.72,z+dz],.045,metal);
            rod([cx+dx,2,z+dz],[cx+dx*.76,2.73,z+dz],.034,metal);
        }
        for(const s of [-1,1]){
            const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),.32*s);
            kit.instance(cover,kit.matte,k?blue:chalk,cx,3.1,z+1.06*s,1,1,1,q);
            box(cx,2.65,z+2.1*s,6.16,.34,.1,k?blue:chalk);
            box(cx,1,z+.44*s,4.85,.14,.4,0xb78255);
            for (const p of [-1.6,1.6]) box(cx+p,.47,z+.44*s,.12,.94,.32,metal);
        }
        shade(cx,z,11,8);
        obstacle(cx,1.7,z,6.1,3.4,4.3);
    }
    panel(x,2.66,z+2.17,3.45,.35,sign('FLIGHT   CLUB'));
}

function roadsAndFences(kit) {
    const {box,panel,matte,obstacle,rod}=kit;
    function road(x,z,length,across) {
        const yaw=across?0:Math.PI/2;
        const stripe=(a,b,w,d,c,y)=>box(x+(across?a:b),y,z+(across?b:a),w,.01,d,c,yaw,matte,false);
        stripe(0,0,length,5.6,0x797e80,.004+(across ? .003 : 0));
        for(const s of [-1,1])stripe(0,2.51*s,length,.105,0xdddaca,.014);
        for(let n=4;n<length-1;n+=6)stripe(n-length/2,0,2.6,.09,0xf8df98,.017);
    }
    road(0,14,232,true);road(-46,-69,166,false);road(99,-69,166,false);
    road(0,94,224,true);road(-96,42,218,false);road(99,51,202,false);
    for(const z of [-33,-66])box(-49,.009,z,8,.02,6.5,0x909398,0,matte,false);
    box(-26,.002,-36.8,2.75,.03,15.5,0xb0afa6,0,matte,false);
    box(-29,.002,-42.17,7.6,.03,2.8,0xb0afa6,0,matte,false);
    box(-35,.001,-29.2,22,.03,2.8,0xafada7,0,matte,false);
    box(80,.001,-28,39,.025,4.5,0x969795,0,matte,false);
    for(const x of [22,-59])box(x,.005,18,6,.024,4,0x969795,0,matte,false);
    road(0,-184,368,true);road(0,184,368,true);road(184,0,368,false);road(-184,0,368,false);
    const mesh=new THREE.MeshLambertMaterial({map:paint(256,128,(c,w,h)=>{
        c.strokeStyle='#738489';c.lineWidth=1.65;c.beginPath();
        for(let i=-h;i<=w+h;i+=12){c.moveTo(i,0);c.lineTo(i+h,h);c.moveTo(i,0);c.lineTo(i-h,h);}
        c.stroke();
    }),transparent:true,opacity:.74,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true});
    function fence(x,z,count,cross,high=1.85) {
        const a=cross?1:0,b=cross?0:1;
        for(let i=0;i<=count;i++) {
            const px=x+a*i*4,pz=z+b*i*4;
            box(px,high/2,pz,.072,high+.08,.072,metal);
            if(i<count)panel(px+2*a,high/2,pz+2*b,4,high,mesh,b*Math.PI/2);
        }
        for(const y of [.14,high])box(x+count*2*a,y,z+count*2*b,count*4,.055,.07,metal,b*Math.PI/2);
        if (Math.max(Math.abs(x+count*2*a),Math.abs(z+count*2*b))<180)obstacle(x+count*2*a,high/2,z+count*2*b,count*4*a+.09,high,count*4*b+.09);
    }
    for(const s of [-1,1]) {
        fence(-180,s*181,90,true,2.3);fence(s*181,-180,90,false,2.3);
        fence(s*42,-64,6,false);fence(s*42,-24,9,false);
    }
    fence(-40,18,6,true,1.15);fence(6,18,8,true,1.15);
    fence(-78,-25,8,true);fence(16,-48,6,true);
    for(let i=0;i<9;i++) {
        const x=-78+i*21;
        rod([x,0,17],[x,6.5,17],.078,metal);
        rod([x,6.5,17],[x,6.85,15.95],.047,metal);
        box(x,6.84,15.84,.55,.12,1.1,dark);
        box(x,6.76,15.84,.48,.05,1,chalk);
        obstacle(x,3.4,17,.17,6.8,.17);
    }
}

export function buildCampus(kit,shade) {
    const {box,matte}=kit;
    roadsAndFences(kit);
    controlTower(kit,shade);
    hangar(kit,shade,-63,-48,1,'01');hangar(kit,shade,-63,-80,1,'02');
    hangar(kit,shade,-8,34,-1,'03');hangar(kit,shade,-35,34,-1,'04');
    hangar(kit,shade,64,34,-1,'05');
    shelter(kit,shade,26,-39);shelter(kit,shade,-21,76);
    for(const [x,z] of [[22,23],[-33,-35],[55,-28],[-59,23]]) {
        box(x,.025,z,17,.06,7,0x929597,0,matte,false);
        for(let j=-2;j<=2;j++) box(x+3.3*j,.063,z,.085,.01,5.75,chalk,0,matte,false);
        serviceVan(kit,shade,x-4.95,z,chalk);serviceVan(kit,shade,x+1.65,z,0xe2ac4b);
    }
}
