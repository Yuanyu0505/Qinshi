'use strict';
// Local, isolated visual audit. No external requests or real account data.
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const playwright=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const browserType=process.env.DEVICE_BROWSER||'chromium';
const engine=playwright[browserType];
const {createServer}=require('../serve.js');
const {openApp}=require('./browser-test-helpers.cjs');
const phase=process.env.DEVICE_PHASE||'regression';
const output=path.resolve('outputs/responsive-20261201',phase);
const profiles=[
  [402,681,true,3],[756,352,true,3],
  [320,568,true],[360,800,true],[375,812,true],[390,844,true],[412,915,true],[430,932,true],
  [667,375,true],[844,390,true],[600,960,true],[768,1024,true],[820,1180,true],[1024,1366,true],
  [1024,768,true],[1180,820,true],[1366,1024,true],
  [1280,720,false],[1366,768,false],[1440,900,false],[1536,864,false],[1680,1050,false],
  [1919,1080,false],[1920,1080,false],[1920,940,false],[1921,1080,false],[2560,1440,false],[3440,1440,false]
];
const selected=process.env.DEVICE_SIZES?profiles.filter(p=>process.env.DEVICE_SIZES.split(',').includes(p[0]+'x'+p[1])):profiles;
let server,browser,url;
before(async()=>{fs.mkdirSync(output,{recursive:true});server=createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));url='http://127.0.0.1:'+server.address().port;assert.ok(engine,'unsupported browser type');browser=await engine.launch(browserType==='chromium'?{channel:'msedge',headless:true}:{headless:true});});
after(async()=>{await browser?.close();if(server)await new Promise(r=>server.close(r));});
async function ready(p,address){
  await openApp(p,address);
  // Start capture from a normal, already-created account load rather than the
  // first-account initialization transition. No account data is changed here.
  await p.reload({waitUntil:'networkidle'});
  await p.locator('.wrap').waitFor({state:'visible'});
}
async function enter(p,id){await p.evaluate(id=>document.querySelector('.tabs [data-partition="'+id+'"]').click(),id);await p.locator('#partition-'+id).waitFor({state:'visible'});}
async function measurements(p,partition){return p.evaluate(id=>{
  const root=document.getElementById('partition-'+id),vw=innerWidth;
  function shown(n){const r=n.getBoundingClientRect(),s=getComputedStyle(n);return r.width>0&&r.height>0&&s.visibility!=='hidden';}
  function label(n){return n.id||n.getAttribute('aria-label')||n.name||n.textContent.trim().slice(0,32);}
  function scrollParent(n){for(let parent=n.parentElement;parent&&parent!==root;parent=parent.parentElement){const s=getComputedStyle(parent);if(['auto','scroll'].includes(s.overflowX)&&parent.scrollWidth>parent.clientWidth+2)return parent;}return null;}
  const controls=Array.from(root.querySelectorAll('button,input:not([type=hidden]),select,summary')).filter(shown);
  const offscreen=controls.filter(n=>{const r=n.getBoundingClientRect();return !scrollParent(n)&&(r.left< -2||r.right>vw+2);}).map(label);
  const clipped=controls.filter(n=>n.tagName!=='INPUT'&&n.tagName!=='SELECT'&&!scrollParent(n)&&n.scrollWidth>n.clientWidth+3&&['hidden','clip'].includes(getComputedStyle(n).overflowX)).map(label);
  const formScroll=Array.from(root.querySelectorAll('div,section')).filter(n=>shown(n)&&['auto','scroll'].includes(getComputedStyle(n).overflowX)&&n.scrollWidth>n.clientWidth+3&&n.querySelector('input:not([type=checkbox]),select')&&!n.querySelector('table,svg')).map(n=>({selector:n.id||n.className,width:n.clientWidth,scroll:n.scrollWidth}));
  return {viewport:vw,pageWidth:document.documentElement.scrollWidth,visible:shown(root),offscreen,clipped,formScroll};
},partition);}
async function record(p,id,name,reports){
  const m=await measurements(p,id);reports.push({name,...m});
  assert.equal(m.visible,true,name+' must be rendered, not hidden behind account initialization');
  assert.ok(m.pageWidth<=m.viewport+1,name+' page overflow '+JSON.stringify(m));
  if(phase!=='audit'){assert.deepEqual(m.offscreen,[],name+' offscreen controls');assert.deepEqual(m.clipped,[],name+' clipped controls');}
  if(phase!=='audit'&&phase!=='baseline')assert.deepEqual(m.formScroll,[],name+' forms must not require horizontal scrolling');
}
async function baseline(p,name){
  await p.evaluate(()=>document.fonts.ready);
  await p.waitForFunction(()=>Array.from(document.images).filter(n=>n.getClientRects().length).every(n=>n.complete));
  await p.locator('.wrap').waitFor({state:'visible'});
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  // Edge's headless compositor can lag the DOM's first-account paint. Font and
  // layout readiness alone do not mean that its raster surface has arrived.
  await p.waitForTimeout(500);
  const geometry=await p.evaluate(()=>Array.from(document.querySelectorAll('#app button,#app input,#app select,#app th,#app td,#app summary,.top,.tabs,#app > section')).filter(n=>{const r=n.getBoundingClientRect();return r.width&&r.height;}).slice(0,1400).map(n=>{const r=n.getBoundingClientRect(),s=getComputedStyle(n);return [n.id||n.className,n.tagName,r.x,r.y,r.width,r.height,s.fontSize,s.lineHeight,s.padding,s.display,s.backgroundColor,s.color];}));
  const screenshot=await p.screenshot({animations:'disabled',caret:'hide'}),hash=crypto.createHash('sha256').update(screenshot).digest('hex');
  fs.writeFileSync(path.join(output,name+'-desktop.png'),screenshot);
  const file=path.resolve('outputs/responsive-20261201/baseline',name+'.json');
  if(phase==='baseline'){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify({geometry,hash}));fs.writeFileSync(file.replace('.json','.png'),screenshot);}
  else if(phase==='verify'){
    const saved=JSON.parse(fs.readFileSync(file,'utf8'));assert.deepEqual(geometry,saved.geometry,name+' protected desktop geometry');
    if(hash!==saved.hash){
      const difference=await p.evaluate(async({before,after})=>{
        async function pixels(data){const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0);return {width:c.width,height:c.height,data:x.getImageData(0,0,c.width,c.height).data};}
        const a=await pixels(before),b=await pixels(after);if(a.width!==b.width||a.height!==b.height)return {sizeMismatch:true};
        let changed=0,largest=0;for(let i=0;i<a.data.length;i+=4){let delta=0;for(let c=0;c<4;c++)delta=Math.max(delta,Math.abs(a.data[i+c]-b.data[i+c]));if(delta){changed++;largest=Math.max(largest,delta);}}
        return {changed,largest};
      },{before:fs.readFileSync(file.replace('.json','.png')).toString('base64'),after:screenshot.toString('base64')});
      // Measured raster rounding: seven background pixels differ by one blue
      // level. Never tolerate missing UI, geometry changes or normal color deltas.
      assert.ok(!difference.sizeMismatch&&difference.changed<=16&&difference.largest<=1,name+' protected desktop pixels '+JSON.stringify(difference));
    }
  }
}
for(const [width,height,touch,scale]of selected)test(`device ${width}x${height} ${touch?'touch':'desktop'}: all partitions and representative results`,{timeout:240000},async()=>{
  const device=scale===3?playwright.devices[width>height?'iPhone 16 Pro landscape':'iPhone 16 Pro']:{};
  const c=await browser.newContext({...device,viewport:{width,height},hasTouch:touch,isMobile:touch&&Math.min(width,height)<600,deviceScaleFactor:scale||(touch?2:1),serviceWorkers:'block'});
  await c.route('**/*',r=>new URL(r.request().url()).origin===url?r.continue():r.abort());const p=await c.newPage();p.setDefaultTimeout(8000);const errors=[],reports=[];p.on('pageerror',e=>errors.push(e.message));
  if(phase==='baseline')await p.route('**/css/device-responsive.css*',r=>r.fulfill({status:200,contentType:'text/css',body:''}));
  try{
    await ready(p,url);
    for(const id of ['atlas','equipment','forging','drops','forbidden','secret-realm','inscription','machine-beasts','tactics','wooden-man-alley','formations','loulan']){
      await enter(p,id);await record(p,id,id,reports);
      if(id==='forging'){
        await p.locator('#forge-search').fill('君临霸王枪');await p.waitForFunction(()=>document.querySelector('#forge-results .forge-h-table'));
        await record(p,id,'orange forging query',reports);
      }
      if(width===1920&&!touch&&['atlas','forging','secret-realm','inscription','machine-beasts','tactics','wooden-man-alley','formations'].includes(id))await baseline(p,width+'x'+height+'-'+id);
    }
    await enter(p,'other-reference');
    const sections=await p.evaluate(()=>window.OTHER_REFERENCE_UI.directorySections(window).map(s=>({id:s.id,partition:s.partition||'other-reference'})));
    for(const s of sections){
      await enter(p,'other-reference');await p.evaluate(id=>window.OTHER_REFERENCE_UI.openSection(window,id),s.id);await p.locator('#partition-'+s.partition).waitFor({state:'visible'});
      if(s.id==='six-halls')await p.locator('#partition-six-halls .six-halls-modes').waitFor({state:'visible'});
      await record(p,s.partition,s.id,reports);
      if(['account-levels','sage','disciple-awakening','six-halls','tool-manual'].includes(s.id)&&[320,390,820,1366,1920,2560].includes(width))await p.screenshot({path:path.join(output,width+'x'+height+'-'+s.id+'.png'),animations:'disabled'});
      if(width===1920&&!touch&&['account-levels','sage','disciple-awakening','six-halls','tool-manual'].includes(s.id))await baseline(p,width+'x'+height+'-'+s.id);
    }
    assert.deepEqual(errors,[]);
  }finally{fs.writeFileSync(path.join(output,width+'x'+height+'.json'),JSON.stringify({width,height,touch,reports,errors},null,2));await c.close();}
});
test('phone and tablet calculation forms expose all input fields without horizontal dragging',async()=>{
  for(const width of [320,390,820,1024]){
    const c=await browser.newContext({viewport:{width,height:900},hasTouch:true,serviceWorkers:'block'}),p=await c.newPage();
    await c.route('**/*',r=>new URL(r.request().url()).origin===url?r.continue():r.abort());
    try{
      await ready(p,url+'/#other-reference');
      for(const id of ['account-levels','sage']){
        await p.evaluate(id=>window.OTHER_REFERENCE_UI.openSection(window,id),id);
        const m=await measurements(p,'other-reference');assert.deepEqual(m.formScroll,[],id+' at '+width+'px needs horizontal drag');
        const section=p.locator('[data-exp-section="'+id+'"]');
        await section.locator('[data-exp-calculate]').click();
        await section.locator('[data-exp-calculation] table').waitFor({state:'visible'});
        assert.equal(await section.locator('.ref-exp-error').count(),0);
        await section.locator(id==='sage'?'.ref-sage-range':'.ref-exp-level-range').screenshot({path:path.join(output,width+'-'+id+'-form.png'),animations:'disabled'});
        await p.screenshot({path:path.join(output,width+'-'+id+'-calculated.png'),fullPage:true,animations:'disabled'});
      }
    }finally{await c.close();}
  }
});

test('reward pairs and long selection menus remain reachable on small and boundary viewports',async()=>{
  for(const [width,height]of [[320,568],[767,550],[768,550],[820,1180],[960,768],[980,768],[1000,768],[1024,768],[1025,768]]){
    const c=await browser.newContext({viewport:{width,height},hasTouch:true,serviceWorkers:'block'}),p=await c.newPage();
    await c.route('**/*',r=>new URL(r.request().url()).origin===url?r.continue():r.abort());
    try{
      await ready(p,url+'/#other-reference');
      await p.evaluate(()=>window.OTHER_REFERENCE_UI.openSection(window,'zhulu'));
      const clipped=await p.locator('.zhulu-progress-table').evaluate(table=>{
        const bounds=table.closest('.zhulu-progress-panel').getBoundingClientRect();
        return Array.from(table.querySelectorAll('td:not(.is-empty)')).filter(cell=>{
          const r=cell.getBoundingClientRect();return r.left<bounds.left-1||r.right>bounds.right+1;
        }).map(cell=>cell.textContent);
      });
      assert.deepEqual(clipped,[],width+'px must expose both reward pairs');
      await p.screenshot({path:path.join(output,width+'-zhulu-rewards.png'),fullPage:true,animations:'disabled'});
      await enter(p,'other-reference');
      await p.evaluate(()=>window.OTHER_REFERENCE_UI.openSection(window,'tool-manual'));
      await p.locator('[data-manual-section]').click();
      const menu=p.locator('.qin-select-popover');await menu.waitFor({state:'visible'});
      const bounds=await menu.boundingBox();
      assert.ok(bounds.x>=0&&bounds.x+bounds.width<=width+1&&bounds.y>=0&&bounds.y+bounds.height<=height+1);
      assert.ok(bounds.height<=442,'at most ten rows');
      await menu.press('End');await menu.press('Enter');
      assert.equal(await menu.count(),0);
      const after=await measurements(p,'other-reference');assert.ok(after.pageWidth<=width+1);
    }finally{await c.close();}
  }
});

test('small-screen navigation reaches every main partition through visible controls',async()=>{
  for(const [width,height]of [[320,568],[844,390],[820,1180]]){
    const c=await browser.newContext({viewport:{width,height},hasTouch:true,serviceWorkers:'block'}),p=await c.newPage();
    await c.route('**/*',r=>new URL(r.request().url()).origin===url?r.continue():r.abort());
    try{
      await ready(p,url);
      for(const id of ['forging','equipment','inscription','machine-beasts','tactics','wooden-man-alley','formations','loulan','other-reference','atlas']){
        const tab=p.locator('.tabs [data-partition="'+id+'"]');
        if(await tab.isVisible())await tab.click();
        else{
          await p.locator('#mobile-more-toggle').click();
          await p.locator('#mobile-more-layer [data-partition="'+id+'"]').click();
        }
        await p.locator('#partition-'+id).waitFor({state:'visible'});
      }
    }finally{await c.close();}
  }
});
