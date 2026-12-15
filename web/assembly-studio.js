import * as T from 'three';
import {OrbitControls} from 'three/addons/OrbitControls.js';
import {buildAircraft} from './assembly-model.js';

const V=(...xyz)=>new T.Vector3(...xyz), pi=Math.PI;
function painted(w,h,draw){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    draw(c.getContext('2d'),w,h);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map;
}
function studioLight(scene){
    const map=painted(512,256,(ctx,w,h)=>{
        const g=ctx.createLinearGradient(0,0,0,h);
        for(const [at,c] of [[0,'#eaf1ff'],[.35,'#9aa6b9'],[.53,'#374454'],[.6,'#77818c'],[1,'#c4cfdb']])g.addColorStop(at,c);
        ctx.fillStyle=g;ctx.fillRect(0,0,w,h);ctx.fillStyle='#ffffff';
        for(const [x,y,a,b] of [[24,24,84,89],[121,36,8,117],[226,58,119,43],[368,0,86,76],[479,62,13,98]])ctx.fillRect(x,y,a,b);
    });
    map.mapping=T.EquirectangularReflectionMapping;scene.environment=map;scene.environmentIntensity=.72;
    scene.add(new T.HemisphereLight(0xf3f7ff,0xbac3c9,1.08));
    const key=new T.DirectionalLight(0xfffaf1,2.16);key.position.set(-4,8,4.3);scene.add(key);
    const rim=new T.DirectionalLight(0xe4f6ff,2.69);rim.position.set(2,3,-5);scene.add(rim);
    const fill=new T.DirectionalLight(0xf4faff,.49);fill.position.set(7,2,5);scene.add(fill);
}

function table(scene,root,parts,renderer){
    const ground=-1.103;
    function floor(map,size,y,alpha=1){
        const m=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false,opacity:alpha});
        const plane=new T.Mesh(new T.PlaneGeometry(size,size),m);
        plane.rotation.x=-pi/2;plane.position.y=y;scene.add(plane);return plane;
    }
    const datum=painted(2048,2048,(ctx,w,h)=>{
        ctx.translate(w/2,h/2);
        const line=(x,y,u,v)=>{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();};
        const arc=(r,start=0,end=pi*2)=>{ctx.beginPath();ctx.arc(0,0,r,start,end);ctx.stroke();};
        ctx.strokeStyle='#52758020';ctx.lineWidth=1.25;
        for(let i=-16;i<=16;i++){
            line(i*64,-1024,i*64,1024);line(-1024,i*64,1024,i*64);
            for(let j=-16;j<=16;j++){
                line(i*64-3,j*64,i*64+3,j*64);line(i*64,j*64-3,i*64,j*64+3);
            }
        }
        ctx.strokeStyle='#59777f50';ctx.lineWidth=1.7;arc(517);arc(559);
        ctx.strokeStyle='#ffffffb8';ctx.lineWidth=3;arc(513);
        for(let i=0;i<180;i++){
            ctx.rotate(pi/90);ctx.lineWidth=i%15?1.5:3;ctx.strokeStyle=i%15?'#65828769':'#4f797bc0';
            line(525,0,i%15?534:549,0);
        }
        for(let i=0;i<4;i++){
            ctx.rotate(pi/2);ctx.lineWidth=5;ctx.strokeStyle='#1c938990';arc(559,-.081,.081);
            ctx.fillStyle='#1e897f9e';ctx.beginPath();ctx.moveTo(566,0);ctx.lineTo(584,8);ctx.lineTo(584,-8);ctx.fill();
            ctx.strokeStyle='#49657750';ctx.lineWidth=1.6;line(596,0,815,0);
        }
        const mask=ctx.createRadialGradient(0,0,543,0,0,1021);
        mask.addColorStop(0,'white');mask.addColorStop(1,'transparent');ctx.globalCompositeOperation='destination-in';
        ctx.fillStyle=mask;ctx.fillRect(-1024,-1024,2048,2048);
    });
    datum.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    const grid=floor(datum,16,ground);grid.renderOrder=-4;
    const shade=painted(128,128,ctx=>{
        const grad=ctx.createRadialGradient(64,64,0,64,64,64);
        grad.addColorStop(0,'#182734f8');grad.addColorStop(.35,'#203849a0');grad.addColorStop(.8,'#2b465323');grad.addColorStop(1,'#2b465300');
        ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
    });
    function pool(x,z,w,d,opacity){
        const o=floor(shade,1,ground+.003,opacity);o.position.set(x,ground+.003,z);
        o.scale.set(w,d,1);o.renderOrder=-3;return o;
    }
    pool(.1,.086,4.4,5.43,.25);pool(.04,.14,2.59,4.24,.26);
    const contacts=parts.filter(p=>p.id==='arm2'||p.id==='arm3').map(p=>({p,foot:pool(0,0,.856,.823,.58)}));
    // Render a small overhead silhouette, then convolve in two passes. No CPU pixel readback.
    const size=512, target=()=>new T.WebGLRenderTarget(size,size,{depthBuffer:false});
    const a=target(),b=target(),cast=new T.OrthographicCamera(-8,8,8,-8,.1,32);
    cast.position.set(0,10,0);cast.up.set(0,0,-1);cast.lookAt(0,0,0);
    const shadeScene=new T.Scene(),blurScene=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
    shadeScene.overrideMaterial=new T.MeshBasicMaterial({color:0xffffff});
    const blur=new T.ShaderMaterial({uniforms:{tex:{value:null},stepDir:{value:new T.Vector2()}},
        vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:`varying vec2 v;uniform sampler2D tex;uniform vec2 stepDir;
        void main(){float s=0.;float total=0.;for(int i=-7;i<=7;i++){float f=float(i);float k=exp(-f*f/21.);
          s+=texture2D(tex,v+stepDir*f).a*k;total+=k;}gl_FragColor=vec4(0.,0.,0.,s/total);}`});
    blurScene.add(new T.Mesh(new T.PlaneGeometry(2,2),blur));
    const shadow=floor(a.texture,16,ground+.005,.226);shadow.position.set(.175,ground+.005,-.128);shadow.renderOrder=-2;
    return ()=>{
        for(const {p,foot} of contacts){
            const origin=p.group.position;foot.position.x=origin.x+Math.sign(p.home.x)*2.181;foot.position.z=origin.z+1.552;
            foot.material.opacity=Math.max(0,.61-(origin.y-p.home.y)*1.84);
        }
        shadeScene.add(root);renderer.setRenderTarget(a);renderer.render(shadeScene,cast);scene.add(root);
        blur.uniforms.tex.value=a.texture;blur.uniforms.stepDir.value.set(.003,0);
        renderer.setRenderTarget(b);renderer.render(blurScene,ortho);
        blur.uniforms.tex.value=b.texture;blur.uniforms.stepDir.value.set(0,.003);
        renderer.setRenderTarget(a);renderer.render(blurScene,ortho);renderer.setRenderTarget(null);
    };
}

// Use actual mesh samples rather than rectangular AABBs: the long diagonal blades would otherwise waste most of the view.
function samples(p) {
    const list=[];
    for(const mesh of p.group.children){
        const vertices=mesh.geometry.getAttribute('position');
        for(let k=0;k<vertices.count;k+=Math.max(1,Math.floor(vertices.count/155)))list.push(V().fromBufferAttribute(vertices,k));
    }
    return list;
}
function thumbnails(parts,scene,renderer){
    const s=new T.Scene();s.environment=scene.environment;s.environmentIntensity=scene.environmentIntensity;
    for(const o of scene.children)if(o.isLight)s.add(o.clone());
    const camera=new T.OrthographicCamera(-1,1,.67,-.67,.01,80);
    renderer.setSize(252,168,false);
    for(const p of parts){
        const clone=p.group.clone();clone.position.set(0,0,0);s.add(clone);
        if(p.id.startsWith('arm'))clone.rotation.y=Math.sign(p.grip.x)*(.99-Math.atan2(Math.abs(p.grip.x),p.grip.z));
        if(p.id.startsWith('prop')){
            const tip=p.samples.reduce((far,v)=>v.lengthSq()>far.lengthSq()?v:far);
            clone.rotation.y=(p.id==='prop0'||p.id==='prop3'?-1:1)-Math.atan2(tip.x,tip.z);
        }
        const front=p.id==='battery'?-1:1,flat=p.id.startsWith('arm')||p.id.startsWith('prop');
        camera.position.set(flat?-.8:6,p.id==='board'?12:flat?6:6.3,front*10);
        camera.lookAt(0,0,0);camera.updateMatrixWorld();clone.updateMatrixWorld();
        const points=p.samples.map(v=>v.clone().applyMatrix4(clone.matrixWorld).applyMatrix4(camera.matrixWorldInverse));
        const bounds=new T.Box3().setFromPoints(points),center=bounds.getCenter(V()),size=bounds.getSize(V());
        const r=Math.max(size.x*.56,size.y*.84);
        camera.left=center.x-r;camera.right=center.x+r;camera.top=center.y+r*2/3;camera.bottom=center.y-r*2/3;
        camera.updateProjectionMatrix();renderer.render(s,camera);p.thumbnail=renderer.domElement.toDataURL();s.remove(clone);
    }
}

export function createStudio(host){
    const scene=new T.Scene(),renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.005;
    const {root,parts,base}=buildAircraft();scene.add(root);studioLight(scene);
    for(const p of parts)p.samples=samples(p);
    thumbnails(parts,scene,renderer);
    const shadow=table(scene,root,parts,renderer);
    const hologram=new T.MeshBasicMaterial({color:0x00ac96,transparent:true,opacity:.28,depthWrite:false});
    let preview=null;
    function socketPreview(p){
        if(preview)scene.remove(preview);
        preview=null;
        if(p){
            preview=p.group.clone();preview.position.copy(p.home);
            for(const obj of preview.children){obj.material=hologram;obj.renderOrder=1;}
            scene.add(preview);
        }
        invalidate();
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.85));host.append(renderer.domElement);
    const camera=new T.PerspectiveCamera(23,1,.1,130),controls=new OrbitControls(camera,renderer.domElement);
    controls.enableDamping=true;controls.dampingFactor=.14;controls.enablePan=false;
    controls.minDistance=5;controls.maxDistance=60;controls.maxPolarAngle=pi*.49;
    const angles={perspective:[.505,.52,1],top:[0,1,.001],front:[0,.126,1]};
    let dirty=true,moved=true,auto=true,current='perspective',goal;
    const focus=V(),viewDir=V(),axisX=V(),axisY=V(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const invalidate=(geometry=false)=>{dirty=true;if(geometry)moved=true;};
    controls.addEventListener('change',()=>invalidate());
    controls.addEventListener('start',()=>{auto=false;goal=null;});
    function fit(amount=0,instant=false){
        if(!auto||!host.clientWidth||!host.clientHeight)return;
        viewDir.set(...angles[current]).normalize();axisX.crossVectors(camera.up,viewDir).normalize();axisY.crossVectors(viewDir,axisX);
        const vert=Math.tan(camera.fov*pi/360),hor=vert*camera.aspect;
        const padX=host.clientWidth<590?.88:Math.min(.824,1-134/host.clientWidth);
        const padY=Math.min(.79,Math.max(.58,1-133/host.clientHeight));
        let left=-Infinity,right=-Infinity,up=-Infinity,down=-Infinity;
        for(const p of parts){
            const offset=p.home.clone().lerp(p.exploded,p.detached?1:amount),pt=V();
            for(const sample of p.samples){
                pt.copy(sample).add(offset);
                const x=pt.dot(axisX),y=pt.dot(axisY),z=pt.dot(viewDir);
                left=Math.max(left,z-x/(hor*padX));right=Math.max(right,z+x/(hor*padX));
                up=Math.max(up,z+y/(vert*padY));down=Math.max(down,z-y/(vert*padY));
            }
        }
        const dist=Math.max((left+right)/2,(up+down)/2,5.4);
        focus.copy(axisX).multiplyScalar((right-left)*hor*padX/2).addScaledVector(axisY,(up-down)*vert*padY/2);
        goal={target:focus.clone(),eye:viewDir.clone().multiplyScalar(dist).add(focus)};
        if(instant||reduced){camera.position.copy(goal.eye);controls.target.copy(goal.target);controls.update();goal=null;}
        invalidate();
    }
    function view(name,amount){
        auto=true;current=name;fit(amount,true);
        for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',b.dataset.view===current);
    }
    function zoom(k){
        auto=false;goal=null;camera.position.sub(controls.target).multiplyScalar(k).add(controls.target);controls.update();invalidate();
    }
    function prepare(dt,drag){
        if(!drag&&goal){
            const t=1-Math.exp(-dt*12);
            controls.target.lerp(goal.target,t);camera.position.lerp(goal.eye,t);
            if(camera.position.distanceToSquared(goal.eye)<.00001){camera.position.copy(goal.eye);controls.target.copy(goal.target);goal=null;}
        }
        if(!drag)controls.update();
        if(dirty){camera.updateMatrixWorld();root.updateMatrixWorld();}
    }
    function draw(){
        if(!dirty)return false;
        if(moved)shadow();renderer.render(scene,camera);dirty=false;moved=false;return true;
    }
    function resize(amount){
        if(!host.clientWidth||!host.clientHeight)return;
        renderer.setSize(host.clientWidth,host.clientHeight,false);camera.aspect=host.clientWidth/host.clientHeight;
        camera.updateProjectionMatrix();fit(amount,true);invalidate(true);
    }
    return {scene,renderer,camera,controls,root,base,parts,fit,view,resize,prepare,draw,invalidate,zoom,socketPreview};
}
