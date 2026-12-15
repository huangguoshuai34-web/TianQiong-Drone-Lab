import {flightAircraft} from './flight-aircraft.js';
import * as THREE from 'three';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {RGBELoader} from './vendor/RGBELoader.js';
import {TRAINING_GATES} from './flight-course.js';
import {fieldKit,contactShadows} from './flight-field-kit.js';
import {fieldSurface,launchPad} from './flight-surfaces.js';
import {daylight,skyline} from './flight-horizon.js';
import {buildRange} from './flight-range.js';
import {buildCampus} from './flight-campus.js';
import {groves} from './flight-groves.js';

export const FIELD_GATES=TRAINING_GATES;
export function createTrainingEnvironment(scene,renderer) {
    const colliders=[],assets={};
    const stats={ready:false,treeInstances:0,billboards:0,assets:[],error:null};
    const loader=new GLTFLoader();
    async function load(name) {
        const gltf=await loader.loadAsync(`./assets/models/${name}.glb`);
        gltf.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
        assets[name]=gltf.scene;
        stats.assets.push(name);
    }
    const kit=fieldKit(scene,colliders,assets);
    const anisotropy=Math.min(16,renderer.capabilities.getMaxAnisotropy());
    const animate=[];
    const ready=Promise.all([
        new THREE.TextureLoader().loadAsync('./assets/flight/grass-color.jpg'),
        new RGBELoader().loadAsync('./assets/flight/daylight-sky.hdr').catch(()=>null),
        new THREE.TextureLoader().loadAsync('./assets/flight/tree-canopy.png'),
        ...['oak','pine','gate','ring','tower','hangar','pad'].map(load)
    ]).then(([grass,hdr,canopy])=>{
        assets.drone=flightAircraft();
        stats.assets.push('drone');
        const sun=daylight(scene,hdr);
        fieldSurface(kit,grass,anisotropy);
        launchPad(kit,anisotropy);
        const shadows=contactShadows(kit);
        const range=buildRange(kit,shadows.shade);
        buildCampus(kit,shadows.shade);
        skyline(kit);
        const trees=groves(kit,shadows.shade,stats,canopy);
        kit.flush();
        animate.push(sun,shadows.update,trees,(position,time,assessment)=>range(time,position,assessment));
        stats.ready=true;
        return assets;
    }).catch(e=>{stats.error=e.message;throw e;});
    return {
        gates:FIELD_GATES,colliders,ready,stats,assets,
        update(time,position,assessment) {
            for(const fn of animate)fn(position,time,assessment);
        }
    };
}
