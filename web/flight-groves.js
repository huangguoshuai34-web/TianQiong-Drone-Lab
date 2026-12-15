import * as THREE from 'three';
import {seeded} from './flight-field-kit.js';

// Clustered, irregular crowns keep a three-dimensional silhouette from above and below.
export function treeGeometry(pine) {
    const random=seeded(pine?991:901);
    const vertices=[],colors=[],tips=[],shades=[],uv=[],c=new THREE.Color();
    const shell=new THREE.IcosahedronGeometry(1,0),crown=shell.attributes.position;
    const bark=new THREE.CylinderGeometry(.085,.21,5.7,6,1,true).toNonIndexed();
    for(let i=0;i<bark.attributes.position.count;i++) {
        const a=bark.attributes.position;
        vertices.push(a.getX(i),a.getY(i)+2.85,a.getZ(i));
        colors.push(.104,.069,.04);
    }
    for(let i=0;i<22;i++) {
        const a=i*2.4,h=2.9+3.7*i/21;
        const size=pine?1.2-.9*i/21:.73+.34*random();
        const radius=pine?(7-h)*.42:1.73*Math.sqrt(1-((h-4.6)/2.38)**2)*(.6+random()*.51);
        const x=Math.sin(a)*radius,z=Math.cos(a)*radius;
        const base=(pine ? .71 : .97)*(.58+random()*.52);
        for(let j=0;j<crown.count;j++) {
            const k=crown.getY(j),dx=crown.getX(j),dz=crown.getZ(j);
            const r=size*(1+.16*Math.cos(21*dx+18*dz+13*k+i));
            vertices.push(x+dx*r,h+k*r*(pine?1.55:1.18),z+dz*r);
            c.set(pine?0x314f45:0x435939).multiplyScalar(base*(.75+.36*k+.35*dx+.21*random()));
            colors.push(c.r,c.g,c.b);
        }
        // Each branch supports its own curved spray. These are fixed to the tree,
        // not the camera, so the outline and shading change as the aircraft passes.
        const width=size*1.92,angle=a+.7*random()-.35;
        const normalX=Math.sin(angle),normalZ=Math.cos(angle);
        const tilt=.4+random()*.78;
        for(let part=0;part<4;part++) {
            for(const corner of [part,(part+1)%4,4]) {
                const dx=[-1,1,1,-1,0][corner],dy=[-1,-1,1,1,0][corner];
                const depth=corner===4?size*1.22:-size*.59*dy*tilt;
                tips.push(x+normalZ*dx*width+normalX*depth,h+dy*width*.92,z-normalX*dx*width+normalZ*depth);
                uv.push(.5+dx*.47,.611+dy*.389);
                const light=base*(1.45+.64*normalX+.36*dy+.35*random());
                shades.push(2.75*light,2.15*light,1.75*light);
            }
        }
    }
    shell.dispose();bark.dispose();
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    const foliage=new THREE.BufferGeometry();
    foliage.setAttribute('position',new THREE.Float32BufferAttribute(tips,3));
    foliage.setAttribute('color',new THREE.Float32BufferAttribute(shades,3));
    foliage.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    return {core:g,foliage};
}

export function groves(kit,shade,stats,canopy) {
    const random=seeded(974),trees=[],temp=new THREE.Object3D();
    const crowns=[treeGeometry(false),treeGeometry(true)];
    const leaf=new THREE.MeshBasicMaterial({vertexColors:true});
    canopy.colorSpace=THREE.SRGBColorSpace;
    const twigs=new THREE.MeshBasicMaterial({map:canopy,vertexColors:true,side:THREE.DoubleSide,alphaTest:.37,alphaToCoverage:true});
    const palette=[0xeeefd1,0xc8dbba,0xf2e79e,0xd7edeb,0xdef3b3];
    const add=(x,z,size,pine=random()<.2)=>{
        const angle=random()*Math.PI*2,scale=size*(.78+random()*.42);
        const tint=palette[Math.floor(random()*palette.length)];
        const {core,foliage}=crowns[+pine];
        kit.instance(core,leaf,tint,x,0,z,scale,scale,scale,angle,false,false);
        kit.instance(foliage,twigs,tint,x,0,z,scale,scale,scale,angle,false,false);
        if(Math.max(Math.abs(x),Math.abs(z))<181) {
            const height=7.2*scale;
            kit.obstacle(x,height*.49,z,.46*scale,height,.46*scale);
            kit.obstacle(x,4.86*scale,z,3.25*scale,3.35*scale,3.25*scale);
            shade(x,z,scale*10,scale*9);
            temp.position.set(x,0,z);temp.scale.setScalar(scale);temp.rotation.set(0,angle,0);temp.updateMatrix();
            trees.push({x,z,pine,transform:temp.matrix.clone(),dist:0});
        }
        stats.treeInstances++;
    };
    for(const s of [-1,1]) {
        for(let i=0;i<60;i++) {
            const p=-217+i*7.4+random()*5;
            add(p,s*(194+random()*32),1.65);add(s*(194+random()*32),p,1.72);
        }
        for(let i=0;i<31;i++) {
            const v=-169+10.7*i;
            add(s*(123+random()*35),v,1.46);
            add(v,s*(s===1?149+random()*22:171+random()*6),1.3);
        }
        for(let i=0;i<19;i++) {
            const z=-145+i*10;
            if(Math.abs(z-14)<5 || (s<0&&Math.abs(z-34)<10))continue;
            add(s*(81+random()*6),z,1.09);
        }
        for (const z of [-58,-50,-43,-15,-6,3,48,58,68,81])add(s*39,z,.85,false);
    }
    for(let i=0;i<24;i++)add(-92+8*i,49+random()*9,1.18);
    for(const x of [-47,-40,-30,-24,8,13,32,39])add(x,20+random()*2,.88,false);
    for(const x of [19,26,33,40,49,57])add(x,-52-random()*5,.97,false);
    for(const x of [-36,-30,-26,-20])add(x,-57-random()*4,.94,false);
    // Only nearby trees need the individual, curved Blender leaves and branch meshes.
    const batches=[],matrix=new THREE.Matrix4(),limit=12;
    for (const name of ['oak','pine']) {
        const model=kit.assets[name];model.updateMatrixWorld(true);
        model.traverse(o=>{
            if(!o.isMesh)return;
            const batch=new THREE.InstancedMesh(o.geometry,o.material,limit);
            batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);batch.count=0;
            batch.frustumCulled=false;batch.castShadow=true;batch.receiveShadow=true;
            batches.push({batch,pine:name==='pine',local:o.matrixWorld});kit.scene.add(batch);
        });
    }
    let lastX=Infinity,lastZ=Infinity;
    return ({x,z})=>{
        if(Math.hypot(x-lastX,z-lastZ)<2)return;
        lastX=x;lastZ=z;
        for(const tree of trees)tree.dist=(tree.x-x)**2+(tree.z-z)**2;
        trees.sort((a,b)=>a.dist-b.dist);
        for(const {batch,pine,local} of batches) {
            batch.count=0;
            for(const tree of trees.slice(0,limit))if(tree.pine===pine&&tree.dist<58*58){
                batch.setMatrixAt(batch.count++,matrix.multiplyMatrices(tree.transform,local));
            }
            batch.instanceMatrix.needsUpdate=true;
        }
    };
}
