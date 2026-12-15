import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';

const file=new URL('../web/vendor/hand_landmarker.task',import.meta.url);
const source='https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const expected='fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1';
async function download() {
    const response=await fetch(source,{signal:AbortSignal.timeout(60000)});
    if (!response.ok) throw new Error(`Model download failed: HTTP ${response.status}`);
    return Buffer.from(await response.arrayBuffer());
}
const data=process.argv[2]?await readFile(process.argv[2]):await download();
if(createHash('sha256').update(data).digest('hex')!==expected) throw new Error('Model SHA-256 mismatch');
await writeFile(file,data);
console.log('Hand Landmarker installed. Reload the workbench.');
