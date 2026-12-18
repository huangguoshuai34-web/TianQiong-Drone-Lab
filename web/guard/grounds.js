import * as T from 'three';
import { fieldKit, paint, seeded } from '../flight-field-kit.js';
import { treeGeometry } from '../flight-groves.js';

const navy = 0x263d53, steel = 0x587181, chalk = 0xf4f2e9;
const orange = 0xff6322, teal = 0x057e82, slate = 0x344a5e;
const tau = Math.PI * 2;

// The sky is always behind the far plane. Even a cold/offline load starts in daylight.
function skyDome(root, alive) {
    const sky = new T.ShaderMaterial({
        side: T.BackSide, depthWrite: false,
        uniforms: { photo: {value:null}, ready: {value:false} },
        vertexShader: `
            varying vec3 ray;
            void main(){
                ray=position;
                vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
                gl_Position=clip.xyww;
            }`,
        fragmentShader: `
            uniform sampler2D photo;
            uniform bool ready;
            varying vec3 ray;
            void main(){
                vec3 d=normalize(ray);
                float haze=exp(-max(0.,d.y)*4.8);
                vec3 sky=mix(vec3(.037,.246,.66), vec3(.72,.88,1.),haze);
                if(ready) {
                    vec2 uv=vec2(fract(.485+atan(d.z,d.x)*.15915494), .5+asin(clamp(d.y,0.,1.))*.426);
                    vec3 skybox=texture2D(photo,uv).rgb;
                    float cloud=smoothstep(.44,.93,skybox.r/max(.05,skybox.b));
                    float bright=smoothstep(.2,1.63,skybox.g);
                    vec3 white=mix(vec3(.64,.78,.97),vec3(1.,.988,.966),bright);
                    sky=mix(sky,white,cloud*.94);
                }
                float sun=max(0.,dot(d,normalize(vec3(.73,1.,.4))));
                gl_FragColor=vec4(sky+vec3(1.,.94,.77)*(.2*pow(sun,13.)+pow(sun,530.)),1.);
                #include <colorspace_fragment>
            }`
    });
    const dome = new T.Mesh(new T.SphereGeometry(1,32,16),sky);
    dome.frustumCulled = false;
    dome.renderOrder = 10;
    root.add(dome);

    import('../vendor/RGBELoader.js').then(({RGBELoader}) => {
        if (!alive()) return;
        const url = './assets/flight/daylight-sky.hdr';
        return new RGBELoader().loadAsync(url).then(hdr => {
            if (!alive()) return hdr.dispose();
            sky.uniforms.photo.value=hdr;
            sky.uniforms.ready.value=true;
        });
    }).catch(() => { /* The blue sky gradient works without the optional panorama. */ });
}

// Two low-poly ridges use vertex-coloured rock faces and different amounts of haze.
function ridges(root,rand) {
    const n=384, rows=10;
    const tint=new T.Color();
    for (const layer of [0,1]) {
        const low=new T.Color(layer?0x819fbb:0x406277);
        const high=new T.Color(layer?0xa4bfd8:0x81a08e);
        const vertices=[],colors=[],index=[];
        for(let j=0;j<=rows;j++) for(let i=0;i<=n;i++) {
            const a=(i%n)*tau/n,t=j/rows,b=a+.5*layer+.18*t;
            const r=88+layer*55+t*62;
            const profile=18+9*Math.sin(b*5+2)+5*Math.sin(b*13)+2*Math.cos(b*37)+Math.sin(b*89);
            const alt=(profile+layer*12+rand()*2)*Math.sin(t*Math.PI)-1;
            vertices.push(r*Math.sin(a),alt,-r*Math.cos(a));
            tint.copy(low).lerp(high,.3+.19*Math.cos(16*b+t)+.1*Math.sin(46*b)+.22*rand());
            colors.push(tint.r,tint.g,tint.b);
            const k=j*(n+1)+i;
            if(i&&j)index.push(k,k-1,k-n-1,k-1,k-n-2,k-n-1);
        }
        const geometry=new T.BufferGeometry();
        geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
        geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
        geometry.setIndex(index);
        root.add(new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false})));
    }
}

function apronTexture(anisotropy) {
    const rand=seeded(214);
    return paint(1536,1232,(ctx,w,h)=>{
        // Work in metres. The orange perimeter coincides with the walking limits.
        ctx.save();
        ctx.scale(48,48);ctx.translate(16,7.5);
        for (let a=-4;a<4;a++) for(let b=-2;b<5;b++) {
            const x=a*4,y=b*4;
            ctx.fillStyle=['#a5a6aa','#aaa8a5','#a6a6a6','#a1a3a6'][Math.floor(rand()*4)];
            ctx.fillRect(x,y,4,4);
            ctx.fillStyle='#535f63';ctx.fillRect(x,y,4,.028);ctx.fillRect(x,y,.028,4);
            ctx.fillStyle='#cbd4d4';ctx.fillRect(x,y+.035,4,.014);ctx.fillRect(x+.035,y,.014,4);
        }

        ctx.strokeStyle='#ffb736';ctx.lineWidth=.095;ctx.strokeRect(-14.25,-6.25,28.5,23.5);
        ctx.strokeStyle='#ffbb37';ctx.lineWidth=.17;
        ctx.beginPath();ctx.arc(-7.4,1.25,5.14,0,tau);ctx.stroke();
        ctx.beginPath();ctx.moveTo(-7.4,17);ctx.lineTo(-7.4,6.39);ctx.moveTo(-7.4,1.25);
        ctx.lineTo(-2.26,1.25);ctx.lineTo(1.6,-6.25);ctx.stroke();
        ctx.font='bold 1.25px Arial';ctx.fillStyle='#ffc24a';ctx.fillText('A 01',-8.6,1.75);
        ctx.restore();
        // Dappled shade of the trees to the right of the apron.
        ctx.fillStyle='#1325491b';
        for(const [cx,cy,s] of [[1250,724,282],[825,831,249],[1145,865,145],[1543,367,135],[160,499,120]]) {
            for(let i=0;i<38;i++) {
                const x=cx+s*(rand()-.5)*2.2,y=cy+s*(rand()-.5)*.74;
                for(let j=0;j<34;j++) {
                    const d=s*(rand()*.075+.02);
                    ctx.beginPath();
                    ctx.ellipse(x+(rand()-.5)*s*.48,y+(rand()-.5)*s*.4,d*1.6,d,rand()*.6,0,tau);
                    ctx.fill();
                }
            }
        }
        for(let i=0;i<900;i++) {
            const x=rand()*w,y=rand()*h,r=rand()*81+8;
            const stain=ctx.createRadialGradient(x,y,0,x,y,r);
            stain.addColorStop(0,rand()>.5?'#24334313':'#ffffff22');stain.addColorStop(1,'#83848700');
            ctx.fillStyle=stain;ctx.fillRect(x-r,y-r,r*2,r*2);
        }
        const pixels=ctx.getImageData(0,0,w,h), data=pixels.data;
        for(let i=0;i<data.length;i+=4) {
            const grain=(rand()+rand()-1)*25;
            const wear=data[i]>180 && rand()<.04?48:0;
            const shade=grain-wear;
            data[i]+=shade;data[i+1]+=shade;data[i+2]+=shade;
        }
        ctx.putImageData(pixels,0,0);
    },anisotropy);
}

function contact(kit) {
    const texture=paint(128,128,c=>{
        const gradient=c.createRadialGradient(64,64,0,64,64,64);
        gradient.addColorStop(0,'#fff');gradient.addColorStop(.38,'#ffffffae');
        gradient.addColorStop(1,'#ffffff00');c.fillStyle=gradient;c.fillRect(0,0,128,128);
    });
    const mat=new T.MeshBasicMaterial({map:texture,transparent:true,opacity:.6,depthWrite:false,color:0x1b2a42});
    const plane=new T.PlaneGeometry().rotateX(-Math.PI/2);
    return (x,z,w,d,y=.014)=>kit.instance(plane,mat,0xffffff,x,y,z,w,1,d,0,false,false);
}

function surfaces(kit,shade,aniso,load) {
    const {box,matte,instance}=kit;
    const lawn=new T.MeshLambertMaterial({color:0x81994d});
    const floor=new T.PlaneGeometry().rotateX(-Math.PI/2);
    instance(floor,lawn,0xffffff,0,-.045,0,400,1,400,0,false);
    load('./assets/flight/grass-color.jpg',map=>{
        map.wrapS=map.wrapT=T.RepeatWrapping;
        map.repeat.set(31,31);map.anisotropy=Math.min(aniso,4);
        lawn.map=map;lawn.color.set(0xdce6c9);lawn.needsUpdate=true;
    });
    box(0,-.085,5.33,32.08,.127,25.74,0x7c8282,0,matte,false);
    const top=new T.MeshLambertMaterial({map:apronTexture(aniso)});
    instance(floor,top,0xffffff,0,.001,5.33,32,1,25.66,0,false);
    // Perimeter service road and a separate lane to the control centre.
    for(const s of [-1,1]) {
        box(s*21,-.028,0,6,.06,94,0x525d67,0,matte,false);
        for(const dx of [-2.6,2.6])box(s*21+dx,.011,0,.09,.01,94,chalk,0,matte,false);
        for(let i=-8;i<9;i++)box(s*21,.012,i*5,.11,.01,2.6,0xffcc5a,0,matte,false);
        for(let i=0;i<8;i++)box(s*(18.45+i*.72),.018,10,.36,.007,3,chalk,0,matte,false);
    }
    box(0,-.04,23,48,.092,6,0x525d67,0,matte,false);
    for(let i=-3;i<=3;i++)box(i*5,.02,23,2.6,.01,.1,0xffcc5a,0,matte,false);
    const cone=new T.CylinderGeometry(.038,.187,.6,16);
    const tape=new T.CylinderGeometry(.085,.122,.143,16);
    function marker(x,z) {
        box(x,.032,z,.46,.06,.46,navy);
        instance(cone,matte,orange,x,.35,z,1,1,1);
        instance(tape,matte,chalk,x,.4,z,1,1,1);
        shade(x,z,.85,.85);shade(x-.17,z-.095,1.12,.68);
    }
    for(const x of [-13.5,13.5])marker(x,-6.8);
    for(const s of [-1,1])for(const z of [0,8,16])marker(15*s,z);
}

function label(text,bg='#12364b') {
    return new T.MeshBasicMaterial({map:paint(1024,128,(c,w,h)=>{
        c.fillStyle=bg;c.fillRect(0,0,w,h);
        c.fillStyle='#ff8a36';c.fillRect(0,0,16,h);
        c.fillStyle='white';c.font='bold 74px "Microsoft YaHei", sans-serif';
        c.textAlign='center';c.textBaseline='middle';c.fillText(text,w*.51,68,w-45);
    })});
}


function centre({box,panel,rod},shade) {
    const x=-28,z=-25;
    // Sunlit cladding, inset hangar bay and the adjacent classroom wing.
    box(x,.055,z,24,.19,18,0xb5b6b8);
    box(x,4.52,z-6,22,9.2,1,slate);
    box(x,9.58,z,22.2,.27,13,chalk);
    box(x,9.64,z,22.5,.11,13.25,steel);
    box(x,8,z+6.02,22,3,.84,chalk);
    box(x,8.46,z+6.08,22,.64,.86,teal);
    box(x,6.63,z+6.02,20,.22,.9,navy);
    for(const side of [-1,1]) {
        box(x+side*10.4,4.8,z,1.21,9.5,12.92,chalk);
        box(x+side*10.51,8.46,z,1.13,.64,12.99,teal);
        for(let j=-3;j<=3;j++)box(x+side*11.02,4.46,z+j*1.96,.015,8.8,.024,0xc4c1ba);
        const gx=x+side*8.32;
        box(gx,3.38,z+5.77,3.15,6.56,.22,navy);
        for(let j=0;j<5;j++)for(let i=0;i<2;i++)
            box(gx-.74+i*1.48,1.12+j*1.21,z+5.89,1.41,1.14,.06,0x4b758d);
        box(gx,.32,z+5.81,3.15,.61,.28,chalk);
    }
    for(let i=0;i<10;i++) {
        box(x-9+i*2,4.9,z-5.37,1.89,1.34,.17,0x86a7bc);
        box(x-9+i*2,2.1,z-5.37,1.88,3.88,.19,0x667486);
    }
    for(let j=-4;j<5;j+=3) {
        for(let i=-3;i<=3;i++) {
            rod([x+i*3,6.45,z+j],[x+i*3+1.52,7.4,z+j],.067,steel);
            rod([x+i*3,6.45,z+j],[x+i*3-1.52,7.4,z+j],.067,steel);
        }
        box(x,6.5,z+j,21,.14,.19,navy);
        for(const a of [-5,0,5])box(x+a,6.36,z+j,2.48,.06,.18,0xffedd8);
    }
    box(x,1.23,z-3,5,2.18,1.5,0x354554);
    box(x+.2,1.88,z-2.22,4.48,.4,.1,orange);
    panel(x,8.5,z+6.53,8.8,.86,label('天穹卫界  ·  实训中心','#0a6771'));
    shade(x,z,32,22,.158);

    for (const [cx,cz,w] of [[-22,-39,22],[32,-28,15]]) {
        box(cx,2.81,cz,w,5.6,8,chalk);
        box(cx,5.66,cz,w+.18,.22,8.33,0xe7e6de);
        box(cx,5.84,cz,w+.2,.066,8.44,steel);
        for(let i=0;i<8;i++) {
            box(cx+(i-3.5)*(w-2)/8,2.53,cz,(w-2)/8-.16,3.6,8.1,0x415c6f);
            box(cx+(i-3.5)*(w-2)/8,3.78,cz,(w-2)/8-.14,.08,8.17,steel);
        }
        for(let i=-2;i<=2;i++)box(cx,2.65,cz+i*1.23,w+.08,3.9,1.14,0x486d86);
        shade(cx,cz,w+7,16);
    }
}

function tower({box,panel,rod,instance,matte},shade) {
    const x=28,z=-34;
    const drum=(y,top,bottom,h,tint,n=8)=>{
        const geo=new T.CylinderGeometry(top,bottom,h,n);
        instance(geo,matte,tint,x,y,z,1,1,1,Math.PI/n);
    };
    drum(.09,6,6,.21,0x9da4a3);
    drum(5.5,2.35,3.13,11,chalk);
    drum(1.18,3.08,3.17,2.2,navy);
    drum(8.15,2.62,2.76,.18,0xadb8c4);
    drum(9.44,3.26,2.52,1.02,chalk);
    drum(10.36,4.35,3.12,.92,slate);
    drum(10.98,4.5,4.5,.45,chalk);
    drum(11.26,4.52,4.52,.15,steel);
    drum(11.76,3.07,3,.89,navy);
    drum(13.19,3.57,3.03,2.18,0x387398);
    drum(14.39,3.86,3.85,.25,navy);
    drum(14.69,4,4,.35,chalk);
    drum(15.08,2.33,3.77,.48,slate);
    drum(15.48,1.45,1.45,.42,chalk);
    for(let i=0;i<8;i++) {
        const angle=(i+.5)*tau/8;
        const point=(a,r,h)=>[x+Math.sin(a)*r,h,z+Math.cos(a)*r];
        rod(point(angle,3.03,12),point(angle,3.64,14.4),.108,navy);
        rod(point(angle,4.34,11.2),point(angle,4.34,12.35),.044,steel);
        for(const h of [11.8,12.32])rod(point(angle,4.34,h),point(angle+tau/8,4.34,h),.035,steel);
        if(i%2===0)rod(point(angle,3.16,.2),point(angle,2.42,9),.12,steel);
    }
    box(x,4.65,z+2.61,1.4,4.2,.31,slate);
    for(let i=0;i<4;i++)box(x,3.15+i,z+2.8,1.21,.75,.08,0x5995b5);
    panel(x,8.11,z+2.56,2.09,.38,label('TWR   01','#036767'));
    rod([x,15,z],[x,18.6,z],.071,steel);
    rod([x-1.5,15,z+.3],[x-1.5,16.72,z+.3],.045,steel);
    rod([x,18.46,z],[x,18.74,z],.102,0xf63216);
    shade(x,z,13,13,.205);
}

function boundaries(kit,shade) {
    const {box,rod,panel}=kit;
    // Waist-height rail on the service side and a chain-link perimeter.
    for(const s of [-1,1]) {
        const x=s*16.6;
        for(let i=0;i<=6;i++) {
            const z=-6+4*i;
            rod([x,0,z],[x,1.08,z],.053,steel);
            rod([x,.85,z],[x,1.09,z],.055,orange);
            shade(x,z,.9,.7);
        }
        for(const y of [.42,1.04])rod([x,y,-6],[x,y,18],.042,steel);
    }
    const net=new T.MeshBasicMaterial({map:paint(384,128,(ctx,w,h)=>{
        ctx.strokeStyle='#516371';ctx.lineWidth=1.8;ctx.beginPath();
        for(let x=-h;x<w+h;x+=16){
            ctx.moveTo(x,0);ctx.lineTo(x+h,h);ctx.moveTo(x,h);ctx.lineTo(x+h,0);
        }
        ctx.stroke();
    }),side:T.DoubleSide,transparent:true,opacity:.64,depthWrite:false,forceSinglePass:true});
    for(const s of [-1,1]) {
        for(let i=-6;i<6;i++) {
            const p=i*6+3;
            panel(s*36,1.15,p,6,2,net,Math.PI/2);
            panel(p,1.15,s*36,6,2,net);
            box(s*36,1.12,p-3,.11,2.24,.11,slate);
            box(p-3,1.12,s*36,.11,2.24,.11,slate);
        }
        for(const y of [.16,2.16]) {
            box(s*36,y,0,.09,.09,72,steel);
            box(0,y,s*36,72,.09,.09,steel);
        }
        for(const z of [-24,-4,19]) {
            const x=25*s;
            rod([x,0,z],[x,6.7,z],.078,steel);
            rod([x,6.68,z],[x-1.65*s,7,z],.061,steel);
            box(x-1.89*s,7,z,1.32,.18,.54,slate);
            box(x-1.91*s,6.9,z,1.25,.05,.5,chalk);
        }
    }
    // Orange wind sock, animated at its pivot, remains outside the observation corridor.
    const x=6.1,z=-34.2;
    rod([x,0,z],[x,6.34,z],.067,steel);
    for(let i=0;i<3;i++)rod([x,3.4+i,z],[x,3.9+i,z],.073,orange);
    const sock=new T.Group();
    sock.position.set(x,6.11,z);kit.scene.add(sock);
    const orangeCloth=new T.MeshLambertMaterial({color:orange,side:T.DoubleSide});
    const whiteCloth=new T.MeshLambertMaterial({color:chalk,side:T.DoubleSide});
    for(let i=0;i<5;i++) {
        const piece=new T.Mesh(new T.CylinderGeometry(.39-.042*i,.432-.042*i,.65,12,1,true),i%2?whiteCloth:orangeCloth);
        piece.rotation.z=-Math.PI/2;piece.position.x=.39+i*.64;
        sock.add(piece);
    }
    return t=>{sock.rotation.set(0,.2+.15*Math.cos(1.23*t),-.17+.042*Math.sin(3.5*t),'YXZ');};
}

function groves(kit,shade,load) {
    const rand=seeded(100);
    const {instance}=kit;
    const crowns=[treeGeometry(false),treeGeometry(true)];
    const trunk=new T.MeshBasicMaterial({vertexColors:true});
    const twigs=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,alphaTest:.34});
    twigs.visible=false;
    load('./assets/flight/tree-canopy.png',map=>{
        twigs.map=map;twigs.visible=true;twigs.needsUpdate=true;
    });
    function tree(x,z,h) {
        const {core,foliage}=crowns[+(rand()<.15)];
        const yaw=tau*rand();
        const tint=[0xfffdd6,0xe3f4cc,0xedfdfe,0xf9f7b5][Math.floor(rand()*4)];
        instance(core,trunk,tint,x,0,z,h,h,h,yaw,false,false);
        if (Math.abs(x)<56 && Math.abs(z)<56) {
            instance(foliage,twigs,tint,x,0,z,h,h,h,yaw,false,false);
            shade(x,z,9*h,7*h);shade(x-2*h,z-1.8*h,10*h,8*h);
        }
    }
    for(let i=0;i<164;i++) {
        const a=tau*i/164;
        const r=49+rand()*29;
        tree(r*Math.cos(a),r*Math.sin(a),.78+rand()*.94);
    }
    for(const s of [-1,1]) {
        for(let i=0;i<9;i++)tree(i*3.9*s+rand(),31+rand()*2,.67+rand()*.56);
        for(let i=0;i<7;i++)tree(s*(28+rand()*2),-15+7*i,.8+rand()*.42);
        tree(s*17.2,-6,1.1);
        tree(s*17.2,9,1.32);
        tree(s*17.2,16,1.41);
        tree(s*17.2,-13,.76);
    }
    for(let i=-3;i<=5;i++)tree(i*4.1+rand()*2,-38-rand()*6,.7+rand()*.52);
}

// All trees, walls and devices are outside the painted walking area.
export function buildGrounds(scene,renderer) {
    const previous={background:scene.background,fog:scene.fog};
    const root=new T.Group();
    root.name='Guard training field';
    scene.add(root);
    scene.background=new T.Color(0xc6e1f6);
    scene.fog=new T.Fog(0xc3daf2,19,123);
    const sun=new T.DirectionalLight(0xffedcf,2.45);
    sun.position.set(.73,1,.4);
    root.add(sun,new T.HemisphereLight(0xeaf5ff,0xc1afa2,1.86));

    let disposed=false;
    const textures=new T.TextureLoader();
    function load(url,apply) {
        textures.load(url,map=>{
            if(disposed)return map.dispose();
            map.colorSpace=T.SRGBColorSpace;
            apply(map);
        },undefined,()=>{ /* Solid lawn and foliage remain usable offline. */ });
    }
    const kit=fieldKit(root,[],{});
    const shade=contact(kit);
    skyDome(root,()=>!disposed);
    ridges(root,seeded(76));
    surfaces(kit,shade,Math.min(8,renderer.capabilities.getMaxAnisotropy()),load);
    centre(kit,shade);
    tower(kit,shade);
    const animate=boundaries(kit,shade);
    groves(kit,shade,load);
    kit.flush();

    return {
        move(x,z,dx,dz) {
            return {x:T.MathUtils.clamp(x+dx,-14,14),z:T.MathUtils.clamp(z+dz,-6,17)};
        },
        update(t) { if(!disposed)animate(t); },
        dispose() {
            if(disposed)return;
            disposed=true;
            scene.remove(root);
            scene.background=previous.background;scene.fog=previous.fog;
            const materials=new Set(),geometries=new Set();
            root.traverse(node=>{
                if(node.isInstancedMesh)node.dispose();
                if(node.material)materials.add(node.material);
                if(node.geometry)geometries.add(node.geometry);
            });
            for(const m of materials) {
                m.map?.dispose();m.uniforms?.photo?.value?.dispose();m.dispose();
            }
            for(const g of geometries)g.dispose();
            root.clear();
        }
    };
}
