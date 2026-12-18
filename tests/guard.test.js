import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { instruments } from '../web/guard/instruments.js';

const read = path => readFileSync(new URL('../web/' + path, import.meta.url), 'utf8');

test('the first-person module can be opened independently and resolves its local assets', () => {
    const app = read('app.js');
    assert.match(app, /import\('\.\/guard\/lab\.js'\)/);
    assert.match(app, /location\.hash\s*===\s*'#guard'/);
    assert.match(read('index.html'), /href="guard\/lab\.css"/);
    const files = new Set();
    for (const file of ['lab', 'scene', 'instruments', 'gear', 'grounds', 'targets']) {
        const source = read('guard/' + file + '.js');
        for (const [,asset] of source.matchAll(/['"](?:\.\/)?((?:guard|assets)\/[\w./-]+\.(?:png|jpg|hdr))['"]/g)) {
            files.add(asset);
            assert.ok(readFileSync(new URL('../web/' + asset, import.meta.url)).length > 0, asset);
        }
    }
    assert.ok(files.has('guard/cover.png') && files.has('guard/guide.png'));
    assert.ok(files.has('assets/flight/grass-color.jpg'));
});

test('the compass and minimap draw a valid field of view and hide the exam target', () => {
    const arcs = [], labels = [];
    const ctx = {
        clearRect(){}, save(){}, restore(){}, translate(){}, rotate(){}, scale(){},
        fillRect(){}, strokeRect(){}, beginPath(){}, closePath(){}, moveTo(){}, lineTo(){},
        fill(){}, stroke(){}, fillText(text){ labels.push(text); },
        arc(...args){ assert.equal(args.length, 5); assert.ok(args.every(Number.isFinite)); arcs.push(args); }
    };
    const canvas = {getContext: () => ctx};
    const draw = instruments(canvas, canvas);
    const pose = {x:0,z:10,yaw:0,point:[3,8,-15]};
    draw(pose, true);
    assert.ok(labels.includes('北'));
    assert.equal(arcs.length, 3);
    arcs.length = 0;
    draw({...pose,yaw:Math.PI/2}, false);
    assert.ok(labels.includes('东'));
    assert.equal(arcs.length, 1);
});
