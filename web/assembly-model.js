import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const PI=Math.PI, vec=(...p)=>new T.Vector3(...p);
const finish=(color,metalness=.12,roughness=.42)=>new T.MeshStandardMaterial({color,metalness,roughness});
const porcelain=finish(0xbec4c9,.2,.34), satin=finish(0xa3abb4,.27,.38),
    edge=finish(0x848e98,.36,.35), gasket=finish(0x30373e,.25,.52),
    graphite=finish(0x222932,.32,.33), carbon=finish(0x373c42,.21,.42),
    black=finish(0x0a1016,.15,.36), steel=finish(0x79838e,.84,.23),
    silver=finish(0xdde3ea,.89,.17), copper=finish(0xb36332,.72,.31),
    orange=finish(0xff7624,.08,.33), gold=finish(0xeab567,.67,.36),
    circuit=finish(0x07594e), trace=finish(0x52a78b,.48), glass=finish(0x0e293c,.72,.105),
    coating=finish(0x224779,.65,.13), led=new T.MeshBasicMaterial({color:0x48ffbf,toneMapped:false});

function add(g,geometry,m,pos=[0,0,0],rotation=[0,0,0]) {
    const o=new T.Mesh(geometry,m);
    o.position.set(...pos);o.rotation.set(...rotation);g.add(o);return o;
}
function pivot(g,pos,rotation=[0,0,0]) {
    const o=new T.Group();o.position.set(...pos);o.rotation.set(...rotation);g.add(o);return o;
}
function drum(g,m,pos,r,h,top=r,segments=32) {
    return add(g,new T.CylinderGeometry(top,r,h,segments),m,pos);
}
function dome(g,m,pos,scale) {
    const o=add(g,new T.SphereGeometry(1,32,16),m,pos);o.scale.set(...scale);return o;
}
function screw(g,x,y,z,r=.039) {
    drum(g,black,[x,y,z],r,.012,r,14);
    drum(g,steel,[x,y+.006,z],r*.9,.011,r*.77,14);
    drum(g,black,[x,y+.013,z],r*.44,.003,r*.44,6);
}

// Closed superelliptic stations [length, half width, half height, y, x].
// Each ring has shared normals, so the shoulder and tapered arm highlights stay continuous.
function loft(g,m,sections,power=.55,steps=40) {
    const v=[],indices=[],signed=t=>Math.sign(t)*Math.pow(Math.abs(t),power);
    for(const [i,[z,w,h,y=0,x=0]] of sections.entries()) {
        for(let j=0;j<steps;j++) {
            const a=2*PI*j/steps;
            v.push(x+w*signed(Math.cos(a)),y+h*signed(Math.sin(a)),z);
            if(i){const p=(i-1)*steps+j,q=(i-1)*steps+(j+1)%steps;
                indices.push(p,q,p+steps,q,q+steps,p+steps);}
        }
    }
    const n=(sections.length-1)*steps;
    for(let i=1;i<steps-1;i++)indices.push(0,i+1,i,n,n+i,n+i+1);
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
    geo.setIndex(indices);geo.computeVertexNormals();return add(g,geo,m);
}
function block(g,m,pos,w,h,d,r=.02) {
    if(!r)return add(g,new T.BoxGeometry(w,h,d),m,pos);
    const x=w/2,y=h/2,z=d/2,b=Math.min(x*.6,y*.6,z*.9,r);
    const o=loft(g,m,[[-z,x-b,y-b],[-z+b*.3,x-b*.3,y-b*.3],[-z+b,x,y],
        [z-b,x,y],[z-b*.3,x-b*.3,y-b*.3],[z,x-b,y-b]],.34,20);
    o.position.set(...pos);return o;
}
function tube(g,m,r,pts) {
    const path=new T.CatmullRomCurve3(pts.map(p=>vec(...p)));
    return add(g,new T.TubeGeometry(path,16,r,6,false),m);
}
function mark(g,text,pos,w,h,rotation=[-PI/2,0,0],color='#eff3f6') {
    const c=document.createElement('canvas');c.width=512;c.height=96;
    const ctx=c.getContext('2d');ctx.font='bold 72px Arial';ctx.fillStyle=color;ctx.textAlign='center';
    ctx.fillText(text,256,75,504);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false});
    add(g,new T.PlaneGeometry(w,h),mat,pos,rotation);
}
// Batch only within a physical part, retaining a separate material for each finish.
function batch(group,id) {
    const buckets=new Map();group.updateMatrixWorld(true);
    group.traverse(o=>{
        if(!o.isMesh)return;
        const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry;
        geo.applyMatrix4(o.matrixWorld);
        if(!o.material.map)geo.deleteAttribute('uv');
        if(!buckets.has(o.material))buckets.set(o.material,[]);
        buckets.get(o.material).push(geo);
    });
    group.clear();
    for(const [mat,geos] of buckets) {
        const o=add(group,geos.length>1?mergeGeometries(geos):geos[0],mat);
        o.castShadow=!mat.map;o.receiveShadow=true;if(id)o.userData.part=id;
    }
}

function optics(g,pos,r) {
    const lens=pivot(g,pos,[PI/2,0,0]);
    for(const [rad,depth,y,m] of [[1,.23,0,black],[.93,.07,.126,steel],[.865,.065,.161,black],
        [.75,.045,.195,graphite],[.69,.03,.225,glass],[.56,.02,.245,coating],[.48,.03,.263,black]])
        drum(lens,m,[0,r*y,0],r*rad,r*depth,r*rad,48);
    dome(lens,glass,[0,r*.27,0],[r*.405,r*.17,r*.405]);
    dome(lens,silver,[-.205*r,.432*r,-.155*r],[r*.109,r*.022,r*.062]);
    dome(lens,coating,[.125*r,.428*r,.12*r],[r*.055,r*.022,r*.055]);
}

function fuselage(g) {
    loft(g,satin,[[-1.54,.52,.12,-.31],[-1.48,.62,.18,-.31],[-1.23,.73,.25,-.285],
        [-.89,.78,.32,-.25],[-.61,.8,.33,-.23],[.32,.825,.38,-.206],[.65,.88,.37,-.19],
        [.82,.88,.29,-.11],[1.02,.81,.19,-.01],[1.12,.67,.104,.014]],.52);
    block(g,gasket,[0,-.546,-.21],1.13,.116,1.83,.055);
    block(g,edge,[0,-.605,-.2],1.04,.04,1.23);
    block(g,graphite,[0,.054,-.8],1.43,.13,1.43,.03);
    for(const s of [-1,1]) {
        block(g,steel,[s*.648,.115,-.81],.065,.09,1.38);
        block(g,satin,[s*.725,.12,-.28],.1,.14,1.54);
        for(const z of [-.77,.72]) {
            drum(g,edge,[s*.86,-.024,z],.233,.45);
            drum(g,gasket,[s*.86,.118,z],.236,.056);
            block(g,satin,[s*.76,-.062,z],.433,.298,.46,.08);
            drum(g,satin,[s*.86,.179,z],.24,.095,.22);
            screw(g,s*.86,.23,z,.071);
        }
        for(let i=0;i<7;i++){
            const z=-.43+.108*i;
            block(g,gasket,[s*.812,-.175,z],.036,.193,.049,.009).rotation.x=-.33;
        }
        const belly=pivot(g,[s*.4,-.565,.403],[PI/2,0,0]);optics(belly,[0,0,.04],.127);
        tube(g,gasket,.036,[[s*.57,.16,.24],[s*.55,.21,.56],[s*.6,.219,.93],[s*.63,.058,1.05]]);
        tube(g,copper,.02,[[s*.66,.17,-.36],[s*.67,.225,-.04],[s*.603,.15,.16]]);
        for(const z of [.03,.91])drum(g,gold,[s*.54,.175,z],.051,.064);
    }
    block(g,graphite,[0,.099,1.108],1.146,.26,.265,.05);
    for(let i=-5;i<=5;i++)block(g,steel,[i*.083,.104,1.236],.028,.218,.04,.01);
    for(let i=-3;i<=3;i++)block(g,gold,[i*.094,.154,-.184],.061,.098,.132,0);
}

function battery(g) {
    loft(g,graphite,[[-.78,.566,.29],[-.69,.652,.332],[.63,.652,.332],[.7,.582,.29]],.31);
    loft(g,porcelain,[[-.855,.527,.192,.053],[-.838,.61,.26,.053],[-.785,.679,.344,.063],
        [-.684,.706,.36,.063],[-.615,.71,.359,.058]],.46);
    loft(g,satin,[[-.65,.65,.051,.323],[-.61,.694,.082,.331],[-.47,.7,.088,.323],
        [.42,.672,.09,.306],[.616,.648,.08,.29]],.46);
    block(g,gasket,[0,.111,-.86],.39,.155,.046,.022);
    for(let i=-1.5;i<2;i++)block(g,led,[.079*i,.126,-.886],.042,.025,.008,0);
    for(const s of [-1,1]) {
        block(g,edge,[.667*s,.027,-.339],.13,.264,.437,.046);
        for(let i=0;i<6;i++)block(g,gasket,[.733*s,.02,-.468+i*.055],.009,.156,.022,0);
        block(g,steel,[.65*s,-.232,.197],.047,.065,.85,.006);
    }
    for(let i=-3;i<=3;i++)block(g,gold,[i*.109,-.087,.704],.069,.154,.034,.008);
    mark(g,'AERO   |   Li-ion',[0,.418,-.295],.85,.116,[-PI/2,0,0],'#505862');
}

function canopy(g) {
    loft(g,porcelain,[[-1.375,.56,.045,.382],[-1.345,.65,.077,.39],[-1.23,.709,.115,.401],
        [-1.01,.735,.14,.407],[-.5,.73,.162,.404],[-.245,.74,.18,.397],
        [-.1,.751,.237,.342],[.12,.76,.278,.302],[.42,.809,.293,.283],
        [.617,.91,.29,.271],[.912,1,.255,.266],[1.107,1.001,.232,.26],
        [1.265,.943,.196,.264],[1.326,.82,.134,.279],[1.351,.436,.09,.302]],.45,64);
    loft(g,satin,[[-1.14,.29,.011,.544],[-1.03,.346,.033,.55],[-.64,.39,.052,.563],
        [.15,.461,.057,.578],[.61,.514,.055,.563],[.89,.571,.048,.536],
        [1.14,.56,.042,.483],[1.33,.37,.026,.393],[1.361,.269,.009,.359]],.6);
    mark(g,'A E R O',[0,.643,-.161],.68,.162,[-PI/2,0,0],'#f8fafc');
    for(const s of [-1,1]) {
        const eye=pivot(g,[.762*s,.235,1.19],[0,.32*s,0]);
        loft(eye,porcelain,[[-.48,.24,.195,.015],[-.27,.278,.249,.003],[-.09,.286,.255],
            [.094,.276,.241],[.175,.25,.224],[.21,.213,.196]],.77);
        optics(eye,[.037*s,0,.221],.173);
        block(g,steel,[.486*s,.229,1.343],.238,.221,.064,.024).rotation.y=.18*s;
        block(g,black,[.486*s,.23,1.364],.201,.189,.054,.022).rotation.y=.18*s;
        const intake=pivot(g,[.519*s,.546,-.75],[-.047,0,-s*.17]);
        block(intake,graphite,[0,0,0],.241,.022,.617,.01).rotation.y=s*.079;
        for(let i=-2;i<=2;i++)block(intake,steel,[.008*s*i,.015,i*.096],.195,.019,.019,0);
        tube(g,edge,.008,[[s*.71,.394,-1.05],[s*.736,.396,-.32],[s*.75,.329,.15],
            [s*.84,.356,.515],[s*.985,.347,.869],[s*1.016,.317,1.087],[s*1.02,.302,1.203]]);
        for(let j=0;j<3;j++)block(g,gasket,[s*.77,.224,.14+.072*j],.022,.125,.032,.005).rotation.x=.37;
    }
    block(g,graphite,[0,.21,1.308],.693,.244,.076,.028);
    for(let j=-4;j<=4;j++)block(g,edge,[j*.07,.198,1.349],.022,.216,.021,.004);
}

function controller(g) {
    block(g,circuit,[0,0,0],1.25,.058,1.184,.023);
    for(const s of [-1,1]) {
        for(let i=0;i<9;i++) {
            const z=-.405+i*.094;
            block(g,graphite,[s*.494,.062,z],.13,.063,.069,.008);
            block(g,gold,[s*.581,.038,z],.049,.015,.045,0);
            block(g,trace,[s*.323,.031,z],.206,.003,.007,0);
            block(g,gold,[s*.374,.063,z],.041,.043,.037,0);
        }
        for(const z of [-.5,.5]) {
            drum(g,gold,[s*.543,.031,z],.069,.012);
            screw(g,s*.543,.042,z,.05);
            block(g,satin,[s*.283,.094,z],.272,.124,.148,.012);
            for(let i=-2;i<=2;i++)block(g,gold,[s*.283+i*.049,.151,z],.022,.03,.111,0);
        }
    }
    block(g,steel,[0,.066,-.092],.627,.071,.542,.019);
    for(let i=-4;i<=4;i++)block(g,graphite,[i*.065,.125,-.096],.037,.05,.395,0);
    block(g,black,[0,.074,.329],.368,.081,.212,.012);
    mark(g,'FC   /   05',[0,.117,.33],.295,.067);
}

function cameraModule(g) {
    const cam=pivot(g,[0,0,.138],[-.075,0,0]);
    loft(cam,graphite,[[-.51,.245,.227],[-.452,.376,.326],[-.373,.416,.398],
        [.186,.426,.41],[.288,.413,.394],[.337,.385,.37]],.45);
    for(let k=0;k<7;k++)block(cam,carbon,[0,.388,-.285+.069*k],.559,.089,.037,.014);
    loft(cam,silver,[[.336,.396,.375],[.372,.388,.37],[.384,.368,.351]],.49);
    loft(cam,black,[[.383,.366,.348],[.397,.36,.343]],.49);
    optics(cam,[0,.025,.416],.262);
    mark(cam,'1 - INCH',[0,-.277,.401],.328,.063,[0,0,0]);
    for(const s of [-1,1]) {
        const hub=pivot(g,[s*.464,0,.052],[0,0,-s*PI/2]);
        drum(hub,graphite,[0,.008,0],.239,.14);drum(hub,steel,[0,.09,0],.228,.045);
        drum(hub,black,[0,.126,0],.218,.062,.193);drum(hub,gasket,[0,.162,0],.161,.01);
        const yoke=pivot(g,[s*.57,-.12,-.112],[-.33,0,0]);
        block(yoke,graphite,[0,0,0],.133,.243,.548,.044);
        block(yoke,steel,[s*.071,-.038,.008],.023,.055,.435,.006);
    }
    block(g,graphite,[0,-.247,-.341],1.24,.172,.229,.051);
    drum(g,black,[0,-.174,-.36],.23,.185);drum(g,steel,[0,-.048,-.36],.217,.094);
    block(g,gasket,[0,.15,-.399],.45,.379,.274,.058);
}

function motor(g,front) {
    drum(g,porcelain,[0,.02,0],.183,.196,.246);
    drum(g,gasket,[0,.149,0],.238,.078);drum(g,steel,[0,.207,0],.219,.053);
    drum(g,black,[0,.282,0],.202,.114);
    for(let k=0;k<12;k++) {
        const a=k*PI/6;
        drum(g,copper,[.172*Math.cos(a),.269,.172*Math.sin(a)],.044,.096,.043,9);
    }
    drum(g,graphite,[0,.351,0],.235,.142,.224,48);
    drum(g,steel,[0,.421,0],.215,.016);drum(g,black,[0,.443,0],.2,.033,.162);
    for(let k=0;k<6;k++) {
        const a=PI*k/3;
        block(g,graphite,[.145*Math.cos(a),.463,.145*Math.sin(a)],.067,.014,.048,0).rotation.y=-a;
    }
    drum(g,silver,[0,.489,0],.068,.082,.049);
    if(front>0) {
        const leg=pivot(g,[0,-.446,.099],[-.147,0,0]);
        block(leg,porcelain,[0,0,0],.204,.971,.244,.064);
        block(leg,edge,[0,.164,.117],.127,.154,.023,.01);
        block(leg,led,[0,.16,.131],.09,.046,.012,0);
        block(leg,graphite,[0,-.491,0],.214,.093,.248,.038);
    }else block(g,edge,[0,-.132,0],.18,.162,.217,.026);
}
function boom(g,dx,dz,dy,f) {
    const length=Math.hypot(dx,dz),axis=pivot(g,[0,0,0],[0,Math.atan2(dx,dz),0]);
    loft(axis,satin,[[0,.17,.146],[.11,.259,.21],[.352,.221,.168],[.414,.211,.157]],.72);
    loft(axis,gasket,[[.398,.217,.157],[.442,.214,.153]],.75);
    loft(axis,porcelain,[[.436,.212,.156],[.526,.213,.153],[length*.55,.164,.14,dy*.52],
        [length-.414,.146,.119,dy*.9],[length-.243,.154,.127,dy],
        [length-.117,.229,.126,dy],[length,.247,.115,dy],[length+.15,.189,.082,dy]],.74);
    drum(axis,edge,[0,.029,.113],.178,.372);screw(axis,0,.222,.111,.05);
    motor(pivot(g,[dx,dy,dz]),f);
}

function rotor(g,i) {
    const spin=pivot(g,[0,0,0],[0,[-1.48,1.15,1.67,-.89][i],0]);
    drum(spin,graphite,[0,0,0],.142,.081);
    for(let j=0;j<2;j++) {
        const blade=pivot(spin,[0,0,0],[0,j*PI,0]);
        // Twist and sweep the blade profile about its local span, including the coloured tip.
        const section=(z,w,x,y=.016)=>[z,w,.011+w*.06,y,x];
        function foil(m,rows) {
            const bladeMesh=loft(blade,m,rows,.87,18),pos=bladeMesh.geometry.attributes.position;
            for(let k=0;k<pos.count;k++) {
                const direction=(i===0||i===3)?1:-1;
                pos.setY(k,pos.getY(k)+direction*pos.getX(k)*(.33-.127*pos.getZ(k)));
            }
            bladeMesh.geometry.computeVertexNormals();
        }
        foil(carbon,[section(.089,.071,0),section(.221,.081,-.005),section(.411,.14,-.036),
            section(.64,.174,-.048),section(.884,.171,-.031),section(1.17,.142,.017),
            section(1.404,.103,.068),section(1.47,.091,.081,.028)]);
        foil(orange,[section(1.469,.091,.081,.028),section(1.509,.086,.09,.036),section(1.565,.066,.092,.065),section(1.579,.051,.093,.079)]);
        drum(blade,black,[0,.044,.13],.098,.047);screw(blade,0,.073,.13,.048);
    }
    block(spin,graphite,[0,.053,0],.207,.049,.351,.024);
    block(spin,i===1||i===2?silver:gasket,[0,.081,0],.094,.007,.019,0);
}

export function buildAircraft() {
    const root=new T.Group(),parts=[],base=new T.Group();fuselage(base);batch(base);root.add(base);
    function part(id,name,category,description,home,exploded,deps,build,grip) {
        const group=new T.Group();build(group);batch(group,id);group.name=name;
        const bounds=new T.Box3().setFromObject(group);
        const center=grip?vec(...grip):bounds.getCenter(vec());
        group.position.set(...home);root.add(group);
        parts.push({id,name,category,description,group,home:vec(...home),exploded:vec(...exploded),grip:center,bounds,deps,detached:false});
    }
    part('battery','智能飞行电池','电源系统','机尾的独立供电模块，侧面设有卡扣，尾端配有电量指示灯。',
        [0,.081,-.952],[.49,.94,-3.18],[],battery,[0,.405,-.382]);
    part('shell','机身上盖','机体结构','上盖保护机身内部。机头两侧是视觉窗口，中间为散热格栅。',
        [0,.115,.024],[.15,2.575,-.16],['battery','prop0','prop1','prop2','prop3'],canopy,[0,.63,0]);
    part('board','飞控主板','控制系统','主板汇集传感器信号、飞行控制和供电接口，位于上盖下方。',
        [0,.207,.492],[-1.265,1.25,1.367],['battery','shell','gimbal'],controller);
    part('gimbal','三轴云台相机','影像系统','云台将相机悬挂在机头下方，通过多轴转动保持画面稳定。',
        [0,-.361,1.31],[.46,-.227,3.38],['battery','shell'],cameraModule,[0,0,.51]);
    for(const [i,[s,f]] of [[-1,-1],[1,-1],[-1,1],[1,1]].entries()) {
        const name=(f===1?'前':'后')+(s===1?'右':'左'),x=s*(f===1?3.06:2.81),z=f*2.104;
        const y=f===1?-.114:.204,dy=f===1?.012:.129,dx=x-s*.879,dz=z-f*.727;
        part('arm'+i,name+'机臂','动力结构','集成折叠转轴和电机，'+(f===1?'前臂下方设有支撑脚。':'后臂采用上扬轮廓。'),
            [s*.879,y,f*.727],[s*2.153,y+.197,f*1.611],['battery','board','prop'+i],
            g=>boom(g,dx,dz,dy,f),[dx*.593,dy*.593+.12,dz*.593]);
        part('prop'+i,name+'螺旋桨','旋翼组件','一组由桨毂和两片折叠桨叶组成，与同侧电机对应。',
            [x,y+dy+.51,z],[s*4.515,f===1?2.36:1.72,f*2.986],['battery'],g=>rotor(g,i));
    }
    return {root,parts,base};
}
