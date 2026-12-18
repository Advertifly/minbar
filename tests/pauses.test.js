import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PauseDetector} from '../docs/pauses.js';

function stream() {
  const detector = new PauseDetector();
  let now = 0;
  return {
    play(duration, amplitude, buffered = false) {
      let requests = 0;
      const frame = new Int16Array(640).fill(amplitude).buffer;
      for (let i = 0; i < duration; i+=40) {
        if (!buffered) now += 40;
        if (detector.inspect(frame, now)) requests++;
      }
      return requests;
    },
    received: () => detector.translated(now)
  };
}

test('no requests during silence, isolated noise or continuous speech', () => {
  const s = stream();
  assert.equal(s.play(6000,20),0);
  assert.equal(s.play(120,9000),0);
  assert.equal(s.play(3000,0),0);
  assert.equal(s.play(8000,500),0);
});

test('responds to early pauses and then allows more context', () => {
  const s=stream();
  s.play(1200,4500);
  assert.equal(s.play(80,20),0);
  assert.equal(s.play(40,20),1);
  assert.equal(s.play(3000,0),0);
  s.play(2200,3000);
  assert.equal(s.play(120,30),0);
  assert.equal(s.play(80,30),1);
});

test('avoids overlapping requests after reconnecting or a natural translation', () => {
  const s=stream();
  s.play(1400,1400,true);
  assert.equal(s.play(200,20,true),1);
  s.play(1600,1300,true);
  assert.equal(s.play(200,20,true),0);
  s.play(3000,2800);
  s.received();
  assert.equal(s.play(400,0),0);
});
