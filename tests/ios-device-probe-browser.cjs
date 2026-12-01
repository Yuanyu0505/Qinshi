'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {createPreviewServer,createControllerServer}=require('../tools/ios-device-preview.cjs');
const {openApp}=require('./browser-test-helpers.cjs');
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function listen(s){await new Promise(r=>s.listen(0,'127.0.0.1',r));return 'http://127.0.0.1:'+s.address().port;}
async function until(fn){for(let i=0;i<60;i++){const value=await fn();if(value)return value;await pause(250);}throw new Error('Probe response timeout');}
test('WebKit preview collects real rendered geometry after lazy reference loading',{timeout:60000},async()=>{
  const preview=createPreviewServer({audit:true}),url=await listen(preview),controller=createControllerServer(preview),control=await listen(controller),browser=await webkit.launch();
  try{
    const context=await browser.newContext({viewport:{width:402,height:681},isMobile:true,hasTouch:true,deviceScaleFactor:3,serviceWorkers:'block'});
    await context.route('**/*',r=>new URL(r.request().url()).origin===url?r.continue():r.abort());
    const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await openApp(page,url);await page.locator('.wrap').waitFor({state:'visible'});
    const session=await until(async()=> (await(await fetch(control+'/status')).json()).find(s=>s.latest?.ready));
    for(const command of [{action:'reference',target:'account-levels'},{action:'reference',target:'zhulu'},{action:'keyboard-target'},{action:'forge-query'}]){
      const sent=await(await fetch(control+'/command',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({client:session.id,...command})})).json();
      const report=await until(async()=> (await(await fetch(control+'/reports?client='+session.id)).json()).find(r=>r.commandId===sent.id));
      assert.equal(report.kind,'command');assert.equal(report.ready,true);assert.equal(report.cssLoaded,true);assert.ok(report.controls.length>0);
      assert.equal(report.pageWidth,402);assert.ok(report.controls.every(c=>!c.offscreen&&!c.clipped));assert.deepEqual(report.forms,[]);
    }
    assert.deepEqual(errors,[]);await context.close();
  }finally{await browser.close();await new Promise(r=>controller.close(r));await new Promise(r=>preview.close(r));}
});
