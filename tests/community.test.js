import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const web=fileURLToPath(new URL('../web/',import.meta.url));
const files=readdirSync(web,{recursive:true}).map(s=>s.replaceAll('\\','/'));
test('the web bundle contains no private client modules, credentials or alternate aircraft',()=>{
    const excluded=/(^|\/)(\.env.*|auth-gate\..+|admin-panel\..+|cloud\.js|connection\.js|drone\.glb|.+\.(?:key|pem|zip))$/i;
    assert.deepEqual(files.filter(f=>excluded.test(f)),[]);
});

test('first-party browser code has no remote origins, sockets or private build markers',()=>{
    for(const file of files.filter(f=>!f.startsWith('vendor/') && /\.(?:[cm]?js|css|html)$/.test(f))) {
        const src=readFileSync(join(web,file),'utf8').replaceAll('http://www.w3.org/2000/svg','');
        const forbidden=/https?:\/\/|wss?:\/\/|\b(?:WebSocket|EventSource|sendBeacon|RTCPeerConnection)\b|__tq|sharecode=|[a-z]:[\\/](?:Users|codex)[\\/]/i;
        assert(!forbidden.test(src),`Check browser code in ${file}`);
    }
    assert.match(readFileSync(join(web,'index.html'),'utf8'),/connect-src 'self' blob: data:;/);
});
