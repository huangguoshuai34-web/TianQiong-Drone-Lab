import test from 'node:test';
import assert from 'node:assert/strict';
import {AssemblyAssessment} from '../web/assembly-assessment.js';
import {HandInput} from '../web/hand-input.js';
import {FlightDynamics} from '../web/flight-core.js';
import {CHALLENGE_ROUTE} from '../web/flight-course.js';

test('a complete round credits 24 distinct operations, not repeated clicks', () => {
    const ids = Array.from({length:12}, (_,i) => `part${i}`);
    const score = new AssemblyAssessment(ids);
    assert.equal(score.commit(ids[0], 'assemble'), false);
    for (const operation of ['disassemble','assemble']) {
        for (const id of ids) {
            assert.equal(score.commit(id,operation), true);
            assert.equal(score.commit(id,operation), false);
        }
    }
    assert.equal(score.snapshot().uniqueOperations, 24);
    assert.equal(score.snapshot().score, 100);
    assert.equal(score.snapshot(1).score, 97);
    assert.equal(score.snapshot(20).score, 70);
});

test('restoring a round keeps unverified actions unverified', () => {
    const score = new AssemblyAssessment(['a']);
    score.commit('a','disassemble',false);
    const saved = score.serialize();
    score.reset();
    score.restore(saved);
    score.commit('a','assemble');
    assert.equal(score.snapshot().complete,true);
    assert(!score.snapshot().badges.some(b => b.id==='zero-errors'));
    score.restore({version:1, stages:{a:20}});
    assert.equal(score.snapshot().score,0);
});

function pose(gap) {
    const points = Array.from({length:21}, () => ({x:.5,y:.5}));
    points[9].y=.3;
    points[8].x+=gap;
    return points;
}
const open=pose(.2), closed=pose(.02);
test('hand input requires sustained opening, pinch and release', () => {
    const hand = new HandInput();
    assert(hand.update(closed,0).needsOpen);
    hand.update(open,10);
    assert(!hand.update(open,150).needsOpen);
    hand.update(closed,160);
    assert.equal(hand.update(closed,260).event,null);
    assert.equal(hand.update(closed,270).event,'grab');
    hand.update(open,280);
    assert.equal(hand.update(open,450).event,'release');
});

test('tracking loss cancels a hold without placing the part', () => {
    const hand = new HandInput();
    hand.update(open,0);
    hand.update(open,150);
    hand.update(closed,200);
    assert.equal(hand.update(closed,320).event,'grab');
    assert(hand.update(null,450).pinched);
    assert.equal(hand.update(null,1220).event,'cancel');
    assert(hand.update(closed,1250).needsOpen);
});

function fly(flight,seconds,input) {
    for (let i=0;i<seconds*60;i++) flight.step(1/60,input);
}
test('basic lesson requires hover and landing, pause freezes time', () => {
    const flight = new FlightDynamics();
    assert(flight.takeoff());
    fly(flight,5);
    assert.equal(flight.status,'flying');
    flight.setPaused(true);
    const time = flight.time;
    fly(flight,10);
    assert.equal(flight.time,time);
    assert(!flight.hoverDone);
    flight.setPaused(false);
    fly(flight,8);
    assert(flight.hoverDone);
    assert(flight.land());
    fly(flight,8);
    assert(flight.completed);
});

test('diagonal flight respects horizontal cruise speed and rejects unknown gears', () => {
    const flight = new FlightDynamics();
    flight.takeoff();
    flight.setSpeed(25);
    flight.setSpeed(50);
    fly(flight,5);
    fly(flight,3,{right:1,forward:1});
    const speed = flight.snapshot().horizontalSpeed;
    assert(speed>24 && speed<=25.00001);
});

test('challenge requires all nine checkpoints in order', () => {
    const flight = new FlightDynamics();
    flight.reset('challenge');
    const cross = ({x,z,targetHeight:height}) => flight.recordCrossings({x,height,z:z+1},{x,height,z:z-1});
    cross(CHALLENGE_ROUTE[1]);
    assert.equal(flight.checkpointIndex,0);
    CHALLENGE_ROUTE.forEach(cross);
    assert.equal(flight.checkpointIndex,9);
});
