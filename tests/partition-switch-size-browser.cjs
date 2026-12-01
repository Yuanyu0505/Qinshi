'use strict';
// Run manually: PLAYWRIGHT_MODULE=<bundled playwright> node --test tests/partition-switch-size-browser.cjs
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {createServer}=require('../serve.js');
const {openApp}=require('./browser-test-helpers.cjs');
let server,browser,url;
before(async()=>{
  server=createServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  url='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({channel:'msedge',headless:true});
});
after(async()=>{await browser?.close();if(server)await new Promise(resolve=>server.close(resolve));});

for(const width of [1280,390])test(width+': 无闭合外框的分区切换按钮采用铭文尺寸，筛选按钮不受影响',async()=>{
  const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
  const page=await context.newPage();
  page.setDefaultTimeout(10000);
  try{
    await openApp(page,url);
    const cases=[
      ['inscription','#inscription-modes > .seg'],
      ['forbidden','.forbidden-modules > .seg'],
      ['tactics','#tactics-modes > .seg'],
      ['zhulu','#zhulu-tabs > .seg'],
      ['machine-beasts','#machine-beast-modes > .seg'],
      ['battle-box-pill-pouch','#battle-pouch-modes > .seg'],
      ['wooden-man-alley','#wooden-man-modes > .seg'],
      ['formations','.formation-view-tabs > .seg'],
      ['secret-realm','.realm-modes > .seg'],
      ['six-halls','.six-halls-modes > .seg'],
      ['settings','.settings-section-nav > .settings-section-tab']
    ];
    for(const [partition,selector]of cases){
      await page.evaluate(id=>{
        const direct=document.querySelector('.tabs [data-partition="'+id+'"]');
        if(direct){direct.click();return;}
        document.querySelector('.tabs [data-partition="other-reference"]').click();
        window.OTHER_REFERENCE_UI.openSection(window,id);
      },partition);
      await page.locator('#partition-'+partition).waitFor({state:'visible'});
      await page.locator(selector).first().waitFor({state:'visible'});
      const metrics=await page.locator(selector).evaluateAll(nodes=>nodes.map(n=>{
        const s=getComputedStyle(n),r=n.getBoundingClientRect();
        return {height:r.height,font:s.fontSize,weight:s.fontWeight,padding:[s.paddingTop,s.paddingRight,s.paddingBottom,s.paddingLeft],whiteSpace:s.whiteSpace};
      }));
      assert.ok(metrics.length>0,partition);
      for(const m of metrics){
        assert.equal(m.height,48,partition+' height');
        assert.equal(m.font,'14px',partition+' font');
        assert.equal(m.weight,'700',partition+' weight');
        assert.deepEqual(m.padding,['12px','18px','12px','18px'],partition+' padding');
        assert.equal(m.whiteSpace,'nowrap',partition+' label');
      }
      assert.ok(await page.locator(selector).evaluateAll(nodes=>{const selected=nodes.filter(n=>n.classList.contains('active')||n.getAttribute('aria-current')==='page'||n.getAttribute('aria-selected')==='true');return selected.length>0&&selected.every(n=>{const s=getComputedStyle(n);return s.backgroundImage.includes('rgb(189, 75, 61)')&&s.backgroundImage.includes('rgb(129, 40, 31)')&&s.color==='rgb(255, 249, 235)';});}),partition+' selected switch uses the same cinnabar gradient');
      if(partition==='six-halls'){
        await page.locator('[data-six-halls-mode="halls"]').click();
        const palette=await page.locator('.six-halls-hall-tabs [data-hall-theme]').evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).color));
        assert.equal(new Set(palette).size,6,'all six hall buttons show distinct colors even when not selected');
        for(const hall of await page.locator('.six-halls-hall-tabs [data-hall-theme]').all()){
          const accent=await hall.evaluate(n=>getComputedStyle(n).getPropertyValue('--six-halls-accent').trim());
          await hall.click();
          assert.equal(await hall.evaluate(n=>getComputedStyle(n).color),'rgb(16, 17, 13)','selected hall uses readable dark text on its saturated fill');
          assert.equal(await hall.evaluate(n=>getComputedStyle(n).boxShadow),'none','selected hall has no extra bottom highlight strip');
          const expected='rgb('+accent.slice(1).match(/../g).map(hex=>parseInt(hex,16)).join(', ')+')';
          assert.equal(await page.locator('.six-halls-profile-heading h3').evaluate(n=>getComputedStyle(n).color),expected,'selected hall heading retains its own hall color');
        }
      }
    }
    await page.evaluate(()=>document.querySelector('.tabs [data-partition="forging"]').click());
    await page.locator('#forge-view').waitFor({state:'visible'});
    assert.notDeepEqual(await page.locator('#forge-view > .seg').first().evaluate(n=>{const s=getComputedStyle(n);return [s.paddingTop,s.paddingRight,s.paddingBottom,s.paddingLeft];}),['12px','18px','12px','18px'],'framed forging modes retain their own dimensions');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  }finally{await context.close();}
});
