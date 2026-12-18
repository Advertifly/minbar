import { test } from 'node:test';
import assert from 'node:assert/strict';
import { captions, config, cleanKey } from '../docs/speech.js';
import vm from 'node:vm';
import fs from 'node:fs';

test('cleans escaped periods and preserves unescaped key characters', () => {
  assert.equal(cleanKey('  test.one\\.two-_  '), 'test.one.two-_');
  assert.equal(cleanKey('test.one.two-_'), 'test.one.two-_');
});

test('English only, finalized words and tentative changes stay separate', () => {
  assert.deepEqual(captions([
    {text:'الحمد', translation_status:'original', language:'ar', is_final:true},
    {text:'All', translation_status:'translation', is_final:true},
    {text:' praise', translation_status:'translation', is_final:false},
    {text:'<end>', translation_status:'translation', is_final:true},
    {text:'<fin>', language:'en', is_final:true}
  ],'en'),{final:'All', pending:' praise'});
  assert.equal(captions([{text:'Peace',language:'en',translation_status:'none',is_final:true}],'en').final,'Peace');
  assert.equal(config('en').translation.target_language,'en');
});

test('French captions include French speech and translated Arabic only', () => {
  assert.deepEqual(captions([
    {text:'السلام', translation_status:'original', language:'ar', is_final:true},
    {text:'Paix', language:'fr', translation_status:'translation', is_final:true},
    {text:'Peace', language:'en', translation_status:'translation', is_final:true},
    {text:' sur vous', language:'fr',translation_status:'none', is_final:false}
  ],'fr'),{final:'Paix', pending:' sur vous'});
  assert.deepEqual(config('fr').language_hints,['ar']);
  assert.equal(config('fr').translation.target_language,'fr');
  assert.equal(config('fr').context.translation_terms[1].target,'le Coran');
});

for (const sampleRate of [44100,48000,16000]) test('PCM conversion at '+sampleRate+' Hz', () => {
  let Processor;
  const packets=[];
  vm.runInNewContext(fs.readFileSync('docs/microphone.js','utf8'), {
    sampleRate, registerProcessor:(_,p)=>Processor=p, AudioWorkletProcessor:class {
      port={postMessage:b=>packets.push(b)};
    }
  });
  const node=new Processor();
  const signal=new Float32Array(sampleRate).fill(.5);
  for(let i=0;i<signal.length;i+=128) node.process([[signal.subarray(i,i+128)]]);
  assert.equal(packets.length,25);
  assert.equal(packets[0].byteLength,1280);
  assert.equal(new Int16Array(packets[3])[0],16384);
  node.process([[signal.slice(0,128)]]);
  node.port.onmessage();
  assert.equal(packets.length,27);
  assert.equal(packets.at(-1),null);
});
