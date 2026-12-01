/* Temporary preview diagnostics only. Never shipped or loaded by production. */
(async function(){
  'use strict';
  const base='/__device-audit/';let client,baselineHeight=0;
  const pause=ms=>new Promise(r=>setTimeout(r,ms));
  const rect=n=>{const r=n.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
  const shown=n=>{const r=n.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(n).visibility!=='hidden';};
  function current(){return Array.from(document.querySelectorAll('[id^="partition-"]')).find(shown);}
  function measure(kind,commandId){
    const vv=visualViewport,root=current(),active=document.activeElement,focused=active&&active.matches('input,textarea')&&shown(active);
    const viewport={width:vv?.width||innerWidth,height:vv?.height||innerHeight,scale:vv?.scale||1,offsetTop:vv?.offsetTop||0,offsetLeft:vv?.offsetLeft||0};
    if(!focused)baselineHeight=Math.max(baselineHeight,viewport.height);
    function scrollParent(n){for(let p=n.parentElement;p&&p!==root;p=p.parentElement)if(['auto','scroll'].includes(getComputedStyle(p).overflowX)&&p.scrollWidth>p.clientWidth+2)return true;return false;}
    const controls=root?Array.from(root.querySelectorAll('button,input:not([type=hidden]),select,summary')).filter(shown).map(n=>{
      const r=rect(n),style=getComputedStyle(n);return {...r,id:n.id||n.getAttribute('data-exp-input')||n.tagName.toLowerCase(),tag:n.tagName,type:n.type||'',fontSize:style.fontSize,offscreen:!scrollParent(n)&&(r.left< -2||r.right>innerWidth+2),clipped:!scrollParent(n)&&!['INPUT','SELECT'].includes(n.tagName)&&n.scrollWidth>n.clientWidth+3&&['hidden','clip'].includes(style.overflowX)};
    }):[];
    const forms=root?Array.from(root.querySelectorAll('div,section')).filter(n=>shown(n)&&['auto','scroll'].includes(getComputedStyle(n).overflowX)&&n.scrollWidth>n.clientWidth+3&&n.querySelector('input:not([type=checkbox]),select')&&!n.querySelector('table,svg')).map(n=>({id:n.id||n.className,clientWidth:n.clientWidth,scrollWidth:n.scrollWidth})):[];
    let activeInfo=null;
    if(focused){const r=rect(active),x=Math.max(0,Math.min(innerWidth-1,r.left+r.width/2)),y=Math.max(viewport.offsetTop,Math.min(viewport.offsetTop+viewport.height-1,r.top+r.height/2)),hit=document.elementFromPoint(x,y);activeInfo={...r,id:active.id||active.getAttribute('data-exp-input')||active.tagName,type:active.type,fontSize:getComputedStyle(active).fontSize,withinViewport:r.top>=viewport.offsetTop-1&&r.bottom<=viewport.offsetTop+viewport.height+1,covered:!!hit&&hit!==active&&!active.contains(hit)};}
    return {kind,commandId,time:Date.now(),userAgent:navigator.userAgent,screen:{width:screen.width,height:screen.height},devicePixelRatio,orientation:screen.orientation?.type||String(window.orientation),viewport,page:root?.id||'',pageWidth:document.documentElement.scrollWidth,visible:!!root,ready:!!root&&!!window.QinshiAccounts?.currentAccount(),controls,forms,active:activeInfo,keyboard:!!focused&&baselineHeight-viewport.height>120,baselineHeight,cssLoaded:Array.from(document.styleSheets).some(s=>s.href?.includes('device-responsive.css'))};
  }
  async function send(kind,commandId){if(!client)return;await fetch(base+'report?client='+client,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(measure(kind,commandId))});}
  async function run(command){
    if(!measure('ready').ready){await send('not-ready',command.id);return;}
    const enter=id=>document.querySelector('.tabs [data-partition="'+id+'"]').click();
    if(command.action==='partition')enter(command.target);
    if(command.action==='reference'||command.action==='keyboard-target'){
      enter('other-reference');
      for(let i=0;i<100&&!window.OTHER_REFERENCE_UI;i++)await pause(100);
      window.OTHER_REFERENCE_UI.openSection(window,command.action==='keyboard-target'?'account-levels':command.target);
    }
    if(command.action==='forge-query'){
      enter('forging');const input=document.getElementById('forge-search');input.value='君临霸王枪';input.dispatchEvent(new Event('input',{bubbles:true}));
    }
    await pause(550);
    if(command.action==='keyboard-target')document.querySelector('[data-exp-section="account-levels"] [data-exp-input="from"]').scrollIntoView({block:'center'});
    await send('command',command.id);
  }
  try{
    const response=await fetch(base+'connect',{method:'POST'});client=(await response.json()).client;
    let queued=false;const changed=()=>{if(queued)return;queued=true;setTimeout(()=>{queued=false;send('viewport').catch(()=>{});},250);};
    visualViewport?.addEventListener('resize',changed);visualViewport?.addEventListener('scroll',changed);
    window.addEventListener('resize',changed);document.addEventListener('focusin',changed);document.addEventListener('focusout',changed);
    await send('connected');setInterval(()=>send('heartbeat').catch(()=>{}),10000);
    for(;;){try{const c=await(await fetch(base+'next?client='+client,{cache:'no-store'})).json();if(c){try{await run(c);}catch{await send('command-failed',c.id);}}}catch{await pause(1000);}await pause(600);}
  }catch{/* No application behavior depends on this optional test probe. */}
})();
