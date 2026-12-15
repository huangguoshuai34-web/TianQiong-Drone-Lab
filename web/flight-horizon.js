import * as THREE from 'three';
import {paint,seeded} from './flight-field-kit.js';

// Keep the HDR's real cloud shapes and reflection lighting. Grade the sky separately
// so boosting its blues does not recolour the aircraft or the training markers.
export function daylight(scene,hdr) {
    scene.fog=new THREE.Fog(0xc6daf7,35,735);
    scene.background=new THREE.Color(0xc6daf7);
    if(hdr) {
        hdr.mapping=THREE.EquirectangularReflectionMapping;
        scene.environment=hdr;scene.environmentIntensity=.34;
        const sky=new THREE.Mesh(new THREE.SphereGeometry(1450,48,24),new THREE.ShaderMaterial({
            uniforms:{skyMap:{value:hdr}},side:THREE.BackSide,depthWrite:false,
            vertexShader:`varying vec3 ray;
                void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.0);}`,
            fragmentShader:`uniform sampler2D skyMap;varying vec3 ray;
                void main(){
                    vec3 d=normalize(ray);
                    vec2 uv=vec2(fract(.485+atan(d.z,d.x)*.15915494),.5+asin(clamp(d.y,0.,1.))*.426);
                    vec3 photo=texture2D(skyMap,uv).rgb;
                    float haze=exp(-max(0.0,d.y)*5.45);
                    float cloud=smoothstep(.41,.92,photo.r/max(.05,photo.b));
                    float light=smoothstep(.2,1.7,photo.g);
                    vec3 blue=mix(vec3(.048,.214,.815),vec3(.78,.868,1.),haze);
                    vec3 white=mix(vec3(.63,.74,.97),vec3(1.,.992,.978),light);
                    gl_FragColor=vec4(mix(blue,white,cloud*.96),1.0);
                    #include <colorspace_fragment>
                }`
        }));
        sky.frustumCulled=false;sky.renderOrder=8;scene.add(sky);
    }
    scene.add(new THREE.HemisphereLight(0xe6efff,0xaa9f82,1.66));
    const sun=new THREE.DirectionalLight(0xffefda,3.04);
    sun.position.set(42,65,-24);sun.castShadow=true;
    sun.shadow.mapSize.set(2048,2048);
    Object.assign(sun.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:.5,far:170});
    sun.shadow.normalBias=.018;sun.shadow.bias=-.00013;
    scene.add(sun,sun.target);
    return ({x,z})=>{
        const sx=Math.round(x*4)*.25,sz=Math.round(z*4)*.25;
        sun.position.set(sx+42,65,sz-24);sun.target.position.set(sx,0,sz);
        sun.target.updateMatrixWorld();
    };
}

export function hills(scene,layer) {
    const n=560,steps=30,colors=[],verts=[],faces=[];
    const random=seeded(2471+layer),c=new THREE.Color();
    const low=new THREE.Color(layer?0x879dbb:0x587498),high=new THREE.Color(layer?0xbacae0:0x97abbe);
    for(let j=0;j<=steps;j++)for(let i=0;i<=n;i++) {
        const a=(i%n)*Math.PI*2/n,t=j/steps;
        const r=(layer?710:435)+t*318;
        const u=a+.22*t+.14*layer;
        const relief=26*Math.sin(5*u+.7)+18*Math.sin(9*u-1.8)+9*Math.cos(22*u+3*t)+5*Math.sin(39*u)+2*Math.sin(98*u+t);
        const h=(61+layer*35+relief+random()*3)*Math.sin(Math.PI*t)-.5;
        const shade=.27+.11*Math.sin(23*u-5*t)+.08*Math.sin(8*u+4*t)+.14*Math.cos(42*a+2*t)+random()*.21;
        c.copy(low).lerp(high,shade);colors.push(c.r,c.g,c.b);
        verts.push(r*Math.sin(a),h,-r*Math.cos(a));
        const k=j*(n+1)+i;
        if(i&&j)faces.push(k,k-1,k-n-1,k-1,k-n-2,k-n-1);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(faces);
    const finish=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false,toneMapped:false});
    finish.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec3 ridge;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n ridge=position;');
        shader.fragmentShader='varying vec3 ridge;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
            #include <color_fragment>
            vec2 p=floor((ridge.xz+ridge.y)*.58);
            float leaf=fract(52.982*fract(dot(p,vec2(.0671,.00584))));
            diffuseColor.rgb*=.91+leaf*.19;
        `);
    };
    scene.add(new THREE.Mesh(geo,finish));
}

function facade(kind) {
    const random=seeded(175+kind);
    const tex=paint(384,768,(c,w,h)=>{
        const base=['#d4cfbf','#96aabe','#b8b6ae'][kind];
        c.fillStyle=base;c.fillRect(0,0,w,h);
        for(let y=0;y<h;y+=48) {
            c.fillStyle='#0c284341';c.fillRect(0,y,w,6);
            for(let x=0;x<w;x+=48) {
                c.fillStyle=['#3e536a','#556984','#7e97ad','#b8c3c8','#596784'][Math.floor(random()*5)];
                c.fillRect(x+6,y+9,kind===1?41:30,kind===0?26:33);
                c.fillStyle='#202a3e66';c.fillRect(x+6,y+9,32,4);
                c.fillStyle='#cbd6e395';c.fillRect(x+21,y+9,1.8,28);
            }
            if(kind===2){c.fillStyle='#eeeae2';c.fillRect(38,y+37,292,7);}
        }
        for(const x of [0,w-9]){c.fillStyle=base;c.fillRect(x,0,9,h);}
        if(kind===0){c.fillStyle='#ede6d7';c.fillRect(w*.46,0,28,h);}
    });
    return new THREE.MeshLambertMaterial({map:tex});
}

export function skyline(kit) {
    const random=seeded(336),finishes=[0,1,2].map(facade);
    const cube=new THREE.BoxGeometry();
    hills(kit.scene,0);hills(kit.scene,1);
    const block=(x,y,z,w,h,d,color,angle,material=kit.matte)=>kit.instance(cube,material,color,x,y,z,w,h,d,angle,false,false);
    for(let i=0;i<118;i++) {
        const angle=i*Math.PI*2/118;
        if(i%19>15 || i%23===4)continue;
        const group=Math.floor(random()*3),extent=1+Math.floor(random()*3);
        const height=15+random()*24+7*Math.sin(angle*13);
        const yaw=angle+.52*(random()-.5),radius=320+random()*122;
        for(let j=0;j<extent;j++) {
            const r=radius+j*26,x=r*Math.sin(angle)+j*11,z=-r*Math.cos(angle)-j*13;
            const h=height+j*6+random()*7,w=12+random()*8,d=12+random()*5;
            const hue=[0xfff5ec,0xdee5f0,0xf7e9da,0xf8fcff][i%4];
            block(x,h/2,z,w,h,d,hue,-yaw,finishes[group]);
            block(x,h,z,w+.65,.78,d+.65,0xe0dfd7,-yaw);
            block(x,h+1,z,w*.48,2.7,d*.61,0xb7bcc0,-yaw);
            if(random()>.61)block(x+2,h+3.2,z,.28,6,.28,0x788293,0);
        }
    }
}
