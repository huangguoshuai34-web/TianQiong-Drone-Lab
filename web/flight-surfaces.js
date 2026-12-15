import * as THREE from 'three';
import {paint,seeded} from './flight-field-kit.js';

function apronTexture(anisotropy) {
    const random=seeded(7823);
    return paint(2048,2048,(c,size) => {
        // Paint and the underlying aggregate share a UV and a mip chain, even at grazing angles.
        c.fillStyle='#605f61'; c.fillRect(0,0,size,size);
        c.strokeStyle='#494953';c.lineWidth=3;
        for(const p of [346,1702]) {
            c.beginPath();c.moveTo(p,0);c.lineTo(p,size);c.moveTo(0,p);c.lineTo(size,p);c.stroke();
            c.fillStyle='#ffffff34';c.fillRect(p+2,0,2,size);c.fillRect(0,p+2,size,2);
        }
        c.strokeStyle='#ebebdf';c.lineWidth=25;c.strokeRect(86,86,1876,1876);
        c.translate(1024,1024);
        c.strokeStyle='#e9a634';c.lineWidth=49;c.beginPath();c.arc(0,0,544,0,Math.PI*2);c.stroke();
        // Keep the name on the near side so it stays visible below the parked aircraft.
        c.save();
        c.textAlign='center';c.textBaseline='middle';
        c.font='900 124px "Microsoft YaHei", "PingFang SC", sans-serif';
        c.fillStyle='#f6f5ed';
        c.fillText('天穹卫界',0,0);
        c.restore();
        for(let i=0;i<4;i++) {
            c.rotate(Math.PI/2);
            for (const s of [-1,1]) {
                c.fillStyle='#ffc452';c.fillRect(s*780-75,-909,150,27);
            }
            c.fillStyle='#f6f5ed';c.fillRect(-14,-655,28,56);
            for(let j=0;j<11;j++) {
                c.fillStyle='#ffffff8f';c.fillRect(-450+j*90,-866,7,j%5===0?45:22);
            }
        }
        c.textAlign='center';c.font='bold 37px Arial';c.fillStyle='#e0e1dc';c.fillText('A E R O L A B    /    0 1',-611,771);
        c.beginPath();c.moveTo(0,-765);c.lineTo(67,-689);c.lineTo(0,-714);c.lineTo(-67,-689);c.fill();
        // Low-frequency stains, intermediate patches and fine grain rather than enlarged dots.
        const noise = new Float32Array(size*size);
        for(const step of [256,96,32,10,4]) {
            const count=Math.ceil(size/step)+1;
            const grid=Float32Array.from({length:count*count},()=>random()*17-8.5);
            for(let y=0;y<size;y++) {
                const row=Math.floor(y/step)*count,v=y%step/step;
                for(let x=0;x<size;x++) {
                    const i=row+Math.floor(x/step),u=x%step/step;
                    noise[y*size+x]+=(grid[i]*(1-u)+grid[i+1]*u)*(1-v)+(grid[i+count]*(1-u)+grid[i+count+1]*u)*v;
                }
            }
        }
        const image=c.getImageData(0,0,size,size),data=image.data;
        for(let p=0,i=0;p<noise.length;p++,i+=4) {
            const wear=noise[p],grain=(random()+random()-1)*36;
            const chip=data[i]>170 && (wear+grain < -28 || random()<.013);
            const shift=.73*grain+wear*.89-(chip?46:0);
            data[i]+=shift;data[i+1]+=shift;data[i+2]+=shift-wear*.24;
        }
        c.putImageData(image,0,0);
    },anisotropy);
}

export function launchPad(kit,anisotropy) {
    const {place,box,trim,scene}=kit;
    const pad=place('pad',0,0);
    pad.scale.set(.69,1,.69);
    pad.traverse(o=>{
        if (!o.isMesh) return;
        // Retain the bevelled Blender base and inset lamps. Replace the raised H and torus.
        if (['Warm white','Pad yellow'].includes(o.material.name)) o.visible=false;
    });
    const top=new THREE.Mesh(new THREE.PlaneGeometry(7.22,7.22),new THREE.MeshStandardMaterial({
        map:apronTexture(anisotropy),roughness:.91,metalness:0
    }));
    top.rotation.x=-Math.PI/2;top.position.y=.158;top.receiveShadow=true;scene.add(top);
    const light = new THREE.MeshBasicMaterial({color:0xe2fbff});
    for (const s of [-1,1]) for(const p of [-2.25,0,2.25]) {
        for(const axis of [0,1]) {
            const x=axis?p:3.53*s,z=axis?3.53*s:p;
            box(x,.166,z,.12,.02,.31,0x3f4e5c,axis*Math.PI/2,trim);
            box(x,.182,z,.063,.016,.23,0xffffff,axis*Math.PI/2,light);
        }
    }
}

export function fieldSurface(kit,grass,anisotropy) {
    grass.wrapS=grass.wrapT=THREE.RepeatWrapping;
    grass.colorSpace=THREE.SRGBColorSpace;
    grass.anisotropy=Math.min(anisotropy,8);
    const material = new THREE.MeshLambertMaterial({map:grass});
    // Two nonparallel UV scales suppress tiling; broad sweeps are legible from above.
    material.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
            vec2 p=(vMapUv-0.5)*1800.0;
            vec2 q=mat2(.8,.6,-.6,.8)*p;
            vec3 detail=texture2D(map,p*.19).rgb;
            vec3 cover=texture2D(map,q*.053).rgb;
            float shade=sin(p.x*.24+cos(p.y*.23))*cos(p.y*.26)+.6*sin(q.x*.7)*sin(q.y*.42);
            float stripes=smoothstep(-.35,.35,sin(p.x*.53+0.04*sin(p.y*.5)));
            float soil=smoothstep(.05,1.45,shade+.6*(cover.r-.22));
            vec3 field=mix(detail,cover,.37) * mix(vec3(.63,.81,.74),vec3(1.12,.84,.68),soil);
            field=mix(field,vec3(dot(field,vec3(.29,.58,.13))),.24);
            field *= .81+.085*stripes+.062*shade;
            float lane=(1.-smoothstep(3.9,4.2,abs(p.x)))*smoothstep(3.,12.,p.y)*(1.-smoothstep(36.,42.,p.y));
            diffuseColor.rgb*=field*(1.+lane*.13);
        `);
    };
    const plane=new THREE.Mesh(new THREE.PlaneGeometry(1800,1800),material);
    plane.rotation.x=-Math.PI/2;plane.position.y=-.018;plane.receiveShadow=true;
    kit.scene.add(plane);
    const random=seeded(579);
    const positions=[],colors=[];
    const blades=[0x98a44e,0x9ba35a,0xb5ad62,0x6b8537,0x738b47,0xcdba76].map(n=>new THREE.Color(n));
    for(let i=0;i<9600;i++) {
        const x=(random()-.5)*45,z=(random()-.5)*50;
        if(Math.max(Math.abs(x),Math.abs(z))<3.85 || z>10)continue;
        const col=blades[Math.floor(random()*blades.length)];
        for(let b=0;b<4;b++) {
            const u=x+random()*.18,v=z+random()*.18,h=.014+.065*random(),angle=random()*Math.PI;
            positions.push(u,-.019,v,u+.022*Math.cos(angle),-.019,v+.022*Math.sin(angle),u+random()*.08-.03,h,v+.026);
            for(const m of [.36,.42,.8]) colors.push(col.r*m,col.g*m,col.b*m);
        }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    const clumps=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));
    kit.scene.add(clumps);
}
