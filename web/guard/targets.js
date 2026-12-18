import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const PI=Math.PI;
const surface=()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.08});

// Cross sections along local Z: station, half-width, half-height, Y and X offsets.
function shell(rows,power=.58,sides=16) {
    const points=[],faces=[];
    const shape=n=>Math.sign(n)*Math.pow(Math.abs(n),power);
    rows.forEach(([z,w,h,y=0,x=0],i)=>{
        for(let j=0;j<sides;j++){
            const a=2*PI*j/sides;
            points.push(x+w*shape(Math.cos(a)),y+h*shape(Math.sin(a)),z);
            if (!i) continue;
            const l=(i-1)*sides+j,r=(i-1)*sides+(j+1)%sides;
            faces.push(l,r,l+sides,r,r+sides,l+sides);
        }
    });
    const last=(rows.length-1)*sides;
    for(let j=1;j<sides-1;j++)faces.push(0,j+1,j,last,last+j,last+j+1);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setIndex(faces);
    g.computeVertexNormals();
    return g;
}

// One draw call per independently moving part, including all its painted details.
function batch() {
    const shapes=[];
    function paint(geom,color,x=0,y=0,z=0){
        const rgb=new T.Color(color),count=geom.attributes.position.count;
        const colors=new Float32Array(count*3);
        for(let i=0;i<count;i++)rgb.toArray(colors,3*i);
        geom.setAttribute('color',new T.BufferAttribute(colors,3));
        geom.deleteAttribute('uv');
        shapes.push(geom.translate(x,y,z));
    }
    function post(color,x,y,z,r,h,top=r) {
        paint(new T.CylinderGeometry(top,r,h,16),color,x,y,z);
    }
    function rod(color,p,q,r,top=r) {
        const a=new T.Vector3(...p),b=new T.Vector3(...q);
        const v=b.clone().sub(a);
        const g=new T.CylinderGeometry(top,r,v.length(),10);
        g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()));
        paint(g,color,...a.lerp(b,.5).toArray());
    }
    function make(material){
        const mesh=new T.Mesh(mergeGeometries(shapes),material);
        shapes.forEach(g=>g.dispose());
        return mesh;
    }
    return {paint,post,rod,make};
}

function quad(root,kind) {
    const body=batch(),glass=batch(),lamps=batch(),blades=batch();
    const enamel=kind==='authorized'?0xdce4e8:0xc6cdd2;
    const coal=0x192632,rubber=0x09131c,alloy=0x697989,orange=0xfa6f20;
    const finish=surface();
    body.paint(shell([[-.28,.104,.055,.006],[-.24,.139,.085,.012],
        [.073,.168,.089,.009],[.16,.173,.068,.018],[.233,.148,.036,.036]]),coal);
    body.paint(shell([[-.287,.108,.029,.045],[-.246,.145,.053,.06],
        [-.174,.149,.06,.063],[.115,.174,.057,.053],[.215,.161,.044,.052],
        [.245,.133,.024,.053]]),enamel);
    body.paint(shell([[-.285,.107,.021],[-.26,.13,.038],[-.11,.144,.039]]),alloy);
    for(let i=-2;i<=2;i++)body.paint(new T.BoxGeometry(.011,.031,.009),rubber,i*.016,.047,.244);
    body.post(alloy,0,-.077,.138,.067,.077);
    for(const s of [-1,1]){
        body.rod(rubber,[s*.112,.054,.225],[s*.116,.054,.254],.036,.032);
        body.rod(0x335576,[s*.116,.054,.254],[s*.117,.054,.258],.02);
        body.rod(alloy,[s*.06,-.085,.135],[s*.089,-.134,.192],.019);
        body.rod(coal,[s*.04,-.135,.192],[s*.095,-.135,.192],.039);
        // Landing struts and rubber skids.
        for(const f of [-1,1]){
            body.rod(coal,[s*.113,-.042,f*.094],[s*.18,-.211,f*.147],.018,.013);
        }
        body.rod(rubber,[s*.18,-.214,-.177],[s*.18,-.214,.178],.016);
        body.rod(rubber,[s*.18,-.214,.176],[s*.18,-.19,.208],.016,.012);
    }
    // Suspended camera with concentric lens rings and front coating.
    glass.paint(shell([[-.068,.044,.037],[-.043,.073,.061],[.033,.073,.061],[.052,.064,.053]],.48),coal);
    for(const [r,z,color] of [[.051,.046,alloy],[.046,.055,rubber],[.034,.064,0x1d5167],[.024,.073,0x071923]]){
        glass.rod(color,[0,0,z],[0,0,z+.01],r);
    }
    glass.paint(new T.SphereGeometry(.007,8,6),0x85c4ff,-.01,.011,.083);
    const camera=glass.make(finish);
    camera.position.set(0,-.135,.193);
    root.add(camera);

    for(const turn of [0,PI]){
        blades.paint(shell([[.01,.013,.006],[.096,.03,.005,0,-.009],
            [.19,.025,.004,0,-.005],[.284,.017,.003,0,.016]],.88,8).rotateY(turn),rubber);
        blades.paint(shell([[.283,.017,.003,0,.016],[.31,.011,.003,.003,.024]],.88,8).rotateY(turn),orange);
    }
    const rotor=blades.make(surface());
    rotor.material.transparent=true;
    const blur=new T.Mesh(new T.CircleGeometry(.31,36).rotateX(-PI/2),
        new T.MeshBasicMaterial({color:0x101b25,transparent:true,depthWrite:false,side:T.DoubleSide}));
    const spins=[];
    for(const s of [-1,1])for(const f of [-1,1]){
        const x=.514*s,y=.012-.035*f,z=.345*f;
        const arm=q=>[s*.119+(x-s*.119)*q,y*q,f*.117+(z-f*.117)*q];
        body.rod(coal,arm(0),arm(.24),.061,.049);
        body.rod(enamel,arm(.21),arm(1),.048,.034);
        body.rod(orange,arm(.63),arm(.76),.042,.041);
        body.rod(coal,arm(.78),arm(.835),.041,.04);
        body.post(alloy,x,y-.016,z,.047,.091,.062);
        body.post(coal,x,y+.061,z,.062,.068,.055);
        body.post(orange,x,y+.046,z,.063,.013);
        body.post(rubber,x,y+.103,z,.031,.03,.022);
        lamps.post(s>0?0xff3a28:0x03ffbb,x,y-.065,z,.036,.026,.048);
        const prop=rotor.clone(),disc=blur.clone();
        prop.position.set(x,y+.121,z);
        prop.rotation.y=spins.length*1.36;
        disc.position.set(x,y+.119,z);
        root.add(prop,disc);
        spins.push({prop,dir:f*s});
    }
    const nav=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
    root.add(body.make(finish),lamps.make(nav));
    return (t,dt,speed)=>{
        // Slow the apparent rotation to keep the blades legible at mobile frame rates.
        for(const {prop,dir} of spins)prop.rotation.y+=dir*dt*speed*37;
        rotor.material.opacity=1-.48*speed;
        blur.material.opacity=.16*speed;
        camera.rotation.x=.2+.08*Math.sin(t*.95);
        nav.color.setScalar(t%1.6<.22?1.65:.36);
    };
}

function gull(root) {
    const white=0xeeeae0,slate=0x94a5b4,ink=0x252f40;
    const body=batch(),arm=batch(),tip=batch(),mat=surface();
    body.paint(shell([[-.211,.016,.012],[-.132,.05,.044],[-.05,.063,.063],
        [.039,.061,.06],[.112,.04,.035,.019],[.166,.023,.024,.029]],1),white);
    body.paint(shell([[-.294,.087,.006,.007],[-.178,.046,.012],[-.091,.036,.009]],.65),slate);
    body.paint(new T.SphereGeometry(.044,14,10),white,0,.04,.154);
    body.paint(shell([[.18,.019,.015,.033],[.237,.009,.009,.033],[.245,.003,.004,.027]],1,8),0xe49729);
    for(const s of [-1,1])body.paint(new T.SphereGeometry(.006,8,5),ink,.037*s,.049,.173);
    const bird=body.make(mat);
    root.add(bird);
    // The wrist lags the shoulder, and primary feathers spread toward the tip.
    const wing=rows=>shell(rows,.95,10).rotateY(PI/2);
    arm.paint(wing([[0,.083,.017],[.148,.1,.019,.035],[.284,.077,.013,.069,-.043],
        [.324,.072,.009,.065,-.049]]),slate);
    tip.paint(wing([[-.02,.074,.012],[.141,.071,.011,-.022,.051],
        [.244,.052,.007,-.037,.117],[.31,.032,.005,-.04,.163]]),slate);
    for(let i=0;i<5;i++){
        const offset=i*.022;
        tip.paint(wing([[.174,.024,.006,-.028,.027+offset],
            [.262,.022,.005,-.038,.081+offset],[.385-i*.027,.004,.002,-.038,.164+offset*.66]]),ink);
    }
    const upper=arm.make(mat),outer=tip.make(mat);
    upper.position.set(.016,.016,-.034);
    outer.position.set(.315,.065,.049);
    upper.add(outer);
    const left=upper.clone();
    left.scale.x=-1;
    left.position.x=-upper.position.x;
    bird.add(upper,left);
    return t=>{
        const phase=t*10;
        const amount=.08+.92*T.MathUtils.smoothstep(Math.sin(t*1.62),-.6,.25);
        upper.rotation.z=.04+.49*amount*Math.sin(phase);
        left.rotation.z=-upper.rotation.z;
        outer.rotation.z=.31*amount*Math.sin(phase-1.1);
        left.children[0].rotation.z=outer.rotation.z;
        bird.position.y=.02*amount*Math.sin(phase+PI);
    };
}

export function createTarget(kind) {
    const root=new T.Group();
    const animate=kind==='bird'?gull(root):quad(root,kind);
    function dispose(){
        const assets=new Set();
        root.traverse(node=>{
            if(node.isMesh){assets.add(node.geometry);assets.add(node.material);}
        });
        assets.forEach(asset=>asset.dispose());
        root.removeFromParent();
        root.clear();
    }
    return {root,update:(t,dt,speed=1)=>animate(t,dt,speed),dispose};
}
