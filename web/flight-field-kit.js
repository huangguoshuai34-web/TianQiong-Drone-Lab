import * as THREE from 'three';

export function seeded(seed) {
    return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

export function paint(width, height, draw, anisotropy = 4) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d'), width, height);
    const t = new THREE.CanvasTexture(canvas);
    t.anisotropy = anisotropy;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

// Rigid pieces with a common finish share an instanced draw, including the shadow pass.
export function fieldKit(scene, colliders, assets) {
    const batches = new Map();
    const cube = new THREE.BoxGeometry(), post = new THREE.CylinderGeometry(.5,.5,1,12);
    const matte = new THREE.MeshLambertMaterial(), trim = new THREE.MeshStandardMaterial({metalness:.34, roughness:.44});
    const face = new THREE.PlaneGeometry();
    const temp = new THREE.Object3D();
    const color = new THREE.Color();
    const up = new THREE.Vector3(0,1,0), delta = new THREE.Vector3();
    function instance(geometry, material, tint, x,y,z, w,h,d, rotation=0, cast=true, receive=true) {
        const key = `${geometry.id}:${material.id}:${cast}:${receive}`;
        if (!batches.has(key)) batches.set(key, {geometry,material,cast,receive,items:[]});
        temp.position.set(x,y,z);
        temp.scale.set(w,h,d);
        if (typeof rotation === 'number') temp.rotation.set(0,rotation,0);
        else temp.quaternion.copy(rotation);
        temp.updateMatrix();
        batches.get(key).items.push([temp.matrix.clone(),tint]);
    }
    function flush() {
        for (const {geometry,material,cast,receive,items} of batches.values()) {
            const batch = new THREE.InstancedMesh(geometry,material,items.length);
            items.forEach(([matrix,tint],i) => {
                batch.setMatrixAt(i,matrix);
                batch.setColorAt(i,color.set(tint));
            });
            batch.castShadow = cast;
            batch.receiveShadow = receive;
            batch.computeBoundingSphere();
            scene.add(batch);
        }
        batches.clear();
    }
    function box(x,y,z,w,h,d,tint,angle=0,material=matte,cast=true) {
        instance(cube,material,tint,x,y,z,w,h,d,angle,cast);
    }
    function rod(a,b,r,tint,material=trim) {
        delta.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
        const length = delta.length();
        const q = new THREE.Quaternion().setFromUnitVectors(up,delta.normalize());
        instance(post,material,tint,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r*2,length,r*2,q);
    }
    function panel(x,y,z,w,h,material,angle=0) {
        instance(face,material,0xffffff,x,y,z,w,h,1,angle,false);
    }
    function obstacle(x,y,z,w,h,d) {
        colliders.push({type:'box',min:[x-w/2,y-h/2,z-d/2],max:[x+w/2,y+h/2,z+d/2]});
    }
    function place(name,x,z,angle=0) {
        const object = assets[name].clone(true);
        object.rotation.y = angle;
        object.position.set(x,0,z);
        scene.add(object);
        return object;
    }
    return {scene,colliders,assets,box,rod,panel,instance,obstacle,place,matte,trim,flush};
}

export function contactShadows(kit) {
    const map = paint(128,128,c => {
        const g = c.createRadialGradient(64,64,0,64,64,64);
        g.addColorStop(0,'#fff');g.addColorStop(.45,'#ffffff95');g.addColorStop(1,'#ffffff00');
        c.fillStyle=g;c.fillRect(0,0,128,128);
    });
    const plane = new THREE.PlaneGeometry().rotateX(-Math.PI/2);
    const material = new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,color:0x192032,opacity:.45});
    const shade = (x,z,w,d,y=.016) => kit.instance(plane,material,0xffffff,x,y,z,w,1,d,0,false,false);
    const shadow = new THREE.Mesh(plane,material.clone());
    kit.scene.add(shadow);
    function update({x,z,height}) {
        shadow.visible = height < 6;
        const overPad = Math.max(Math.abs(x),Math.abs(z)) < 3.68;
        shadow.position.set(x,overPad ? .166 : .024,z);
        shadow.material.opacity = .61/(1+height*2.8);
        shadow.scale.set(1.86+height*.55,1,1.45+height*.55);
    }
    return {shade,update};
}
