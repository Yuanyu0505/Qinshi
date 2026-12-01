'use strict';
const {test,before,after}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {createServer}=require('../serve.js'),{openApp}=require('./browser-test-helpers.cjs');
let server,browser,url;
before(async()=>{server=createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));url='http://127.0.0.1:'+server.address().port;browser=await chromium.launch({channel:'msedge',headless:true});});
after(async()=>{await browser?.close();if(server)await new Promise(r=>server.close(r));});
async function open(width){const c=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});await c.route('**/*',r=>new URL(r.request().url()).origin===url?r.continue():r.abort());const p=await c.newPage();p.setDefaultTimeout(6000);await openApp(p,url+'/#other-reference');await p.evaluate(()=>{window.QinshiAccounts.setItem('qinshi_forging_progress_v1',JSON.stringify({version:2,disciples:[{id:'wb-test',name:'测试弟子',items:[{id:'wb-eq',forgeName:'雷神锤',equipmentName:'雷神锤',quality:'orange',progress:2}]}]}));window.QinshiAccounts.setItem('qinshi_atlas_levels_v1',JSON.stringify({'t-0001':3}));});await p.reload({waitUntil:'networkidle'});await p.locator('.ref-index').waitFor();return {c,p};}
for(const width of [1440,390])test(width+': 新资料查询、导航和布局不写账号库存',async()=>{
 const {c,p}=await open(width);const errors=[];p.on('pageerror',e=>errors.push(e.message));try{
  const snapshot=()=>JSON.stringify(['qinshi_forging_progress_v1','qinshi_atlas_levels_v1','qinshi_six_halls_progress_v1'].map(k=>window.QinshiAccounts.getItem(k)));
  const before=await p.evaluate(snapshot);
  const oldForging=await p.evaluate(()=>JSON.stringify(window.FORGING_DATA));
  await p.locator('[data-ref-section="cards"]').click();
  await p.locator('.ref-column-menu > summary').click();await p.locator('[data-ref-table-option="cards-workbook"]').click();
  await p.locator('[data-wb-query]').fill('操练');
  assert.match(await p.locator('[data-wb-results]').innerText(),/基础合集1/);
  await p.locator('[data-wb-clear]').click();
  await p.locator('[data-wb-type]').selectOption('进阶');
  assert.equal(await p.locator('[data-wb-album]').count(),3);
  for(const album of await p.locator('[data-wb-album]').all()){
    assert.equal(await album.locator('.wb-album-card').count(),4);
    assert.match(await album.innerText(),/40级/);
  }
  assert.doesNotMatch(await p.locator('[data-wb-results]').innerText(),/存在差异/);
  await p.locator('[data-wb-type]').selectOption('命名卡册');
  assert.equal(await p.locator('[data-wb-album]').count(),9);
  for(const album of await p.locator('[data-wb-album]').all()){
    assert.equal(await album.locator('table').count(),1);
    assert.equal(await album.locator('.wb-album-card').count(),3);
    assert.equal(await album.locator('tbody tr').count(),4);
    assert.equal(await album.locator('.wb-album-cards').getAttribute('rowspan'),'4');
    assert.doesNotMatch(await album.innerText(),/单册消耗|×1|数量|等级与加成/);
    assert.deepEqual(await album.locator('thead th').allTextContents(),['所需卡片','卡册等级','属性','本档加成','比例','累计生效属性']);
    assert.ok(await album.locator('th,td').evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).textAlign==='justify')));
    for(const card of await album.locator('.wb-album-card').all()){
      const descriptor=await card.locator('span').innerText();
      const expected=descriptor.startsWith('普通')?'rgb(133, 189, 255)':descriptor.startsWith('稀有')?'rgb(210, 162, 255)':'rgb(212, 175, 55)';
      assert.equal(await card.evaluate(n=>getComputedStyle(n).color),expected);
      assert.equal(await card.locator('span').evaluate(n=>getComputedStyle(n).color),expected);
    }
  }
  await p.screenshot({path:'outputs/workbook-completion-20261130/albums-'+width+'.png'});
  await p.locator('[data-ref-home]').click();await p.locator('[data-ref-section="six-halls"]').click();
  await p.locator('[data-six-halls-mode="schedule"]').click();
  const schedule=p.locator('#six-halls-schedule');
  assert.deepEqual(await schedule.locator('[data-wb-year] option').allTextContents(),['2026年','2027年','2028年']);
  assert.equal(await schedule.locator('[data-wb-month] option').count(),13);
  await schedule.locator('[data-wb-year]').selectOption('2026');
  await schedule.locator('[data-wb-month]').selectOption('12');
  assert.equal(await schedule.locator('tbody tr').count(),5);
  assert.match(await schedule.locator('tbody').innerText(),/2026-11-30 至 2026-12-02/,'cross-month exchange remains visible in December');
  assert.ok(await schedule.locator('th,td').evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).textAlign==='justify')));
  await schedule.locator('[data-wb-clear]').click();
  assert.equal(await schedule.locator('[data-wb-month]').inputValue(),'');
  assert.equal(await schedule.locator('[data-wb-year]').inputValue(),'2026');
  await p.locator('[data-wb-year]').selectOption('2027');
  assert.match(await p.locator('[data-wb-results]').innerText(),/2027-01-04[\s\S]*烈山[\s\S]*原表记录/);
  await p.locator('[data-ref-home]').click();await p.locator('[data-ref-section="origins"]').click();
  assert.deepEqual(await p.locator('[data-ref-view] option').allTextContents(),['逐项卡片','原始对照表']);
  assert.equal(await p.locator('[data-ref-view]').inputValue(),'auto');
  const originToggle=p.locator('[data-ref-origin-toggle]');
  assert.equal(await originToggle.innerText(),'一键展开');
  const imageButton=p.locator('[data-ref-image]').last();
  assert.deepEqual(await originToggle.evaluate(n=>{const s=getComputedStyle(n);return [s.height,s.fontSize,s.padding];}),await imageButton.evaluate(n=>{const s=getComputedStyle(n);return [s.height,s.fontSize,s.padding];}));
  await originToggle.click();
  assert.equal(await p.locator('[data-ref-origin]:not([open])').count(),0);
  assert.equal(await originToggle.innerText(),'一键收起');
  await originToggle.click();
  assert.equal(await p.locator('[data-ref-origin][open]').count(),0);
  await p.locator('[data-ref-search]').fill('星魂');
  await originToggle.click();
  assert.ok(await p.locator('[data-ref-origin-name]').evaluateAll(nodes=>nodes.every(n=>{const s=getComputedStyle(n);return s.textDecorationLine==='none'&&s.fontSize==='15px';})));
  await p.locator('[data-ref-origin-name="星魂"]').first().click();
  await p.locator('#partition-atlas').waitFor({state:'visible'});
  assert.match(await p.locator('#atlas-search').inputValue(),/星魂/);
  assert.doesNotMatch(await p.locator('#atlas-results').innerText(),/极诣星魂/);
  await p.locator('#partition-atlas [data-item-navigation-back]').filter({hasText:'返回橙弟子来源'}).click();
  await p.locator('#partition-other-reference').waitFor({state:'visible'});
  assert.equal(await p.locator('[data-ref-search]').inputValue(),'星魂');
  assert.equal(await p.locator('[data-ref-origin]:not([open])').count(),0,'return restores expanded source cards');
  assert.equal(await originToggle.innerText(),'一键收起');
  await p.locator('[data-ref-view]').selectOption('table');
  assert.equal(await p.locator('[data-ref-origin-toggle]').count(),0);
  await p.locator('[data-ref-origin-name="星魂"]').first().click();
  await p.locator('#partition-atlas [data-item-navigation-back]').filter({hasText:'返回橙弟子来源'}).click();
  assert.equal(await p.locator('[data-ref-view]').inputValue(),'table');
  assert.equal(await p.locator('[data-ref-search]').inputValue(),'星魂');
  await p.locator('.ref-column-menu summary').click();
  await p.locator('[data-ref-table-option="origins-encounters"]').click();
  await p.locator('[data-ref-search]').fill('星魂');
  await p.locator('[data-ref-origin-name="星魂"]').first().click();
  await p.locator('#partition-atlas [data-item-navigation-back]').filter({hasText:'返回橙弟子来源'}).click();
  assert.equal(await p.locator('[data-ref-column-title]').innerText(),'奇遇');
  assert.equal(await p.locator('[data-ref-search]').inputValue(),'星魂');
  await p.locator('[data-partition="forging"]').click();
  await p.locator('#forge-view [data-view="query"]').click();
  await p.locator('#forge-mode [data-mode="material"]').click();
  await p.locator('#forge-search').fill('君临霸王枪');
  await p.locator('#forge-results .hit').first().waitFor();
  for(const [quality,color,background]of [['purple','rgb(255, 255, 255)','rgb(102, 48, 143)'],['orange','rgb(255, 255, 255)','rgb(201, 106, 24)']]){
    const token=p.locator('#forge-results .mat.material-token.mat-'+quality+':not(.hit)').first();
    assert.deepEqual(await token.evaluate(n=>{const s=getComputedStyle(n);return [s.color,s.backgroundColor,s.borderLeftWidth,s.fontWeight];}),[color,background,'2px','600']);
    assert.ok(await token.evaluate(n=>getComputedStyle(n).fontSize===getComputedStyle(n.closest('td')).fontSize));
  }
  assert.deepEqual(await p.locator('#forge-results .hit').first().evaluate(n=>{const s=getComputedStyle(n);return [s.backgroundColor,s.borderLeftWidth,s.fontWeight];}),['rgb(169, 45, 42)','2px','700']);
  assert.match(await p.locator('#forge-results thead').innerText(),/5锻→橙金/);
  assert.doesNotMatch(await p.locator('#forge-query').innerText(),/5→6锻/);
  assert.equal(await p.locator('#forge-query .summary-card h3').innerText(),'锻造材料总览');
  assert.ok(await p.locator('.forging-summary-table-wrap').evaluate(n=>n.scrollWidth<=n.clientWidth+2));
  assert.ok(await p.locator('#forge-query').evaluate(n=>{const results=n.querySelector('#forge-results'),summary=results.nextElementSibling;return summary.getBoundingClientRect().top-results.getBoundingClientRect().bottom>=28;}));
  await p.locator('#forge-mode [data-mode="main"]').click();
  const orangeMain=p.locator('#forge-results');
  assert.ok(await orangeMain.locator('.mat-purple.material-token').count()>0);
  assert.ok(await orangeMain.locator('.mat-orange.material-token').count()>0);
  for(const [quality,background]of [['purple','rgb(102, 48, 143)'],['orange','rgb(201, 106, 24)']]){
    assert.deepEqual(await orangeMain.locator('.mat-'+quality+'.material-token').first().evaluate(n=>{const s=getComputedStyle(n);return [s.color,s.backgroundColor,s.borderLeftWidth,s.fontWeight];}),['rgb(255, 255, 255)',background,'2px','600']);
  }
  await p.locator('#forge-view [data-view="purple"]').click();
  assert.equal(await p.locator('#forge-view [data-view="query"]').innerText(),'橙装查询');
  assert.equal(await p.locator('#forge-view [data-view="purple"]').innerText(),'紫装查询');
  await p.locator('#forge-purple-reference [data-wb-query]').fill('木剑');
  const forge=p.locator('#forge-purple-reference');
  assert.doesNotMatch(await forge.locator('[data-wb-results]').innerText(),/资料缺失|缺失阶段|已知阶段/);
  const wood=forge.locator('[data-wb-forge-result="木剑"]');
  assert.deepEqual(await wood.locator('thead th').allTextContents(),['锻造阶段','所需装备']);
  assert.equal(await wood.locator('tbody tr').count(),12);
  assert.match(await wood.locator('tbody').innerText(),/橙色5锻→橙金/);
  assert.doesNotMatch(await wood.innerText(),/橙色[6-9]→|橙色10|蓝石|紫石|橙石/);
  assert.equal(await wood.locator('[data-wb-material="麒麟刺"]').first().evaluate(n=>getComputedStyle(n).color),'rgb(0, 112, 192)');
  assert.equal(await wood.locator('[data-wb-material="凌虚"]').first().evaluate(n=>getComputedStyle(n).color),'rgb(158, 94, 206)');
  assert.deepEqual(await wood.locator('.wb-purple-material[data-wb-quality="orange"]').first().evaluate(n=>{const s=getComputedStyle(n);return [s.color,s.borderLeftColor,s.backgroundColor];}),['rgb(240, 160, 75)','rgb(247, 150, 70)','rgba(247, 150, 70, 0.12)']);
  assert.ok(await wood.locator('thead,thead th').evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).position==='static')));
  assert.equal(await forge.locator('[data-wb-stone-costs] table').count(),1);
  assert.equal(await forge.locator('[data-wb-stone-costs] tbody tr').count(),4);
  assert.equal(await forge.locator('[data-wb-stone-costs] thead th').count(),14);
  assert.ok(await forge.locator('.wb-forge-vertical').evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+2)));
  await forge.locator('[data-wb-mode="material"]').click();
  assert.equal(await forge.locator('[data-wb-stone-costs]').count(),0);
  assert.equal(await forge.locator('.wb-forge-vertical').count(),0);
  assert.equal(await forge.locator('.wb-purple-comparison table').count(),1);
  assert.equal(await forge.locator('.wb-purple-comparison thead th').count(),13);
  assert.doesNotMatch(await forge.locator('.wb-purple-comparison thead').innerText(),/装备合计/);
  assert.equal(await forge.locator('.wb-purple-comparison .wb-forge-total').count(),0);
  assert.equal(await forge.locator('[data-wb-comparison-totals] .wb-forge-total').count(),await forge.locator('[data-wb-forge-result]').count());
  const totalDetails=forge.locator('[data-wb-comparison-totals] .wb-forge-total');
  const allTotals=forge.locator('[data-wb-totals-toggle]');
  assert.ok(await allTotals.evaluate(n=>{const title=n.closest('.wb-forge-total-heading').querySelector('h3').getBoundingClientRect(),button=n.getBoundingClientRect();const gap=button.left-title.right;return Math.abs(button.top-title.top)<30&&gap>=12&&gap<=24;}),'bulk toggle sits beside the title, not at the far edge');
  await allTotals.click();
  assert.ok(await totalDetails.evaluateAll(nodes=>nodes.length>0&&nodes.every(n=>n.open)));
  assert.equal(await allTotals.innerText(),'一键收起');
  await totalDetails.first().locator('summary').click();
  await p.waitForFunction(()=>document.querySelector('[data-wb-totals-toggle]').getAttribute('aria-expanded')==='false');
  assert.equal(await allTotals.innerText(),'一键展开');
  await allTotals.click();
  assert.ok(await totalDetails.evaluateAll(nodes=>nodes.every(n=>n.open)));
  await allTotals.click();
  assert.ok(await totalDetails.evaluateAll(nodes=>nodes.every(n=>!n.open)));
  assert.ok(await forge.locator('[data-wb-forge-result]').count()>1);
  assert.ok(await forge.locator('.hit-cell .hit[data-wb-material="木剑"]').count()>0);
  assert.equal(await forge.locator('.wb-forge-hit-frame').count(),0);
  const purpleHit=forge.locator('.hit-cell .hit[data-wb-material="木剑"]').first();
  assert.deepEqual(await purpleHit.evaluate(n=>{const s=getComputedStyle(n);return [s.backgroundColor,s.borderLeftColor];}),['rgb(169, 45, 42)','rgb(255, 115, 107)']);
  assert.ok(await purpleHit.evaluate(n=>{const metrics=()=>{const s=getComputedStyle(n),r=n.getBoundingClientRect();return [r.width,r.height,s.fontSize,s.fontWeight,s.lineHeight,s.padding,s.margin,s.borderWidth,s.borderRadius];};const hit=metrics();n.classList.remove('hit');const normal=metrics();n.classList.add('hit');return JSON.stringify(hit)===JSON.stringify(normal);}),'purple highlight must not change label dimensions, font or padding');
  await forge.locator('[data-wb-type]').selectOption('盔甲');
  assert.equal(await forge.locator('[data-wb-forge-result]').count(),0);
  await forge.locator('[data-wb-type]').selectOption('武器');
  assert.ok(await forge.locator('[data-wb-forge-result]').count()>1);
  await forge.locator('[data-wb-pick="木剑"]').first().click();
  assert.equal(await forge.locator('[data-wb-mode="main"]').getAttribute('aria-pressed'),'true');
  assert.equal(await forge.locator('[data-wb-forge-result]').count(),1);
  assert.equal(await forge.locator('.wb-forge-vertical').count(),1);
  assert.equal(await forge.locator('[data-wb-stone-costs] tbody tr').count(),1);
  await forge.locator('.forge-stage-materials [data-wb-material="木剑"]').first().click();
  assert.equal(await forge.locator('[data-wb-mode="material"]').getAttribute('aria-pressed'),'true');
  assert.ok(await forge.locator('[data-wb-forge-result]').count()>1);
  await p.locator('#forge-purple-reference [data-wb-clear]').click();
  assert.equal(await forge.locator('[data-wb-mode="main"]').getAttribute('aria-pressed'),'true');
  assert.equal(await forge.locator('.wb-purple-catalog [data-wb-pick]').count(),44);
  await p.evaluate(()=>{window.OTHER_REFERENCE_UI.openSection(window,'');document.querySelector('.tabs [data-partition="other-reference"]').click();});
  await p.locator('[data-ref-section="zhulu"]').click();
  await p.locator('[data-zhulu-tab="seasons"]').click();
  const seasonClear=p.locator('#zhulu-tier-filter #zhulu-season-clear');
  assert.ok(await seasonClear.evaluate(n=>n.classList.contains('seg')&&!n.classList.contains('link-btn')));
  assert.ok(await seasonClear.evaluate(n=>{const group=n.parentElement.getBoundingClientRect(),button=n.getBoundingClientRect(),tier=n.parentElement.querySelector('[data-zhulu-tier]').getBoundingClientRect();return Math.abs(button.right-group.right)<=2&&Math.abs(button.height-tier.height)<=2;}),'clear button matches tier buttons and sits at the far right');
  await p.locator('[data-zhulu-tier="1000"]').click();
  await p.locator('#zhulu-season-search').fill('三十六计');
  await seasonClear.click();
  assert.equal(await p.locator('#zhulu-season-search').inputValue(),'');
  assert.ok(await p.locator('[data-zhulu-tier=""]').evaluate(n=>n.classList.contains('active')));
  const seasonTitles=await p.locator('#zhulu-season-results .zhulu-season-group h2').allTextContents();
  for(const title of seasonTitles)if(/^(当前赛季|后续赛季|未来预测)/.test(title))assert.ok(['当前赛季','后续赛季','未来预测'].includes(title.trim()));
  await p.locator('[data-zhulu-tab="shop"]').click();
  const shopView=p.locator('#zhulu-shop-view');
  assert.ok(await shopView.locator('table th,table td').evaluateAll(nodes=>nodes.length>0&&nodes.every(n=>getComputedStyle(n).textAlign==='justify')));
  assert.ok(await shopView.locator('tbody td').evaluateAll(nodes=>nodes.every(n=>n.textContent.trim()!=='')),'empty shop values use an em dash');
  assert.ok(await shopView.locator('tbody td').filter({hasText:/^—$/}).count()>0);
  assert.ok(await shopView.locator('[data-wb-progress] option').evaluateAll(nodes=>nodes.filter(n=>n.value!=='').every(n=>/^\d+进度解锁$/.test(n.textContent))));
  await p.locator('#zhulu-shop-view [data-wb-query]').fill('聚神印');assert.match(await p.locator('#zhulu-shop-view [data-wb-results]').innerText(),/750/);
  assert.match(await p.locator('[data-wb-purchases]').innerText(),/1000/);
  await p.screenshot({path:'outputs/workbook-completion-20261130/shop-'+width+'.png'});
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  assert.equal(await p.evaluate(snapshot),before);
  assert.equal(await p.evaluate(()=>JSON.stringify(window.FORGING_DATA)),oldForging);
  assert.deepEqual(errors,[]);
 }finally{await c.close();}
});

// Query structure stays horizontal on desktop; only the material overview is compacted.
for(const width of [1280,1024,820,390])test(width+': 查询布局保持原样，总览紧凑且紫装独立横向宽表保持现状',async()=>{
 const {c,p}=await open(width);
 try{
  await p.locator('[data-partition="forging"]').click();
  await p.locator('#forge-view [data-view="query"]').click();
  for(const mode of ['main','material']){
   await p.locator('#forge-mode [data-mode="'+mode+'"]').click();
   for(const query of ['非攻','君临霸王枪','木剑','星云法衣','冰魄戒','论语']){
    await p.locator('#forge-search').fill(query);
    await p.waitForFunction(({query,mode})=>{const host=document.querySelector('#forge-results');if(host.hidden)return false;const names=host.querySelectorAll(mode==='material'?'.hit':'.forging-equipment-link');return Array.from(names).some(n=>n.textContent.includes(query))||host.querySelector('.empty');},{query,mode});
    if(width>=820){
     assert.ok(await p.locator('#forge-results table').evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).display==='table')),'desktop queries must stay horizontal tables, even when content is wide');
     assert.ok(await p.locator('#forge-results thead').evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).display!=='none')),'stage headers stay visible');
     assert.ok(await p.locator('#forge-results tbody tr').evaluateAll(nodes=>nodes.every(n=>{const cells=Array.from(n.cells);return getComputedStyle(n).display==='table-row'&&cells.every(c=>Math.abs(c.getBoundingClientRect().top-cells[0].getBoundingClientRect().top)<=1);})),mode+' '+query+' stages remain in one horizontal row');
    }
    for(const row of await p.locator('#forge-results tbody tr').all()){
     assert.equal(await row.locator('td[data-label]').count(),11);
    }
   }
  }
  assert.match(await p.locator('#forging-summary-head').innerText(),/5锻→橙金/);
  assert.ok(await p.locator('.forging-summary-table-wrap').evaluate(n=>n.scrollWidth<=n.clientWidth+2));
  await p.locator('#forge-view [data-view="purple"]').click();
  const forge=p.locator('#forge-purple-reference');
  assert.ok(await forge.locator('.wb-forge-stone-overview').evaluate(n=>n.scrollWidth>n.clientWidth));
  await forge.locator('[data-wb-mode="material"]').click();
  for(const query of ['木剑','凌虚','星云法衣','冰魄戒','论语']){
   await forge.locator('[data-wb-query]').fill(query);
   assert.ok(await forge.locator('.wb-purple-comparison').evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).overflowX==='auto')),query);
   assert.ok(await forge.locator('.wb-purple-comparison .wb-purple-material').evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).whiteSpace==='nowrap')),query);
   for(const row of await forge.locator('.wb-purple-comparison tbody tr').all()){
    assert.equal(await row.locator('td[data-label]').count(),12);
   }
  }
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 }finally{await c.close();}
});
