import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CaptionPacer} from '../docs/pace.js';

function reader(t) {
  t.mock.timers.enable({apis:['setTimeout']});
  let text = '';
  const frames = [];
  const pacer = new CaptionPacer(({final,pending}) => {
    text += final;
    frames.push(text + pending);
  });
  return {pacer, frames, tick: (ms=220) => t.mock.timers.tick(ms)};
}

test('low delay keeps the word sequence and shortens the display delay', t => {
  const {pacer,frames,tick} = reader(t);
  pacer.setLowDelay(true);
  pacer.push({final:'Que la paix soit sur vous.',pending:''});
  assert.deepEqual(frames,['Que']);
  for(let i=1;i<=5;i++) {
    tick(95);
    assert.equal(frames.length,i+1);
  }
  assert.equal(frames.at(-1),'Que la paix soit sur vous.');
  pacer.setLowDelay(false);
  pacer.push({final:' Mes frères.',pending:''});
  tick(100);
  assert.equal(frames.at(-1),'Que la paix soit sur vous. Mes');
});

test('shows the first word immediately, then one at a time with punctuation', t => {
  const {pacer, frames, tick} = reader(t);
  pacer.push({final:'Que la paix d’Allah soit sur vous !',pending:''});
  assert.deepEqual(frames,['Que']);
  tick(219);
  assert.equal(frames.length,1);
  tick(1);
  assert.equal(frames.at(-1),'Que la');
  for (let i=0;i<8;i++) tick();
  assert.equal(frames.length,7);
  assert.equal(frames.at(-1),'Que la paix d’Allah soit sur vous !');
  pacer.push({final:' Bienvenue.',pending:''});
  assert.equal(frames.at(-1),'Que la paix d’Allah soit sur vous ! Bienvenue.');
});

test('draft edits replace the visible guess, with no duplicate or stale words', t => {
  const {pacer, frames, tick} = reader(t);
  pacer.push({final:'',pending:'I wish for rain'});
  tick();
  assert.equal(frames.at(-1),'I wish');
  pacer.push({final:'I',pending:' pray for peace'});
  assert.equal(frames.at(-1),'I pray');
  tick();
  pacer.push({final:' pray for',pending:' peace today'});
  assert.equal(frames.at(-1),'I pray for');
  tick();
  assert.equal(frames.at(-1),'I pray for peace');
  pacer.push({final:' peace today.',pending:''});
  tick();
  assert.equal(frames.at(-1),'I pray for peace today.');
  assert.ok(!frames.some(s=>s.includes('rain')));
});

test('accelerates long batches and keeps subsequent packets in order', t => {
  const {pacer, frames, tick} = reader(t);
  const words = Array.from({length:26}, (_,i)=>String(i+1));
  pacer.push({final:words.slice(0,25).join(' '),pending:''});
  pacer.push({final:' 26',pending:''});
  for (let i=1;i<words.length;i++) {
    tick(100);
    assert.equal(frames.at(-1),words.slice(0,i+1).join(' '));
  }
});

test('stopping keeps the last confirmed words and clears the timer', t => {
  const {pacer, frames, tick} = reader(t);
  pacer.push({final:'Peace be with you.',pending:' incorrect'});
  let done = false;
  pacer.drain(()=>{done=true});
  assert.equal(done,false);
  tick(); tick(); tick();
  assert.equal(done,true);
  assert.equal(frames.at(-1),'Peace be with you.');
  pacer.push({final:' old session',pending:''});
  tick();
  assert.equal(frames.length,4);
});
