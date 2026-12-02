// Focused local audit. Uses isolated synthetic accounts, never production APIs.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {createServer}=require('../serve.js');
const {openApp,getAccountItem}=require('../tests/browser-test-helpers.cjs');
const engine=process.env.AUDIT_ENGINE||'chromium',phase=process.env.AUDIT_PHASE||'before';
const defaultSizes=engine==='webkit'?[[375,667],[402,874],[874,402],[768,1024],[1180,820],[1366,768]]:
  [[320,568],[360,800],[375,667],[390,844],[393,852],[402,874],[414,896],[430,932],[600,960],[768,1024],[820,1180],[912,1368],[1024,1366],[1180,820],[1366,1024],[844,390],[874,402],[932,430],[1024,768],[1025,768],[1280,720],[1366,768],[1440,900],[1536,864],[1600,900],[1920,1080],[2560,1440],[3440,1440]];
const sizes=process.env.AUDIT_SIZES?JSON.parse(process.env.AUDIT_SIZES):defaultSizes;
const output=path.resolve('outputs/inscription-responsive-release-20261202',engine+'-'+phase);
const results=[],errors=[];
function record(condition,message,detail){if(!condition)errors.push({message,...detail});}
async function choose(s,name,press){await s.locator('[data-craft-field="search"]').fill(name);await press(s.locator('[data-craft-action="choose-disciple"]').filter({hasText:name}).first());}
async function geometry(page,s,context){
  const metrics=await s.evaluate((root,touch)=>{
    const rect=n=>{const b=n.getBoundingClientRect();return {x:b.x,y:b.y,width:b.width,height:b.height,right:b.right};};
    const controls=[...root.querySelectorAll('.ins-ref-controls input,.ins-ref-controls select,.craft-filters input,.craft-filters select,.craft-recommendation-row button')].filter(n=>n.getClientRects().length);
    const escaped=controls.filter(n=>{const b=n.getBoundingClientRect();return b.left<0||b.right>innerWidth+1;}).map(n=>({text:n.innerText||n.value,rect:rect(n)}));
    const cramped=controls.filter(n=>n.getBoundingClientRect().height<(touch?44:32)).map(n=>({text:n.innerText||n.value,rect:rect(n)}));
    const rows=[...root.querySelectorAll('.craft-recommendation-row')].map(n=>({height:n.getBoundingClientRect().height,button:n.querySelector('button').innerText,buttonWidth:n.querySelector('button').getBoundingClientRect().width,buttonHeight:n.querySelector('button').getBoundingClientRect().height,termsWidth:n.firstElementChild.getBoundingClientRect().width}));
    const badTerms=[...root.querySelectorAll('.craft-recommendation-row .ins-term')].filter(n=>n.getBoundingClientRect().right>n.closest('.craft-recommendation-row').getBoundingClientRect().right+1).map(n=>n.innerText);
    const table=root.querySelector('.ins-rec-table');
    const cells=table?[...table.querySelectorAll('tbody td')].map(n=>({align:getComputedStyle(n).textAlign,vertical:getComputedStyle(n).verticalAlign})):[];
    const filter=root.querySelector('.ins-rec-controls');
    const leaks=document.documentElement.scrollWidth>innerWidth+1?[...root.querySelectorAll('*')].filter(n=>{const b=n.getBoundingClientRect();if(b.width===0||b.right<=innerWidth+1)return false;for(let p=n.parentElement;p&&p!==root;p=p.parentElement)if(['auto','scroll','hidden','clip'].includes(getComputedStyle(p).overflowX))return false;return true;}).slice(0,8).map(n=>({tag:n.tagName,cls:n.className?.baseVal||n.className,rect:rect(n)})):[];
    return {overflow:document.documentElement.scrollWidth-innerWidth,coarse:matchMedia('(any-pointer:coarse)').matches,escaped,cramped,badTerms,rows,cells,leaks,filterColumns:filter?getComputedStyle(filter).gridTemplateColumns:null};
  },context.touch);
  results.push({...context,...metrics});
  if(metrics.overflow>1){
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    results.push({...context,mode:context.mode+'-overflow-diagnostic',...await page.evaluate(()=>({settledOverflow:document.documentElement.scrollWidth-innerWidth,globalLeaks:[...document.querySelectorAll('body *')].filter(n=>{const b=n.getBoundingClientRect();if(!b.width||b.right<=innerWidth+1)return false;for(let p=n.parentElement;p&&p!==document.body;p=p.parentElement)if(['auto','scroll','hidden','clip'].includes(getComputedStyle(p).overflowX))return false;return true;}).slice(0,6).map(n=>({tag:n.tagName,cls:n.className?.baseVal||n.className,width:n.getBoundingClientRect().width,right:n.getBoundingClientRect().right}))}))});
    if(process.env.AUDIT_PROBE==='1')results.push({...context,mode:context.mode+'-containment-probe',...await page.evaluate(()=>{const n=document.querySelector('#inscription-crafting-paths [data-craft-results]');n.style.contain='inline-size';const contained=document.documentElement.scrollWidth-innerWidth;n.style.overflowX='clip';const clipped=document.documentElement.scrollWidth-innerWidth;n.style.contain='';const clipOnly=document.documentElement.scrollWidth-innerWidth;return {contained,clipped,clipOnly};})});
  }
  record(metrics.overflow<=1,'global page overflow',context);record(metrics.escaped.length===0,'control outside viewport',{...context,controls:metrics.escaped});
  record(metrics.cramped.length===0,'controls too short',{...context,controls:metrics.cramped});record(metrics.badTerms.length===0,'recommendation terms escape row',context);
  record(metrics.cells.every(c=>c.align==='justify'&&c.vertical==='middle'),'recommendation table lost requested alignment',context);
  return metrics;
}
(async()=>{
  fs.mkdirSync(output,{recursive:true});
  const server=createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
  const browser=await (engine==='webkit'?webkit.launch({headless:true}):chromium.launch({channel:'msedge',headless:true}));
  try{
    for(const [width,height] of sizes){
      const touch=width<=1180||width===1366&&height===1024;
      const context=await browser.newContext({viewport:{width,height},hasTouch:touch,deviceScaleFactor:width<=430?3:1,serviceWorkers:'block'}),page=await context.newPage();page.setDefaultTimeout(15000);
      const dimensions={engine,width,height,touch};
      page.on('pageerror',e=>errors.push({...dimensions,message:e.message}));
      await page.route('**/*',r=>new URL(r.request().url()).origin===url?r.continue():r.abort());
      async function press(locator){if(touch)await locator.tap();else await locator.click();}
      try{
        await openApp(page,url,{waitUntil:'load'});await page.evaluate(()=>document.querySelector('[data-partition="inscription"]').click());
        await page.locator('.wrap').waitFor({state:'visible'});await page.evaluate(()=>document.fonts.ready);
        await press(page.locator('#inscription-modes [data-mode="reference"]'));
        const ref=page.locator('#inscription-reference');await press(ref.locator('[data-ref-tab="recommendations"]'));
        await geometry(page,ref,{...dimensions,mode:'reference-all'});
        await ref.locator('[data-rec-search]').fill('10103');
        record(await ref.locator('[data-rec-row]').count()===5,'reference search lost positions',dimensions);
        await geometry(page,ref,{...dimensions,mode:'reference-search'});
        await ref.locator('[data-rec-prefix]').selectOption('天机');await ref.locator('[data-rec-dun]').selectOption('云遁');
        record(await ref.locator('[data-rec-row]').count()===1,'reference filter incorrect',dimensions);
        if([320,402,820,1366,1920,2560].includes(width))await page.screenshot({path:path.join(output,width+'x'+height+'-reference.png'),fullPage:true});
        for(const mode of ['paths','simulator']){
          await press(page.locator('#inscription-modes [data-mode="crafting-'+mode+'"]'));
          const s=page.locator('#inscription-crafting-'+mode);await choose(s,'神隐虎季布',press);await press(s.locator('[data-craft-action="recommendations"]'));
          record(await s.locator('[data-rec-group]').count()===5,'missing recommendations before filtering',{...dimensions,mode});
          await s.locator('[data-craft-field="slot"]').selectOption('天机|云遁');
          const before=await geometry(page,s,{...dimensions,mode:mode+'-before-apply'});
          await press(s.locator('[data-craft-action="apply-recommendation"]').first());
          if(mode==='paths')await s.locator('.craft-strategy').first().waitFor();
          const applied=await geometry(page,s,{...dimensions,mode:mode+'-applied'});
          record(await s.locator('[data-craft-action="cancel-recommendation"]').count()===1,'missing cancel-application button',{...dimensions,mode});
          const row=await s.locator('[data-craft-action="cancel-recommendation"]').evaluate(n=>{const b=n.getBoundingClientRect();return {width:b.width,height:b.height,text:n.innerText};});
          record(row.height<=60,'cancel label wraps or becomes oversized',{...dimensions,mode,button:row});
          if(before.rows[0]&&applied.rows[0])results.push({...dimensions,mode:mode+'-button-transition',rowGrowth:applied.rows[0].height-before.rows[0].height,beforeWidth:before.rows[0].buttonWidth,afterWidth:applied.rows[0].buttonWidth});
          if([320,402,820,1366,1920,2560].includes(width)){
            await s.locator('[data-craft-recommendations]').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(output,width+'x'+height+'-'+mode+'.png')});
          }
          const key='qinshi_inscription_locator_'+mode+'_direct_v1',saved=await getAccountItem(page,key),scene=await getAccountItem(page,'qinshi_inscription_crafting_v1');
          await press(s.locator('[data-craft-action="cancel-recommendation"]'));
          record(await s.locator('[data-rec-group]').count()===5,'cancel does not restore all positions',{...dimensions,mode});
          record(await s.locator('[data-craft-field="slot"]').inputValue()===''&&await s.locator('[data-craft-field="dun"]').inputValue()==='','cancel does not clear temporary filters',{...dimensions,mode});
          record(await getAccountItem(page,key)===saved&&await getAccountItem(page,'qinshi_inscription_crafting_v1')===scene,'cancel changed saved goal or simulation',{...dimensions,mode});
          await geometry(page,s,{...dimensions,mode:mode+'-cancelled'});
          await s.locator('[data-craft-field="slot"]').selectOption('天机|云遁');await press(s.locator('[data-craft-action="apply-recommendation"]').first());
          record(await s.locator('[data-craft-action="cancel-recommendation"]').count()===1,'cannot reapply recommendation',{...dimensions,mode});
        }
        console.log('AUDIT '+engine+' '+width+'x'+height+' completed');
      }catch(error){errors.push({...dimensions,message:error.message});console.log('AUDIT FAIL '+engine+' '+width+'x'+height+' '+error.message.split('\n')[0]);}
      finally{await context.close();}
    }
  }finally{await browser.close();await new Promise(r=>server.close(r));fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({engine,phase,sizes,results,errors},null,2));}
  console.log(JSON.stringify({engine,sizes:sizes.length,scenes:results.length,failures:errors.length,errors},null,2));if(errors.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
