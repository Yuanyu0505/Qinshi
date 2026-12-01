'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {createServer}=require('../serve.js');
const {openApp}=require('./browser-test-helpers.cjs');
let server,browser,url;
before(async()=>{server=createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));url='http://127.0.0.1:'+server.address().port;browser=await chromium.launch({channel:'msedge',headless:true});fs.mkdirSync('outputs/tool-manual',{recursive:true});});
after(async()=>{await browser?.close();if(server)await new Promise(r=>server.close(r));});
async function open(width){
  const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
  await context.route('**/*',r=>new URL(r.request().url()).origin===url?r.continue():r.abort());
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(7000);
  await openApp(page,url+'/#other-reference');await page.locator('[data-ref-section="tool-manual"]').click();
  await page.locator('[data-manual-query]').waitFor();return {context,page,errors};
}
const savedData=()=>JSON.stringify(Object.keys(localStorage).filter(k=>k.startsWith('qinshi_')&&!k.includes('lease')).sort().map(k=>[k,localStorage.getItem(k)]));
for(const width of [1440,390,320])test(width+': 说明书目录、全文筛选、折叠和清除保持可读与输入焦点',async()=>{
  const {context,page,errors}=await open(width);
  try{
    assert.equal(await page.locator('.manual-section-group').count(),38);
    await page.locator('[data-manual-section]').selectOption('formations');
    await page.locator('[data-manual-type]').selectOption('calculation');
    const input=page.locator('[data-manual-query]');await input.fill('144');
    assert.equal(await page.locator('[data-manual-article]').count(),1);
    assert.match(await page.locator('[data-manual-results]').innerText(),/高级参数[\s\S]*144/);
    assert.equal(await input.evaluate(n=>n===document.activeElement),true);
    assert.equal(await page.locator('details[data-manual-article]').getAttribute('open'),'');
    await page.locator('[data-manual-expand]').click();assert.equal(await page.locator('details[data-manual-article][open]').count(),0);
    await page.locator('[data-manual-expand]').click();assert.equal(await page.locator('details[data-manual-article][open]').count(),1);
    await input.fill('<img src=x onerror=alert(1)>');
    assert.equal(await page.locator('[data-manual-article]').count(),0);assert.match(await page.locator('[data-manual-results]').innerText(),/没有符合条件/);
    assert.equal(await page.locator('[data-manual-results] img').count(),0);
    await page.locator('[data-manual-clear]').click();assert.equal(await input.inputValue(),'');
    assert.equal(await page.locator('[data-manual-section]').inputValue(),'');assert.equal(await page.locator('[data-manual-type]').inputValue(),'');
    await page.locator('[data-manual-section]').selectOption('inscription');
    await input.fill('返回上一步');assert.match(await page.locator('[data-manual-results]').innerText(),/返还其消耗/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    await page.screenshot({path:'outputs/tool-manual/reading-'+width+'.png',fullPage:true});
    assert.deepEqual(errors,[]);
  }finally{await context.close();}
});
test('主分区跳转返回恢复筛选、展开、焦点与位置，且不修改账号数据',async()=>{
  const {context,page,errors}=await open(1440);
  try{
    const before=await page.evaluate(savedData);
    await page.locator('[data-manual-section]').selectOption('atlas');
    await page.locator('[data-manual-query]').fill('库存');
    const button=page.locator('[data-manual-visit="atlas-save"]');await button.scrollIntoViewIfNeeded();
    const scroll=await page.evaluate(()=>scrollY);
    await button.click();await page.locator('#partition-atlas').waitFor({state:'visible'});
    await page.locator('[data-manual-return]').click();
    await page.locator('[data-manual-query]').waitFor();
    assert.equal(await page.locator('[data-manual-section]').inputValue(),'atlas');assert.equal(await page.locator('[data-manual-query]').inputValue(),'库存');
    assert.equal(await page.locator('[data-manual-visit="atlas-save"]').evaluate(n=>n===document.activeElement),true);
    assert.ok(Math.abs(await page.evaluate(()=>scrollY)-scroll)<3);
    assert.equal(await page.locator('[data-manual-article="atlas-save"]').getAttribute('open'),'');
    assert.equal(await page.evaluate(savedData),before);assert.deepEqual(errors,[]);
  }finally{await context.close();}
});
test('其他资料内部跳转和返回不丢失说明书，会跳转每个合法分区',async()=>{
  const {context,page,errors}=await open(390);
  try{
    await page.locator('[data-manual-section]').selectOption('sage');
    await page.locator('[data-manual-query]').fill('商城');
    await page.locator('[data-manual-visit="sage-shopping"]').click();
    await page.locator('[data-exp-section="sage"]').waitFor();
    await page.locator('[data-manual-return]').click();
    assert.equal(await page.locator('[data-manual-section]').inputValue(),'sage');assert.equal(await page.locator('[data-manual-query]').inputValue(),'商城');
    // Route every section through the same real app boundary, without clicking any save or calculation action.
    const targets=await page.evaluate(()=>window.TOOL_MANUAL_DATA.sections.map(s=>({id:s.id,article:window.TOOL_MANUAL_DATA.articles.find(a=>a.section===s.id).id,destination:s.destination})));
    for(const target of targets){
      await page.locator('[data-manual-clear]').click();await page.locator('[data-manual-section]').selectOption(target.id);
      const details=page.locator('[data-manual-article="'+target.article+'"]');await details.locator('summary').click();
      await page.locator('[data-manual-visit="'+target.article+'"]').click();
      await page.locator('#partition-'+target.destination.partition).waitFor({state:'visible'});
      await page.locator('[data-manual-return]').click();await page.locator('[data-manual-query]').waitFor();
      assert.equal(await page.locator('[data-manual-section]').inputValue(),target.id);
    }
    assert.deepEqual(errors,[]);
  }finally{await context.close();}
});
test('快速离开惰性目标不执行过时跳转，长下拉与键盘可用',async()=>{
  const {context,page,errors}=await open(1440);
  try{
    await page.locator('[data-manual-section]').click();await page.locator('.qin-select-popover').waitFor();
    const popup=page.locator('.qin-select-popover');assert.ok((await popup.boundingBox()).height<600);
    await page.keyboard.press('Escape');await page.locator('[data-manual-section]').selectOption('machine-beasts');
    await page.locator('[data-manual-article="beast-progress"] summary').click();
    await page.evaluate(()=>{document.querySelector('[data-manual-visit="beast-progress"]').click();document.querySelector('.tabs [data-partition="atlas"]').click();});
    await page.locator('#partition-atlas').waitFor({state:'visible'});
    await page.waitForFunction(()=>window.QinshiPartitionLoader.isReady('machine-beasts'));
    assert.equal(await page.locator('#partition-atlas').isVisible(),true);
    await page.locator('[data-manual-return]').click();await page.locator('[data-manual-query]').waitFor();
    assert.equal(await page.locator('[data-manual-section]').inputValue(),'machine-beasts');assert.deepEqual(errors,[]);
  }finally{await context.close();}
});
test('说明书内部目标等待期间返回目录，不被旧跳转重新打开子区',async()=>{
  const {context,page}=await open(1440);
  try{
    await page.locator('[data-manual-section]').selectOption('sage');
    await page.locator('[data-manual-article="sage-shopping"] summary').click();
    await page.evaluate(()=>{document.querySelector('[data-manual-visit="sage-shopping"]').click();document.querySelector('.tool-manual [data-ref-home]').click();});
    await page.locator('.ref-index').waitFor();
    assert.equal(await page.locator('[data-exp-section="sage"]').count(),0);
    await page.locator('[data-manual-return]').click();await page.locator('[data-manual-query]').waitFor();
  }finally{await context.close();}
});
test('首次惰性加载失败可重试，中文输入合成结束后检索且不丢输入节点',async()=>{
  const context=await browser.newContext({serviceWorkers:'block'}),page=await context.newPage();page.setDefaultTimeout(7000);
  try{
    let fail=true;await page.route('**/data/tool-manual.js?*',r=>{if(fail){fail=false;return r.abort();}return r.continue();});
    await openApp(page,url+'/#atlas');await page.locator('.tabs [data-partition="other-reference"]').click();
    await page.locator('.partition-load-status').filter({hasText:'分区加载失败'}).waitFor();
    await page.locator('.tabs [data-partition="other-reference"]').click();await page.locator('[data-ref-section="tool-manual"]').click();
    const input=page.locator('[data-manual-query]');
    await input.focus();await input.evaluate(n=>{n.dataset.original='yes';n.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));n.value='累计消费';n.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:true}));});
    assert.equal(await page.locator('.manual-section-group').count(),38);
    await input.evaluate(n=>n.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true})));
    assert.equal(await input.getAttribute('data-original'),'yes');assert.equal(await input.evaluate(n=>n===document.activeElement),true);
    assert.match(await page.locator('[data-manual-results]').innerText(),/累计消费/);
    assert.ok(await page.locator('.manual-section-group').count()<38);
  }finally{await context.close();}
});
test('PWA安装缓存后首次离线打开说明书仍可筛选并跳转返回',async()=>{
  const context=await browser.newContext({serviceWorkers:'allow'}),page=await context.newPage();page.setDefaultTimeout(20000);
  try{
    await openApp(page,url+'/#atlas');
    await page.evaluate(async()=>{await navigator.serviceWorker.ready;if(!navigator.serviceWorker.controller)await new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',r,{once:true}));});
    await context.setOffline(true);
    await page.locator('.tabs [data-partition="other-reference"]').click();
    await page.locator('[data-ref-section="tool-manual"]').click();
    await page.locator('[data-manual-section]').selectOption('atlas');await page.locator('[data-manual-query]').fill('库存');
    await page.locator('[data-manual-visit="atlas-save"]').click();await page.locator('#partition-atlas').waitFor({state:'visible'});
    await page.locator('[data-manual-return]').click();
    assert.equal(await page.locator('[data-manual-query]').inputValue(),'库存');
    assert.equal(await page.locator('.tool-manual').isVisible(),true);
  }finally{await context.close();}
});
test('慢主分区加载期间返回目录并打开子资料，不会被旧说明书跳转抢走',async()=>{
  const {context,page}=await open(1440);let release;
  const gate=new Promise(r=>release=r);let started;const requestStarted=new Promise(r=>started=r);
  try{
    await page.route('**/js/machine-beasts.js?*',async route=>{started();await gate;await route.continue();});
    await page.locator('[data-manual-section]').selectOption('machine-beasts');
    await page.locator('[data-manual-article="beast-progress"] summary').click();await page.locator('[data-manual-visit="beast-progress"]').click();
    await requestStarted;
    await page.locator('.tool-manual [data-ref-home]').click();await page.locator('[data-ref-section="fishing"]').click();
    release();await page.waitForFunction(()=>window.QinshiPartitionLoader.isReady('machine-beasts'));
    assert.equal(await page.locator('#partition-other-reference').isVisible(),true);
    assert.equal(await page.locator('[data-exp-section="fishing"]').isVisible(),true);
    await page.locator('[data-manual-return]').click();assert.equal(await page.locator('[data-manual-section]').inputValue(),'machine-beasts');
  }finally{release();await context.close();}
});
test('从说明书首次进入秘境仅呈现过期状态，不持久化清理旧来源记录',async()=>{
  const {context,page}=await open(1440);
  try{
    const raw=await page.evaluate(async()=>{
      await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='data/secret-realm.js';script.onload=resolve;script.onerror=reject;document.head.append(script);});
      await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='js/secret-realm-core.js';script.onload=resolve;script.onerror=reject;document.head.append(script);});
      let state=window.SECRET_REALM_CORE.createDefault(window.SECRET_REALM_DATA);
      state=window.SECRET_REALM_CORE.setStartDate(state,'gaoyue',2,'2026-01-01',new Date('2025-12-31').getTime(),window.SECRET_REALM_DATA);
      const raw=JSON.stringify(state);window.QinshiAccounts.setItem('qinshi_secret_realms_v1',raw);return raw;
    });
    await page.locator('[data-manual-section]').selectOption('secret-realm');
    await page.locator('[data-manual-article="realm-progress"] summary').click();await page.locator('[data-manual-visit="realm-progress"]').click();
    await page.locator('#secret-realm-content').waitFor();
    assert.equal(await page.evaluate(()=>window.QinshiAccounts.getItem('qinshi_secret_realms_v1')),raw);
    await page.locator('[data-manual-return]').click();
    await page.locator('.tabs [data-partition="secret-realm"]').click();
    assert.notEqual(await page.evaluate(()=>window.QinshiAccounts.getItem('qinshi_secret_realms_v1')),raw,'normal navigation retains automatic date maintenance');
  }finally{await context.close();}
});
test('从说明书回到魂店不删除旧需求，正常入口仍按规则清理',async()=>{
  const {context,page}=await open(1440);
  try{
    await page.locator('.tabs [data-partition="forbidden"]').click();
    await page.locator('[data-forbidden-module="soul-shop"]').click();
    await page.locator('.tabs [data-partition="other-reference"]').click();
    const raw=await page.evaluate(()=>{
      const period=window.SOUL_SHOP_DATA.occurrences.find(p=>window.FORBIDDEN.statusFor(p,new Date())==='history');
      if(!period)throw Error('Expected a historical soul-shop period');
      const raw=JSON.stringify({version:1,events:{[period.id]:[period.disciples[0].name]}});window.QinshiAccounts.setItem('qinshi_soul_shop_needs_v1',raw);return raw;
    });
    await page.locator('[data-manual-section]').selectOption('forbidden');await page.locator('[data-manual-article="soul-shop"] summary').click();
    await page.locator('[data-manual-visit="soul-shop"]').click();await page.locator('#soul-shop-panel').waitFor({state:'visible'});
    assert.equal(await page.evaluate(()=>window.QinshiAccounts.getItem('qinshi_soul_shop_needs_v1')),raw);
    await page.locator('[data-manual-return]').click();await page.locator('.tabs [data-partition="forbidden"]').click();
    assert.notEqual(await page.evaluate(()=>window.QinshiAccounts.getItem('qinshi_soul_shop_needs_v1')),raw);
  }finally{await context.close();}
});
test('长文阅读跨区返回恢复非零滚动位置',async()=>{
  const {context,page}=await open(390);
  try{
    await page.locator('[data-manual-section]').selectOption('inscription');await page.locator('[data-manual-expand]').click();
    const button=page.locator('[data-manual-visit="inscription-undo"]');await button.scrollIntoViewIfNeeded();
    const scroll=await page.evaluate(()=>scrollY);assert.ok(scroll>1000);
    await button.click();await page.locator('#partition-inscription').waitFor({state:'visible'});await page.locator('[data-manual-return]').click();
    assert.ok(Math.abs(await page.evaluate(()=>scrollY)-scroll)<3);
    assert.equal(await page.locator('[data-manual-article][open]').count(),5);
  }finally{await context.close();}
});
test('说明书预览过期禁地需求不保存，之后正常进入仍会完成历史清理',async()=>{
  const {context,page}=await open(1440);
  try{
    await page.locator('.tabs [data-partition="forbidden"]').click();
    await page.locator('[data-forbidden-select][data-forbidden-type="disciple"]').first().click();
    const raw=await page.evaluate(()=>window.QinshiAccounts.getItem('qinshi_forbidden_needs_v2'));
    assert.ok(raw&&Object.keys(JSON.parse(raw).events).length>0);
    await page.locator('.tabs [data-partition="other-reference"]').click();await page.locator('[data-manual-section]').selectOption('forbidden');
    await page.locator('[data-manual-article="forbidden-browse"] summary').click();
    await page.clock.setSystemTime(new Date('2029-01-01T12:00:00+08:00'));
    await page.locator('[data-manual-visit="forbidden-browse"]').click();
    assert.equal(await page.evaluate(()=>window.QinshiAccounts.getItem('qinshi_forbidden_needs_v2')),raw);
    await page.locator('[data-manual-return]').click();await page.locator('.tabs [data-partition="forbidden"]').click();
    assert.equal(await page.evaluate(()=>Object.keys(JSON.parse(window.QinshiAccounts.getItem('qinshi_forbidden_needs_v2')).events).length),0);
  }finally{await context.close();}
});
