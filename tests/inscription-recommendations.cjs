const {test,before,after,afterEach}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {createServer}=require('../serve.js');
const {openApp,getAccountItem}=require('./browser-test-helpers.cjs');
let browser,server,url;
const scriptErrors=[];
afterEach(()=>assert.deepEqual(scriptErrors.splice(0),[],'no uncaught browser errors'));
before(async()=>{server=createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));url='http://127.0.0.1:'+server.address().port;browser=await chromium.launch({channel:'msedge',headless:true});});
after(async()=>{if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));});
async function pageFor(width=1440,touch=false){
  const page=await browser.newPage({viewport:{width,height:950},hasTouch:touch,serviceWorkers:'block'});page.setDefaultTimeout(8000);
  page.on('pageerror',error=>scriptErrors.push(error.message));
  await page.route('**/*',r=>['127.0.0.1','localhost'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
  await openApp(page,url,{waitUntil:'load'});
  await page.evaluate(()=>document.querySelector('[data-partition="inscription"]').click());return page;
}
async function choose(s,name){await s.locator('[data-craft-field="search"]').fill(name);await s.locator('[data-craft-action="choose-disciple"]').filter({hasText:name}).first().click();}
for(const width of [390,768,1440])test(width+' reference searches exact ID and filters heaven/dun without writing progress',async()=>{
  const page=await pageFor(width);try{
    const saved=await getAccountItem(page,'qinshi_inscription_progress_v2');
    await page.locator('#inscription-modes [data-mode="reference"]').click();
    const ref=page.locator('#inscription-reference');await ref.locator('[data-ref-tab="recommendations"]').click();
    await ref.locator('[data-rec-search]').fill('10103');
    assert.equal(await ref.locator('[data-rec-row]').count(),5);
    assert.equal(await ref.locator('[data-rec-row] td:first-child').first().innerText(),'10103');
    await page.screenshot({path:'outputs/inscription-recommendations-20261202/reference-'+width+'.png',fullPage:true});
    assert.match(await ref.innerText(),/12%护盾（高档）.*10%护盾（中档）.*6%技免（高档）/s);
    await ref.locator('[data-rec-prefix]').selectOption('天机');assert.equal(await ref.locator('[data-rec-row]').count(),1);
    await ref.locator('[data-rec-dun]').selectOption('龙遁');assert.equal(await ref.locator('[data-rec-row]').count(),0);
    assert.equal(await getAccountItem(page,'qinshi_inscription_progress_v2'),saved);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  }finally{await page.close();}
});
test('path recommendation application fills exact goal, filters from either upper control, auto queries and clears safely',async()=>{
  const page=await pageFor();try{
    await page.locator('[data-mode="crafting-paths"]').click();const s=page.locator('#inscription-crafting-paths');
    await s.locator('[data-craft-action="recommendations"]').click();assert.match(await s.innerText(),/请先搜索并选择弟子/);
    await choose(s,'神隐虎季布');
    assert.equal(await s.locator('[data-craft-field="slot"]').isDisabled(),false,'first suggestion click after an alert must select the disciple');
    await s.locator('[data-craft-action="recommendations"]').click();
    assert.equal(await s.locator('[data-rec-group]').count(),5,await s.locator('[data-craft-recommendations]').innerText()+' / '+await s.locator('[data-craft-action="recommendations"]').getAttribute('aria-expanded')+' / '+await s.locator('[data-craft-status]').innerText());
    await s.locator('[data-craft-field="dun"]').selectOption('云遁');assert.equal(await s.locator('[data-rec-group]').count(),2);
    await s.locator('[data-craft-field="slot"]').selectOption('天机|云遁');assert.equal(await s.locator('[data-rec-group]').count(),1);
    const first=s.locator('[data-craft-action="apply-recommendation"]').first();await first.click();
    await page.screenshot({path:'outputs/inscription-recommendations-20261202/path-desktop.png'});
    assert.equal(await s.locator('[data-craft-field="quality"]').inputValue(),'o2');
    assert.equal(await s.locator('[data-craft-field="slot"]').inputValue(),'天机|云遁');
    assert.equal(await s.locator('[data-craft-field="attr"]').evaluateAll(nodes=>nodes.map(n=>n.value).filter(Boolean).length),3);
    await s.locator('.craft-strategy').first().waitFor();
    const savedGoal=await getAccountItem(page,'qinshi_inscription_locator_paths_direct_v1');
    await s.locator('[data-craft-field="dun"]').selectOption('龙遁');
    assert.equal(await getAccountItem(page,'qinshi_inscription_locator_paths_direct_v1'),savedGoal,'recommendation filter must not mutate saved target or invalidate the current route');
    assert.ok(await s.locator('.craft-strategy').count()>0);
    await s.locator('[data-craft-action="recommendations"]').click();
    assert.equal(await s.locator('[data-craft-field="slot"]').inputValue(),'天机|云遁','closing recommendations restores goal controls');
    await s.locator('[data-craft-action="clear-options"]').click();
    assert.equal(await s.locator('[data-craft-recommendations]').isVisible(),false);
    assert.equal(await s.locator('.craft-strategy').count(),0);
    await choose(s,'神小黎');await s.locator('[data-craft-action="recommendations"]').click();
    await s.locator('[data-craft-field="slot"]').selectOption('天相|神遁');
    assert.equal(await s.locator('[data-craft-action="apply-recommendation"]').count(),2);
    const bounds=await s.locator('[data-craft-action="recommendations"],[data-craft-action="clear-options"]').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().x));assert.ok(bounds[0]<bounds[1]);
  }finally{await page.close();}
});
test('simulation recommendation uses existing guarded apply flow without crediting inventory or personal progress',async()=>{
  const page=await pageFor();try{
    const progress=await getAccountItem(page,'qinshi_inscription_progress_v2');
    await page.locator('[data-mode="crafting-simulator"]').click();const s=page.locator('#inscription-crafting-simulator');
    await choose(s,'神天宗晓梦');await s.locator('[data-craft-action="recommendations"]').click();
    await s.locator('[data-craft-field="slot"]').selectOption('天梁|神遁');await s.locator('[data-craft-action="apply-recommendation"]').click();
    const state=await page.evaluate(()=>window.InscriptionCraftingState.createWorkbench(window.QinshiAccounts).inspect().state);
    assert.equal(state.target.slot,'天梁|神遁');assert.deepEqual(state.target.attrs,['PVP速','PVP速','PVP伤害']);
    assert.equal(state.lab.lots.length,0);
    assert.equal(await getAccountItem(page,'qinshi_inscription_progress_v2'),progress);
    await s.locator('[data-sim-material="0"][data-sim-term="0"]').selectOption('PVP伤害:M');
    const before=await getAccountItem(page,'qinshi_inscription_crafting_v1');
    await choose(s,'神凤吟弄玉');
    await s.locator('[data-craft-field="slot"]').selectOption('天相|鬼遁');
    let dialogs=0;page.once('dialog',async d=>{dialogs++;await d.dismiss();});
    await s.locator('[data-craft-action="apply-recommendation"]').click();
    assert.equal(dialogs,1,'incompatible simulated materials still require explicit confirmation');
    assert.equal(await getAccountItem(page,'qinshi_inscription_crafting_v1'),before,'cancel keeps exact simulation bytes');
  }finally{await page.close();}
});
test('mobile recommendation changes disciple without stale schemes and applies orange-two goal from another quality',async()=>{
  const page=await pageFor(390);try{
    await page.locator('[data-mode="crafting-paths"]').click();const s=page.locator('#inscription-crafting-paths');
    await choose(s,'神荆轲');await s.locator('[data-craft-action="recommendations"]').click();
    await s.locator('[data-craft-field="quality"]').selectOption('p1');
    await s.locator('[data-craft-field="slot"]').selectOption('天机|虎遁');
    assert.match(await s.locator('[data-craft-recommendations]').innerText(),/12%血（高档）/);
    await s.locator('[data-craft-action="apply-recommendation"]').click();
    assert.equal(await s.locator('[data-craft-field="quality"]').inputValue(),'o2');
    await page.screenshot({path:'outputs/inscription-recommendations-20261202/path-mobile.png'});
    await s.locator('.craft-strategy').first().waitFor();
    await choose(s,'神李斯');assert.equal(await s.locator('[data-craft-action="apply-recommendation"]').count(),0);
    assert.match(await s.locator('[data-craft-recommendations]').innerText(),/暂无推荐/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  }finally{await page.close();}
});
for(const mode of ['paths','simulator'])test(mode+' applied recommendation toggles to cancel and restores all schemes without undoing target or scene',async()=>{
  const page=await pageFor();try{
    await page.locator('[data-mode="crafting-'+mode+'"]').click();const s=page.locator('#inscription-crafting-'+mode);
    await choose(s,'神隐虎季布');await s.locator('[data-craft-action="recommendations"]').click();
    await s.locator('[data-craft-field="slot"]').selectOption('天机|云遁');
    await s.locator('[data-craft-action="apply-recommendation"]').first().click();
    if(mode==='paths')await s.locator('.craft-strategy').first().waitFor();
    assert.equal(await s.locator('[data-craft-action="cancel-recommendation"]').count(),1);
    assert.equal(await s.locator('[data-craft-action="cancel-recommendation"]').innerText(),'取消应用');
    const queryKey='qinshi_inscription_locator_'+(mode==='paths'?'paths':'simulator')+'_direct_v1';
    const query=await getAccountItem(page,queryKey),scene=await getAccountItem(page,'qinshi_inscription_crafting_v1');
    const attrs=await s.locator('[data-craft-field="attr"]').evaluateAll(nodes=>nodes.map(n=>n.value));
    await s.locator('[data-craft-action="cancel-recommendation"]').click();
    assert.equal(await s.locator('[data-rec-group]').count(),5);
    assert.equal(await s.locator('[data-craft-action="cancel-recommendation"]').count(),0);
    assert.equal(await s.locator('[data-craft-field="slot"]').inputValue(),'');
    assert.equal(await s.locator('[data-craft-field="dun"]').inputValue(),'');
    assert.deepEqual(await s.locator('[data-craft-field="attr"]').evaluateAll(nodes=>nodes.map(n=>n.value)),attrs);
    assert.equal(await getAccountItem(page,queryKey),query,'cancel is a display-only operation');
    assert.equal(await getAccountItem(page,'qinshi_inscription_crafting_v1'),scene,'cancel never rolls back simulated stock or history');
    if(mode==='paths')assert.ok(await s.locator('.craft-strategy').count()>0);
    await s.locator('[data-craft-field="slot"]').selectOption('天机|云遁');
    await s.locator('[data-craft-action="apply-recommendation"]').first().click();
    assert.equal(await s.locator('[data-craft-action="cancel-recommendation"]').count(),1,'same target can be applied again after cancellation');
  }finally{await page.close();}
});

for(const width of [320,402,820,1180])test(width+' recommendation filters stay compact and application toggle reserves its touch target width',async()=>{
  const page=await pageFor(width);try{
    await page.locator('#inscription-modes [data-mode="reference"]').click();const ref=page.locator('#inscription-reference');
    await ref.locator('[data-ref-tab="recommendations"]').click();await ref.locator('[data-rec-search]').fill('10103');
    const filters=await ref.locator('[data-rec-prefix],[data-rec-dun],[data-rec-search]').evaluateAll(nodes=>nodes.map(n=>{const b=n.getBoundingClientRect();return {x:b.x,y:b.y,width:b.width};}));
    assert.ok(Math.abs(filters[0].y-filters[1].y)<2,'heaven and dun should share a row');
    if(width<=600)assert.ok(filters[2].y>filters[0].y&&filters[2].width>filters[0].width,'search uses the full next row');
    const cellWidth=await ref.locator('[data-rec-row] td:last-child').first().evaluate(n=>n.getBoundingClientRect().width);
    assert.ok(cellWidth>=420,'scroll locally rather than collapsing multi-term schemes into very tall rows');
    await page.locator('[data-mode="crafting-paths"]').click();const s=page.locator('#inscription-crafting-paths');
    await choose(s,'神隐虎季布');await s.locator('[data-craft-action="recommendations"]').click();await s.locator('[data-craft-field="slot"]').selectOption('天机|云遁');
    const before=await s.locator('[data-craft-action="apply-recommendation"]').first().boundingBox();
    const rowHeight=await s.locator('.craft-recommendation-row').first().evaluate(n=>n.getBoundingClientRect().height);
    await s.locator('[data-craft-action="apply-recommendation"]').first().click();
    const after=await s.locator('[data-craft-action="cancel-recommendation"]').boundingBox();
    assert.ok(Math.abs(before.width-after.width)<1,'label change must not squeeze the recommendation terms');
    assert.ok(after.height>=44&&after.height<=60);
    assert.ok(Math.abs(await s.locator('.craft-recommendation-row').first().evaluate(n=>n.getBoundingClientRect().height)-rowHeight)<1,'row height is stable when applying');
  }finally{await page.close();}
});

for(const width of [1180,1366])test(width+' touch tablet keeps recommendation filters comfortably tappable',async()=>{
  const page=await pageFor(width,true);try{
    await page.locator('[data-mode="crafting-paths"]').click();const s=page.locator('#inscription-crafting-paths');
    await choose(s,'神隐虎季布');await s.locator('[data-craft-action="recommendations"]').click();
    const heights=await s.locator('.craft-filters input,.craft-filters select').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().height));
    assert.ok(heights.every(h=>h>=44),'all touch filters must be at least 44 CSS px: '+heights.join(','));
  }finally{await page.close();}
});

test('failed route calculation still allows cancelling the already saved recommendation and returning to all schemes',async()=>{
  const page=await pageFor();try{
    await page.route('**/inscription-path-worker.js*',route=>route.abort());
    await page.locator('[data-mode="crafting-paths"]').click();const s=page.locator('#inscription-crafting-paths');
    await choose(s,'神隐虎季布');await s.locator('[data-craft-action="recommendations"]').click();await s.locator('[data-craft-field="slot"]').selectOption('天机|云遁');
    await s.locator('[data-craft-action="apply-recommendation"]').first().click();
    await s.locator('[data-craft-status]').filter({hasText:'无法启动或完成路线计算'}).waitFor();
    assert.equal(await s.locator('[data-craft-action="cancel-recommendation"]').count(),1,'target application is separate from route calculation');
    const saved=await getAccountItem(page,'qinshi_inscription_locator_paths_direct_v1');
    await s.locator('[data-craft-action="cancel-recommendation"]').click();
    assert.equal(await s.locator('[data-rec-group]').count(),5);
    assert.equal(await getAccountItem(page,'qinshi_inscription_locator_paths_direct_v1'),saved);
  }finally{await page.close();}
});

test('switching synthetic accounts resets temporary recommendation filters and respects an occupied editing lease',async()=>{
  const page=await pageFor();try{
    await page.locator('[data-mode="crafting-paths"]').click();const s=page.locator('#inscription-crafting-paths');
    await choose(s,'神隐虎季布');await s.locator('[data-craft-action="recommendations"]').click();await s.locator('[data-craft-field="dun"]').selectOption('云遁');
    await page.evaluate(()=>{const b=QinshiAccounts.createAccount({name:'推荐测试B',server:'测试服'});QinshiAccounts.bindAccount(b.id);InscriptionCraftingUI.activate('crafting-paths',true);});
    assert.equal(await s.locator('[data-craft-recommendations]').isVisible(),false);
    await choose(s,'神荆轲');await s.locator('[data-craft-action="recommendations"]').click();assert.equal(await s.locator('[data-rec-group]').count(),5);
    const before=await getAccountItem(page,'qinshi_inscription_locator_paths_direct_v1'),simulation=await getAccountItem(page,'qinshi_inscription_crafting_v1');
    await page.evaluate(()=>{const id=QinshiAccounts.currentAccount().id;localStorage.setItem(QinshiAccountLeaseApi.LEASE_PREFIX+id,JSON.stringify({accountId:id,ownerTabId:'other-test-tab',token:'test-lease',renewedAt:Date.now(),expiresAt:Date.now()+60000}));QinshiAccountLease.refresh(id);});
    await s.locator('[data-craft-action="apply-recommendation"]').first().click();
    assert.match(await s.locator('[data-craft-status]').innerText(),/只读|存储拒绝/);
    assert.equal(await getAccountItem(page,'qinshi_inscription_locator_paths_direct_v1'),before);
    assert.equal(await getAccountItem(page,'qinshi_inscription_crafting_v1'),simulation);
  }finally{await page.close();}
});
