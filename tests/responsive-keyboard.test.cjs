'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('js/responsive-ux.js','utf8');
// The browser's native keyboard is not virtualizable here: replay the measured
// visualViewport geometry and verify presentation-only scheduling/scrolling.
function environment({width=750,height=292,visibleHeight=8,coarse=true,scale=1,top=245,dialog=false,eligible=true}={}){
  const listeners={},viewportListeners={},timers=new Map(),scrolls=[];let timerId=0;
  const field={isConnected:true,disabled:false,readOnly:false,matches:()=>eligible,
    closest:selector=>selector==='#app'?{}:dialog?{}:null,
    getBoundingClientRect:()=>({top,height:44,width:225,bottom:top+44,left:499,right:724}),
    scrollIntoView:options=>scrolls.push({target:'field',...options})};
  const document={readyState:'complete',activeElement:field,querySelectorAll:()=>[],querySelector:()=>null,
    addEventListener:(name,fn)=>listeners[name]=fn,body:{append(){}},
    createElement:()=>({hidden:true,addEventListener(){}})};
  const window={innerWidth:width,innerHeight:height,scrollY:0,
    visualViewport:{height:visibleHeight,width,scale,addEventListener:(name,fn)=>viewportListeners[name]=fn},
    matchMedia:()=>({matches:coarse&&width<=1024&&width>height}),
    addEventListener(){},scrollBy:options=>scrolls.push({target:'window',...options}),scrollTo(){}};
  const context={window,document,requestAnimationFrame:fn=>fn(),setTimeout:fn=>{const id=++timerId;timers.set(id,fn);return id;},clearTimeout:id=>timers.delete(id)};
  vm.runInNewContext(source,context);
  return {window,document,field,scrolls,
    focus:()=>listeners.focusin?.({target:field}),resize:()=>viewportListeners.resize?.(),
    flush:()=>{const batch=Array.from(timers.values());timers.clear();batch.forEach(fn=>fn());}};
}
test('iPhone landscape 8px keyboard viewport brings the active field above the toolbar',()=>{
  const e=environment();e.focus();e.resize();e.flush();
  assert.equal(e.scrolls.filter(s=>s.target==='field').length,1);
  assert.equal(e.scrolls[0].block,'start');
  assert.equal(e.scrolls[0].behavior,'instant');
  assert.equal(e.scrolls[1].top,-24);
});
test('a field already at the safe top does not jump again on a viewport resize',()=>{
  const e=environment({top:24});e.resize();e.flush();assert.deepEqual(e.scrolls,[]);
});
test('approved desktop, portrait, keyboard-closed, zoomed and modal layouts never move',()=>{
  for(const options of [{width:1920,height:1080},{coarse:false},{width:402,height:714,visibleHeight:338},{visibleHeight:292},{scale:1.5},{dialog:true},{eligible:false}]){
    const e=environment(options);e.focus();e.resize();e.flush();assert.deepEqual(e.scrolls,[],JSON.stringify(options));
  }
});
test('closing the keyboard or changing focus cancels a pending correction',()=>{
  const e=environment();e.focus();e.window.visualViewport.height=292;e.flush();assert.deepEqual(e.scrolls,[]);
  e.window.visualViewport.height=8;e.focus();e.document.activeElement=null;e.flush();assert.deepEqual(e.scrolls,[]);
});
