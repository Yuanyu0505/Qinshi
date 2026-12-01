'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createPreviewServer,createControllerServer}=require('../tools/ios-device-preview.cjs');
async function listen(server){await new Promise(r=>server.listen(0,'127.0.0.1',r));return 'http://127.0.0.1:'+server.address().port;}
async function close(server){await new Promise(r=>server.close(r));}
test('diagnostic script is injected only into the temporary preview',async()=>{
  const preview=createPreviewServer({audit:true}),url=await listen(preview);
  try{
    assert.match(await(await fetch(url+'/')).text(),/__device-audit\/probe.js/);
    assert.equal((await fetch(url+'/__device-audit/probe.js')).status,200);
    for(const route of ['/.git/config','/serve.js','/outputs/private.json','/tests/ios-device-preview.cjs'])assert.equal((await fetch(url+route)).status,403);
    assert.equal((await fetch(url+'/',{method:'POST'})).status,403);
    assert.equal((await fetch(url+'/__device-audit/control')).status,403);
  }finally{await close(preview);}
});
test('measurements discard input contents and commands stay on the local controller',async()=>{
  const preview=createPreviewServer({audit:true}),url=await listen(preview);let controller;
  const post=(url,body)=>fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  try{
    assert.equal(typeof createControllerServer,'function');
    controller=createControllerServer(preview);const control=await listen(controller);
    const {client}=await(await post(url+'/__device-audit/connect',{})).json();
    assert.equal((await post(control+'/command',{client,action:'eval',data:'anything'})).status,400);
    const cmd=await(await post(control+'/command',{client,action:'partition',target:'forging'})).json();
    assert.equal((await(await fetch(url+'/__device-audit/next?client='+client)).json()).id,cmd.id);
    assert.equal(await(await fetch(url+'/__device-audit/next?client='+client)).json(),null);
    await post(url+'/__device-audit/report?client='+client,{kind:'measure',viewport:{width:402,height:500},controls:[{id:'search',value:'PRIVATE INPUT',text:'PRIVATE TEXT',left:12}],account:{name:'PRIVATE NAME'}});
    const reports=await(await fetch(control+'/reports?client='+client)).json();
    assert.equal(reports.length,1);assert.equal(reports[0].viewport.width,402);assert.equal(reports[0].controls[0].left,12);
    assert.ok(!JSON.stringify(reports).includes('PRIVATE'));
    assert.equal((await post(url+'/__device-audit/report?client=unknown',{})).status,403);
  }finally{if(controller)await close(controller);await close(preview);}
});
