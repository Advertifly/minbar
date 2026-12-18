import {chromium, webkit} from 'playwright';
import {serve} from './server.js';
import assert from 'node:assert/strict';

const {server,url}=await serve();
async function run(engine) {
  const browser=await engine.launch();
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    page.setDefaultTimeout(5500);
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    const click=id=>page.locator('#'+id).click();
    const wait=state=>page.waitForFunction(s=>document.getElementById('state').textContent===s,state);
    // Run the real audio graph, replacing only the microphone and external service.
    await page.addInitScript(()=>{
      window.count=0;
      if(!window.AudioContext) return;
      Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{
        window.count++;
        if(window.deny) throw new DOMException('denied','NotAllowedError');
        const ctx=new AudioContext();
        const sound=ctx.createOscillator();
        const dest=ctx.createMediaStreamDestination();
        sound.connect(dest);
        sound.start();
        await ctx.resume();
        window.track=dest.stream.getAudioTracks()[0];
        return dest.stream;
      }});
      window.WebSocket=class {
        readyState=0;
        bufferedAmount=0;
        constructor(url,protocols){
          window.socket=this;
          window.protocols=protocols;
          setTimeout(()=>{
            this.readyState=1;
            this.onopen();
            window.sentAtOpen=this.first===true;
          },600);
        }
        emit(data){this.onmessage({data:JSON.stringify(data)})}
        send(data){
          if(data===''){
            this.emit({tokens:[{text:' peace.',is_final:true,translation_status:'translation'}]});
            this.emit({finished:true});
          }else if(typeof data==='string'){
            window.config=JSON.parse(data);
          }else if(!this.first && data.byteLength===1280){
            this.first=true;
            window.signal=new Int16Array(data).some(n=>n!==0);
            this.emit({tokens:[
              {text:'السلام',language:'ar',translation_status:'original',is_final:true},
              {text:'May',translation_status:'translation',is_final:true},
              {text:' change',translation_status:'translation',is_final:false}
            ]});
          }else if(data.byteLength===1280 && !window.signal){
            window.signal=new Int16Array(data).some(n=>n!==0);
          }
        }
        close(){this.readyState=3;this.onclose?.()}
      };
    });
    await page.goto(url);
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForSelector('#start:enabled');
    assert.equal(await page.inputValue('#target'),'fr');
    await page.screenshot({path:'test-output/'+engine.name()+'-home.png'});
    await click('theme'); await click('sample');await wait('Sample captions');
    await page.waitForFunction(()=>document.querySelector('#captions p').textContent.includes('Louange à Allah'));
    assert.equal(await page.getAttribute('#captions','lang'),'fr');
    assert.equal(await page.evaluate(()=>window.count),0);
    await click('settings');
    assert.equal(await page.isChecked('#lowDelay'),true);
    await page.uncheck('#lowDelay');
    await page.click('[data-size=large]');await click('save');
    await page.screenshot({path:'test-output/'+engine.name()+'-read.png'});
    await click('stop');await click('done');
    await page.selectOption('#target','en');
    await page.reload();
    assert.equal(await page.inputValue('#target'),'en');
    await click('settings');
    assert.equal(await page.isChecked('#lowDelay'),false);
    await page.check('#lowDelay');
    await click('save');
    await click('sample');await wait('Sample captions');
    await page.waitForFunction(()=>document.querySelector('#captions p').textContent.includes('All praise'));
    await click('stop');await click('done');await click('start');
    await page.fill('#key','fake-test\\.key');
    await page.check('#remember');
    await click('save');
    if (!await page.evaluate(()=>!!window.AudioContext)) {
      // Playwright WebKit on Windows ships without Web Audio.
      await wait('Paused');
      assert.match(await page.innerText('#notice'),/Safari/);
      await page.reload();
      await click('start'); await wait('Paused');
      await click('settings'); await click('forget'); await click('save'); await page.reload();
      await click('start'); await page.waitForSelector('#prefs[open]');
      assert.deepEqual(errors,[]);
      console.log(engine.name(),'UI, key storage and unsupported audio fallback passed');
      return;
    }
    await wait('Listening').catch(async e=>{console.error(await page.locator('body').innerText());throw e});
    await page.waitForFunction(()=>window.signal);
    assert.equal(await page.evaluate(()=>window.sentAtOpen),true);
    assert.equal(await page.evaluate(()=>window.config.translation.target_language),'en');
    await click('settings');
    await page.screenshot({path:'test-output/'+engine.name()+'-timing.png'});
    await page.uncheck('#lowDelay');
    await click('save');
    assert.equal(await page.evaluate(()=>window.count),1);
    assert.deepEqual(await page.evaluate(()=>window.protocols),['soniox-api-key','fake-test.key']);
    await page.waitForFunction(()=>document.querySelector('#captions p').textContent==='May change');
    await click('stop'); await wait('Stopped');
    assert.equal(await page.locator('#captions p').textContent(),'May peace.');
    assert.equal(await page.evaluate(()=>window.track.readyState),'ended');
    await click('resume'); await wait('Listening');
    await page.evaluate(()=>window.socket.onclose());
    await wait('Paused');
    assert.match(await page.innerText('#notice'),/Connection/);
    assert.equal(await page.evaluate(()=>window.track.readyState),'ended');
    await page.reload();
    await page.evaluate(()=>window.deny=true);
    await click('start'); await wait('Paused');
    assert.match(await page.innerText('#notice'),/Microphone/);
    await page.evaluate(()=>window.deny=false);
    await click('resume'); await wait('Listening');
    await page.evaluate(()=>window.socket.emit({error_code:401}));
    assert.match(await page.innerText('#notice'),/rejected/);
    await click('settings');await click('forget');await click('save');await page.reload();
    await click('start');await page.waitForSelector('#prefs[open]');
    assert.deepEqual(errors,[]);
    console.log(engine.name(),'passed');
  }finally{await browser.close()}
}
try{for(const engine of [chromium,webkit])await run(engine)}finally{server.close()}
