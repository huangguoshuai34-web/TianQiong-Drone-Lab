import * as T from 'three';
import {buildAircraft} from './assembly-model.js';

// A separate instance keeps flight transforms independent of the workbench.
export function flightAircraft() {
    const {root,parts}=buildAircraft();
    for(const {id,group} of parts) {
        if (id.startsWith('prop')) group.name='Rotor'+id.slice(4);
    }
    const box=new T.Box3().setFromObject(root);
    const scale=2/box.getSize(new T.Vector3()).x;
    root.scale.setScalar(scale);
    root.position.y=-box.min.y*scale;
    return root;
}
