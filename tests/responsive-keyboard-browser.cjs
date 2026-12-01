'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {createServer}=require('../serve.js');
const {openApp}=require('./browser-test-helpers.cjs');
test('landscape keyboard correction scrolls a real document field without changing its value',{timeout:60000},async()=>{
  const server=createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const url='http://127.0.0.1:'+server.address().port,browser=await webkit.launch();
  try{
    const context=await browser.newContext({viewport:{width:750,height:292},hasTouch:true,isMobile:true,deviceScaleFactor:3,serviceWorkers:'block'});
    await context.route('**/*',r=>new URL(r.request().url()).origin===url?r.continue():r.abort());
    const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
    // A desktop engine cannot summon iOS's system keyboard. Replay only the
    // externally supplied viewport metrics; DOM geometry/scrolling stay real.
    await p.addInitScript(()=>{const v=new EventTarget();Object.assign(v,{width:750,height:292,offsetTop:0,offsetLeft:0,scale:1});Object.defineProperty(window,'visualViewport',{value:v});});
    await openApp(p,url+'/#other-reference');await p.locator('.wrap').waitFor({state:'visible'});
    await p.waitForFunction(()=>window.OTHER_REFERENCE_UI);
    await p.evaluate(()=>window.OTHER_REFERENCE_UI.openSection(window,'account-levels'));
    const field=p.locator('[data-exp-section="account-levels"] [data-exp-input="from"]');
    await field.scrollIntoViewIfNeeded();await field.focus();
    await p.evaluate(()=>{window.visualViewport.height=8;window.visualViewport.dispatchEvent(new Event('resize'));});
    await p.waitForFunction(()=>Math.abs(document.activeElement.getBoundingClientRect().top-24)<2);
    assert.equal(await field.inputValue(),'1');
    const after=await field.boundingBox();assert.ok(after.y>=16&&after.y+after.height<=80);
    const scrollBefore=await p.evaluate(()=>scrollY);
    await p.evaluate(()=>{window.visualViewport.height=292;window.visualViewport.dispatchEvent(new Event('resize'));});
    await p.waitForTimeout(500);assert.equal(await p.evaluate(()=>scrollY),scrollBefore);
    assert.deepEqual(errors,[]);await context.close();
  }finally{await browser.close();await new Promise(r=>server.close(r));}
});
