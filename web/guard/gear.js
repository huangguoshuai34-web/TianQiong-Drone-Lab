import * as T from 'three';
import {mergeGeometries} from '../vendor/utils/BufferGeometryUtils.js';

// The handheld viewer has its own projection, independent of the world's zoom.
const TAU = Math.PI * 2;
const colors = ['#3ffaff','#65ffca','#ffc04c'];

// The sweep, instrument icons and meter are drawn on the physical display.
function display() {
    const canvas = document.createElement('canvas');
    canvas.width = 360;
    canvas.height = 408;
    const c = canvas.getContext('2d');
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.minFilter = T.LinearFilter;
    map.generateMipmaps = false;
    const bg = c.createLinearGradient(0,0,360,408);
    bg.addColorStop(0, '#134257');
    bg.addColorStop(.6, '#072c41');
    bg.addColorStop(1, '#011724');
    c.translate(180,177);

    function rect(x,y,w,h,color) {
        c.fillStyle=color;
        c.fillRect(x,y,w,h);
    }
    function path(points,color,width=3) {
        c.beginPath();
        for(const [x,y] of points) c.lineTo(x,y);
        c.strokeStyle=color;
        c.lineWidth=width;
        c.stroke();
    }
    function circle(r,color,width=2,start=0,end=TAU) {
        c.beginPath();
        c.arc(0,0,r,start,end);
        c.lineWidth=width;
        c.strokeStyle=color;
        c.stroke();
    }
    function icon(tool,verified) {
        const ink='#e8ffff';
        if(tool===0) {
            path([[-30,-16],[-30,-9],[-9,-3],[9,-3],[30,-9],[30,-16]],ink,6);
            path([[-24,18],[-15,0],[15,0],[24,18]],ink,4);
            for(const x of [-30,30]) rect(x-15,-18,30,4,ink);
            rect(-15,-10,30,17,ink);
            c.save(); c.translate(0,13); circle(7,ink,4); c.restore();
        } else if(tool===1) {
            path([[-35,-26],[35,-26],[35,26],[-35,26],[-35,-28]],ink,5);
            c.save(); c.translate(-14,-7); circle(6,ink,4); c.restore();
            path([[-25,14],[-24,9],[-19,6],[-10,6],[-5,9],[-4,14]],ink,4);
            for(let i=0;i<3;i++) rect(6,-13+i*10,i===2?14:20,4,ink);
        } else {
            path([[0,-37],[-31,-26],[-26,9],[-15,24],[0,34],[15,24],[26,9],[31,-26],[0,-37]],ink,5);
            if(verified) path([[-16,0],[-3,13],[18,-12]],ink,6);
            else { rect(-3,-16,6,21,ink); rect(-3,11,6,6,ink); }
        }
    }
    let previous;
    function draw(tool,t,progress,verified,active) {
        const stamp=[tool,Math.floor(t*15),Math.round(progress*100),verified,active].join('/');
        if(stamp===previous) return;
        previous=stamp;
        const color=colors[tool];
        rect(-180,-177,360,408,bg);
        for(let i=0; i<8; i++) {
            rect(-.7,-164,1.4,118,color+'60');
            c.rotate(TAU/8);
        }
        for(let i=0; i<72; i++) {
            rect(-1,-160,2,i%3?3:6,color+'95');
            c.rotate(TAU/72);
        }
        circle(161,color,2.5);
        circle(126,color+'68',1.5);
        circle(87,color+'67',1.5);
        c.save();
        c.rotate(t*1.65+.76);
        for(let i=0;i<32;i++) {
            c.globalAlpha=.57*(1-i/32);
            c.beginPath();
            c.moveTo(0,0); c.arc(0,0,159,-.017,.002); c.fillStyle=color; c.fill();
            c.rotate(-.016);
        }
        c.restore();
        for(let i=0; i<4; i++) {
            path([[-69,-48],[-69,-65],[-51,-65]],color,4);
            path([[-168,-150],[-168,-165],[-151,-165]],color,3);
            c.rotate(TAU/4);
        }
        icon(tool,verified);
        for(let i=0; i<75; i++) {
            const h=10+17*Math.pow(.5+.5*Math.sin(t*3+i*.17),2)+6*Math.cos(t*3.4-i*1.38);
            rect(-166+i*4.46,224-h,3,h,i/75<progress?'white':color+'bd');
        }
        if(progress>0) circle(151,'#ffffff',6,-Math.PI/2,TAU*progress-Math.PI/2);
        if(active) circle(171,color+'94',3);
        c.fillStyle='#ecfaff09';
        c.beginPath();
        c.moveTo(-180,-177); c.lineTo(120,-177); c.lineTo(-180,160); c.fill();
        map.needsUpdate=true;
    }
    return {draw,map};
}

// Six flat faces, rounded edges and smooth corners, all sharing one index buffer.
function softBox(w,h,d,r) {
    if (!r) return new T.BoxGeometry(w,h,d);
    const geo = new T.BoxGeometry(2,2,2,5,5,5);
    const {position,normal,uv} = geo.attributes;
    r = Math.min(r,w*.5,h*.5,d*.5);
    const p = new T.Vector3(), n = new T.Vector3(), face = new T.Vector3();
    const outward = x => Math.sign(x)*Math.max(Math.abs(x)-.201,0);
    for (let i=0; i<position.count; i++) {
        p.fromBufferAttribute(position,i);
        face.fromBufferAttribute(normal,i);
        n.set(outward(p.x),outward(p.y),outward(p.z)).normalize();
        p.set(Math.sign(p.x)*(w/2-r),Math.sign(p.y)*(h/2-r),Math.sign(p.z)*(d/2-r)).addScaledVector(n,r);
        position.setXYZ(i,p.x,p.y,p.z);
        normal.setXYZ(i,n.x,n.y,n.z);
        uv.setXY(i,.5+(face.x?p.z/d:p.x/w),.5+(face.y?p.z/d:p.y/h));
    }
    return geo;
}

// Keep the hand model cheap to draw by batching fixed parts by finish.
function model(scene) {
    const bucket = new Map();
    function fit(mat,geo,x,y,z,rx=0,ry=0,rz=0) {
        geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
        if(!bucket.has(mat)) bucket.set(mat,[]);
        bucket.get(mat).push(geo);
    }
    function box(mat,x,y,z,w,h,d,r=0,rx=0,ry=0,rz=0) {
        fit(mat,softBox(w,h,d,r),x,y,z,rx,ry,rz);
    }
    function disc(mat,x,y,z,r,d,rx=Math.PI/2,ry=0,rz=0) {
        fit(mat,new T.CylinderGeometry(r,r,d,r<.02?10:24),x,y,z,rx,ry,rz);
    }
    function oval(mat,x,y,z,a,b,c,rx=0,ry=0,rz=0) {
        fit(mat,new T.SphereGeometry(1,16,12).scale(a,b,c),x,y,z,rx,ry,rz);
    }
    function build() {
        const group = new T.Group();
        for(const [mat,items] of bucket) {
            const geometry = mergeGeometries(items);
            group.add(new T.Mesh(geometry,mat));
            for(const geo of items) geo.dispose();
        }
        bucket.clear();
        scene.add(group);
        return group;
    }
    // Clipped corners with a faceted chamfer on the front and rear.
    function armor(mat,x,y,z,w,h,d,cut,b) {
        const geometry=new T.BufferGeometry(), vertices=[], indices=[];
        function ring(inset,depth) {
            const a=w/2-inset, u=h/2-inset, k=cut-.58*inset;
            return [[a,u-k,depth],[a-k,u,depth],[-a+k,u,depth],[-a,u-k,depth],
                [-a,-u+k,depth],[-a+k,-u,depth],[a-k,-u,depth],[a,-u+k,depth]];
        }
        function face(points) {
            const offset=vertices.length/3;
            for(const p of points) vertices.push(...p);
            for(let i=2;i<points.length;i++) indices.push(offset,offset+i-1,offset+i);
        }
        const rows=[ring(b,-d/2),ring(0,-d/2+b),ring(0,d/2-b),ring(b,d/2)];
        face([...rows[0]].reverse());
        face(rows[3]);
        for(let row=1;row<rows.length;row++) {
            const low=rows[row-1], high=rows[row];
            for(let i=0;i<8;i++) {
                const j=(i+1)%8;
                face([low[i],low[j],high[j],high[i]]);
            }
        }
        geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
        geometry.setAttribute('uv',new T.BufferAttribute(new Float32Array(vertices.length/3*2),2));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();
        fit(mat,geometry,x,y,z);
    }
    return {fit,box,disc,oval,armor,build};
}

function woven() {
    const canvas = document.createElement('canvas');
    canvas.width=canvas.height=256;
    const c=canvas.getContext('2d');
    const cloth=c.createImageData(256,256);
    for(let y=0;y<256;y++) for(let x=0;x<256;x++) {
        const i=(x+y*256)*4;
        const p=TAU*(x+y)/4, q=TAU*(x-y)/8;
        const v=198+37*Math.cos(p)+17*Math.sin(q)+8*Math.sin(.78*x+2.3*y);
        cloth.data.set([v,v,v,255],i);
    }
    c.putImageData(cloth,0,0);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(2,1);
    return map;
}

export function createGear() {
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(32,16/9,.2,12);
    camera.position.z = 4.6;
    const rig = new T.Group();
    scene.add(rig);
    scene.add(new T.HemisphereLight(0xffffff,0xc0d1df,1.38));
    function light(color,intensity,x,y,z) {
        const lamp = new T.DirectionalLight(color,intensity);
        lamp.position.set(x,y,z);
        scene.add(lamp);
    }
    light(0xfff2d8,2.05,-3,6,3);
    light(0xc6eaff,2.2,4,2,-4);
    light(0xe2efff,.42,1,1,5);

    const {box,disc,fit,oval,armor,build} = model(rig);
    const finish = (color,roughness=.62,metalness=.05,map=null) =>
        new T.MeshStandardMaterial({color,roughness,metalness,map});
    const shell = finish(0x333844,.5,.15);
    const black = finish(0x101219);
    const edge = finish(0x222731,.52);
    const amber = finish(0xff7915,.46);
    const marker = new T.MeshBasicMaterial({color:0xfff6d5,toneMapped:false});
    const led = new T.MeshBasicMaterial({color:0x59f4dd,toneMapped:false});
    const screen = display();
    const glass = new T.MeshBasicMaterial({map:screen.map,toneMapped:false});
    const weave = woven();
    const textile = finish(0x37538b,.97,.01,weave);
    const glove = finish(0x363a4d,.90,.01,weave);


    const nickel = finish(0x5b616b,.38,.35);
    const trim = finish(0x16191e,.54);
    const navy = finish(0x29385e,.93,.01,weave);
    const grip = finish(0x515367,.92,.01,weave);

    // Rugged field terminal. Orange polymer inlays in the rubber side rails.
    armor(black,0,0,-.023,.653,.998,.215,.081,.026);
    armor(edge,0,0,.043,.629,.965,.126,.077,.024);
    armor(shell,0,.134,.076,.617,.703,.094,.068,.028);
    armor(trim,0,.125,.115,.537,.608,.057,.048,.014);
    armor(black,0,.125,.136,.506,.571,.037,.035,.011);
    fit(glass,new T.PlaneGeometry(.467,.528),0,.125,.156);
    for(const s of [-1,1]) {
        for(const y of [.305,-.082,-.327]) {
            const end=y<-.3, insert=(s<0&&y>-.3&&y<0)||(s>0&&end)?edge:amber;
            armor(black,s*.307,y,-.005,.107,.238,.222,.045,.017);
            armor(insert,s*.33,y,.012,.062,.153,.214,.016,.007);
            for(let i=0;i<5;i++) {
                box(end?edge:trim,s*.361,y+.048-i*.024,-.002,.002,.008,.106,0,-.34*s);
                box(end?edge:trim,s*.33,y+.048-i*.024,.12,.034,.005,.002,0,0,0,.25*s);
            }
        }
        for(const y of [.438,-.42]) {
            disc(black,.228*s,y,.113,.014,.016);
            disc(nickel,.228*s,y,.122,.01,.006);
            box(black,.228*s,y,.126,.013,.003,.002,0,0,0,.7*s);
        }
    }

    // Lower console, power key, navigation keys and charging cover.
    armor(shell,0,-.295,.082,.542,.29,.068,.062,.017);
    armor(black,0,-.288,.115,.483,.169,.033,.046,.008);
    armor(edge,0,-.288,.131,.467,.154,.02,.042,.006);
    armor(black,0,-.288,.142,.169,.122,.029,.025,.008);
    armor(amber,0,-.288,.161,.145,.094,.031,.016,.008);
    fit(marker,new T.TorusGeometry(.02,.0028,6,24,TAU-.87),0,-.288,.177,0,0,Math.PI/2+.435);
    box(marker,0,-.274,.177,.006,.027,.003);
    for(const s of [-1,1]) {
        armor(black,.152*s,-.288,.145,.114,.115,.027,.024,.006);
        armor(nickel,.152*s,-.288,.159,.093,.086,.025,.018,.008);
        fit(amber,new T.CylinderGeometry(.022,.022,.004,3),.152*s,-.288,.173,Math.PI/2,0,Math.PI*s/2);
    }
    armor(black,0,-.465,.084,.323,.103,.089,.028,.015);
    box(trim,0,-.463,.126,.18,.047,.02,.01);
    for(let i=0;i<3;i++) box(black,0,-.45-.012*i,.137,.142,.005,.004);
    // Sealed top keys.
    for(const x of [-.194,-.053]) {
        box(black,x,.472,.092,.124,.038,.073,.015);
        box(shell,x,.486,.09,.104,.029,.074,.012);
        for(let i=-2;i<=2;i++) box(edge,x+i*.016,.501,.091,.006,.005,.051);
    }
    // Short, rubber-coated upper stub and contrasting orange band.
    disc(black,-.157,.506,-.034,.06,.035,0);
    for(let i=0;i<4;i++) disc(edge,-.157,.527+i*.012,-.034,.049-i*.001,.009,0);
    disc(amber,-.157,.563,-.034,.048,.022,0);
    disc(trim,-.157,.6,-.034,.045,.052,0);
    disc(black,-.157,.631,-.034,.044,.009,0);
    disc(edge,-.157,.69,-.034,.043,.117,0);
    oval(edge,-.157,.747,-.034,.043,.023,.043);
    build();

    // Interchangeable optical, verification and simulator modules.
    const heads = [];
    const lens = finish(0x10324c,.16,.43);
    armor(black,.133,.486,-.012,.208,.133,.231,.045,.018);
    disc(edge,.133,.534,-.002,.092,.228);
    disc(shell,.133,.534,.083,.086,.073);
    disc(black,.133,.534,.114,.072,.023);
    disc(amber,.133,.534,.124,.059,.013);
    disc(black,.133,.534,.133,.052,.01);
    disc(nickel,.133,.534,.14,.043,.005);
    oval(lens,.133,.534,.14,.04,.04,.022);
    disc(led,.142,.545,.162,.006,.003);
    disc(marker,.15,.551,.16,.0035,.003);
    heads.push(build());
    armor(black,.1,.511,-.016,.273,.121,.192,.035,.013);
    armor(shell,.1,.516,.076,.244,.098,.032,.03,.009);
    box(black,.1,.515,.095,.184,.046,.013,.006);
    for(let i=-4;i<=4;i++) box(led,.1+i*.019,.515,.104,.009,.028,.004);
    heads.push(build());
    armor(black,.1,.506,-.03,.276,.104,.209,.033,.012);
    armor(amber,.1,.518,.071,.236,.091,.041,.028,.009);
    for(let i=-1;i<=1;i++) box(black,.1+.039*i,.52,.094,.017,.048,.005,0,0,0,-.36);
    heads.push(build());

    // A right glove: the curled fingertips wrap around the left edge, while the
    // thumb rests over the right shoulder. Fabric and rubber pads are separate.
    oval(glove,.17,-.208,-.238,.421,.329,.165,.33,.2,-.2);
    oval(glove,.353,-.309,-.133,.248,.356,.178,-.22,.04,.55);
    oval(glove,.406,-.357,-.077,.232,.331,.167,-.17,.1,.5);
    for(let i=0;i<3;i++) {
        const x=-.354+.018*i, y=-.038-i*.153, s=1-.055*i;
        oval(glove,x+.166,y+.035,-.164,.238,.072*s,.086,0,.2,.21);
        oval(glove,x,y,-.048,.106*s,.081*s,.129*s,.18,-.08,.15);
        oval(grip,x-.038,y,.007,.06*s,.066*s,.078*s,.13,-.42,.16);
        oval(glove,x-.034,y,.019,.054*s,.06*s,.076*s,.13,-.42,.16);
    }
    box(glove,.473,-.105,-.006,.276,.568,.334,.129,-.224,0,.246);
    oval(glove,.461,-.072,.094,.133,.344,.137,-.088,0,.196);
    oval(glove,.404,.202,.142,.106,.174,.106,-.09,0,1.06);
    box(glove,.403,.211,.171,.159,.329,.151,.074,-.13,0,1.078);
    box(glove,.485,-.022,.132,.174,.446,.161,.08,-.1,0,.231);
    oval(glove,.439,.191,.161,.094,.144,.1,-.08,0,.885);
    // Raised stitched welt from thumb to wrist.
    const stitch=finish(0x76809a);
    const seam=new T.CatmullRomCurve3([
        [.299,.259,.246],[.39,.206,.254],[.47,.151,.263],
        [.49,.032,.229],[.506,-.126,.219],[.562,-.271,.198]
    ].map(p=>new T.Vector3(...p)));
    fit(grip,new T.TubeGeometry(seam,40,.004,5,false),0,0,0);
    for(let i=0;i<29;i++) {
        const p=seam.getPointAt(i/29), v=seam.getTangentAt(i/29);
        box(grip,p.x+.008,p.y+.001,p.z+.004,.012,.003,.003,0,0,0,Math.atan2(v.y,v.x));
    }
    // Segmented blue cuff, hook-and-loop patch, and topstitching.
    const angle=.845;
    oval(glove,.51,-.385,.023,.247,.301,.218,-.28,0,angle);
    disc(glove,.585,-.463,.051,.268,.124,-.27,0,angle);
    disc(textile,.63,-.504,.064,.292,.135,-.27,0,angle);
    oval(navy,.683,-.552,.088,.307,.095,.311,-.27,0,angle);
    box(textile,.595,-.466,.371,.297,.164,.05,.024,-.27,0,angle);
    box(glove,.591,-.466,.395,.238,.125,.027,.013,-.27,0,angle);
    for(const s of [-1,1]) for(let i=-6;i<=6;i++) {
        const u=.021*i, v=.07*s;
        box(stitch,.598+u*Math.cos(angle)-v*Math.sin(angle),-.47+u*Math.sin(angle)+v*Math.cos(angle),.399-v*.27,.011,.004,.003,0,0,0,angle);
    }
    oval(textile,1.047,-.878,.217,.366,.708,.363,-.29,0,angle);
    oval(textile,.934,-.825,.17,.358,.512,.358,-.29,0,angle-.01);
    oval(textile,.832,-.676,.13,.318,.225,.32,-.29,0,angle-.1);
    build();

    let lastAspect=0, walk=0, held=-1, shift=0, stride=0;
    function render(renderer,{aspect,tool,t,dt,moving,zoom,progress,verified,active}) {
        if(aspect!==lastAspect) {
            const small = Math.min(1,aspect/1.65);
            camera.setViewOffset(aspect,1,-.234*aspect,-.166-.04*(1-small),aspect,1);
            rig.scale.setScalar(small);
            lastAspect=aspect;
        }
        if(held===-1) held=tool;
        if(tool!==held && shift===0) shift=1;
        shift=Math.max(0,shift-dt*3.5);
        if(shift<=.5) held=tool;
        heads.forEach((head,index)=>head.visible=index===held);
        screen.draw(held,t,progress,verified,active);
        walk=T.MathUtils.damp(walk,moving?1:0,10,dt);
        stride+=dt*9*walk;
        const dip=Math.sin(shift*Math.PI);
        rig.position.set(.026*walk*Math.sin(stride),.009*Math.sin(t*2)+.018*walk*Math.sin(stride*2)-1.66*dip-1.92*zoom,0);
        rig.rotation.set(-.08-.49*dip-.25*zoom,.146+.028*walk*Math.cos(stride),.073+.009*Math.sin(t*1.6),'YXZ');
        if (zoom>.855) return;
        const autoClear=renderer.autoClear;
        try {
            renderer.autoClear=false;
            renderer.clearDepth();
            renderer.render(scene,camera);
        } finally { renderer.autoClear=autoClear; }
    }
    function dispose() {
        const materials=new Set();
        rig.traverse(object=>{
            if(!object.isMesh) return;
            object.geometry.dispose();
            materials.add(object.material);
        });
        materials.forEach(mat=>mat.dispose());
        screen.map.dispose();
        weave.dispose();
        scene.clear();
    }
    return {render,dispose};
}
