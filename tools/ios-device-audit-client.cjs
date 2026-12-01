'use strict';
// Local controller for one connected preview page, never an arbitrary URL.
const fs=require('node:fs'),path=require('node:path');
const controller='http://127.0.0.1:8002';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function get(route){const r=await fetch(controller+route);if(!r.ok)throw new Error('Controller HTTP '+r.status);return r.json();}
async function phone(){const all=await get('/status');const match=all.filter(s=>/iPhone|iPad/.test(s.latest?.userAgent||'')&&s.latest.ready&&Date.now()-s.lastSeen<20000).sort((a,b)=>b.lastSeen-a.lastSeen)[0];if(!match)throw new Error('No active real-phone preview session');return match;}
async function command(session,action,target){
  const response=await fetch(controller+'/command',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({client:session.id,action,target})});
  if(!response.ok)throw new Error('Command rejected');const sent=await response.json();
  for(let i=0;i<120;i++){
    const reports=await get('/reports?client='+session.id),result=reports.find(r=>r.commandId===sent.id);
    if(result){if(result.kind!=='command')throw new Error('Phone page not ready for '+action);return result;}await pause(250);
  }throw new Error('Phone command timeout: '+action+' '+(target||''));
}
function summary(r){return {page:r.page,viewport:r.viewport,pageWidth:r.pageWidth,visible:r.visible,ready:r.ready,cssLoaded:r.cssLoaded,controls:r.controls.length,offscreen:r.controls.filter(c=>c.offscreen).map(c=>c.id),clipped:r.controls.filter(c=>c.clipped).map(c=>c.id),formScroll:r.forms,active:r.active,keyboard:r.keyboard,time:r.time};}
async function main(){
  const session=await phone(),mode=process.argv[2]||'status';
  if(mode==='status'){console.log(JSON.stringify(summary(session.latest),null,2));return;}
  if(mode==='reports'){
    const reports=await get('/reports?client='+session.id);
    console.log(JSON.stringify(reports.slice(-16).map(summary),null,2));return;
  }
  if(mode==='keyboard'){console.log(JSON.stringify(summary(await command(session,'keyboard-target')),null,2));return;}
  if(mode!=='audit')throw new Error('Unknown audit mode');
  const output=path.resolve('outputs/responsive-20261201/iphone-real-'+(process.argv[3]||'portrait')+'.json');
  const cases=[...['atlas','equipment','forging','drops','forbidden','secret-realm','inscription','machine-beasts','tactics','wooden-man-alley','formations','loulan','other-reference'].map(target=>({action:'partition',target})),{action:'forge-query'},...['cards','elements','origins','treasure','speed','guardians','levels','spirits','disciples','six-halls','pilots','battle-box-pill-pouch','quiz','zhulu','limited-events','first-releases','costumes','fishing','account-levels','disciple-awakening','jinchan','sage','war-patterns','tool-manual'].map(target=>({action:'reference',target}))];
  const result={source:'physical-phone-preview',userAgent:session.latest.userAgent,screen:session.latest.screen,devicePixelRatio:session.latest.devicePixelRatio,reports:[]};
  try{
    for(const item of cases){
      const r=await command(session,item.action,item.target),m=summary(r);result.reports.push({scene:item.target||item.action,...m});
      console.log((result.reports.length)+'/'+cases.length+' '+(item.target||item.action)+': '+((m.pageWidth<=m.viewport.width+1&&!m.offscreen.length&&!m.clipped.length&&!m.formScroll.length)?'PASS':'CHECK'));
    }
  }finally{fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(result,null,2));}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
