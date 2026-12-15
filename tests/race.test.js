import test from 'node:test';
import assert from 'node:assert/strict';
import {advance,controls,gateFor,pilot,TOTAL} from '../web/race/rules.js';

const boost=controls({power:1});
test('input is bounded and acceleration stops at 25 m/s', () => {
    assert.deepEqual(controls({power:3,steer:-2,lift:NaN}),{power:1,steer:-1,lift:0});
    const p=pilot();
    advance(p,boost,2);
    assert.equal(p.speed,25);
    advance(p,controls({power:-1}),1);
    assert.equal(p.speed,0);
});

test('a missed gate causes a timed recovery and must be retried', () => {
    const p=pilot(), gate=gateFor(p);
    Object.assign(p,{s:gate.s-.05,x:5,speed:10});
    advance(p,boost,.01);
    assert.equal(p.misses,1);
    assert.equal(p.gate,0);
    assert.equal(p.s,gate.s-4);
    advance(p,boost,1);
    assert.equal(p.speed,0);
    advance(p,boost,1.2);
    assert.equal(p.gate,1);
});

test('finish only after two laps, twenty gates and the final straight', () => {
    const p=pilot();
    for (let i=0;i<20;i++) {
        const gate=gateFor(p);
        assert.equal(gate.index,i%10);
        assert(gate.s>p.s);
        Object.assign(p,{s:gate.s-.1,x:gate.x,h:gate.h,speed:25});
        advance(p,boost,.01);
        assert.equal(p.gate,i+1);
        assert(!p.finished);
    }
    assert.equal(gateFor(p),null);
    advance(p,boost,3);
    assert(p.finished);
    assert.equal(p.s,TOTAL);
    const time=p.elapsed;
    advance(p,boost,3);
    assert.equal(p.elapsed,time);
});
