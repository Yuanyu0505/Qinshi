'use strict';
// Temporary LAN preview: only public application assets, never the worktree.
const http=require('node:http');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {createServer}=require('../serve.js');
const partitions=['atlas','equipment','forging','drops','forbidden','secret-realm','inscription','machine-beasts','tactics','wooden-man-alley','formations','loulan','other-reference'];
const references=['cards','elements','origins','treasure','speed','guardians','levels','spirits','disciples','six-halls','pilots','battle-box-pill-pouch','quiz','zhulu','limited-events','first-releases','costumes','fishing','account-levels','disciple-awakening','jinchan','sage','war-patterns','tool-manual'];
const metricKeys=new Set('kind commandId userAgent screen viewport orientation page pageWidth visible ready controls tables forms active error keyboard cssLoaded time width height left top right bottom x y scale offsetLeft offsetTop scrollWidth clientWidth scrollHeight id tag type fontSize input withinViewport covered offscreen clipped formScroll baselineHeight devicePixelRatio code'.split(' '));
function sanitize(value){
  if(Array.isArray(value))return value.slice(0,1500).map(sanitize);
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([k])=>metricKeys.has(k)).map(([k,v])=>[k,sanitize(v)]));
  if(typeof value==='string')return value.slice(0,600);
  return typeof value==='number'&&!Number.isFinite(value)?null:value;
}
function json(res,value,status=200){res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'}).end(JSON.stringify(value));}
async function body(req){let text='';for await(const chunk of req){text+=chunk;if(text.length>256000)throw new Error('body-limit');}return JSON.parse(text||'{}');}
function createPreviewServer({audit=false}={}){
  const staticHandler=createServer().listeners('request')[0];
  const sessions=new Map();let commandId=0;
  const server=http.createServer(async(req,res)=>{
    let rel;
    try{rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/, '');}
    catch{res.writeHead(400).end();return;}
    if(audit&&rel.startsWith('__device-audit/')){
      try{
        const parsed=new URL(req.url,'http://localhost'),client=sessions.get(parsed.searchParams.get('client'));
        if(req.method==='GET'&&rel==='__device-audit/probe.js'){
          res.writeHead(200,{'content-type':'text/javascript','cache-control':'no-store'}).end(fs.readFileSync(path.join(__dirname,'ios-device-probe.js')));return;
        }
        if(req.method==='POST'&&rel==='__device-audit/connect'){
          if(sessions.size>=16){json(res,{error:'session-limit'},429);return;}
          const id=crypto.randomBytes(18).toString('hex');sessions.set(id,{id,lastSeen:Date.now(),queue:[],reports:[]});json(res,{client:id});return;
        }
        if(client&&req.method==='GET'&&rel==='__device-audit/next'){client.lastSeen=Date.now();json(res,client.queue.shift()||null);return;}
        if(client&&req.method==='POST'&&rel==='__device-audit/report'){
          const report=sanitize(await body(req));client.lastSeen=Date.now();client.reports.push(report);if(client.reports.length>512)client.reports.shift();json(res,{ok:true});return;
        }
        json(res,{error:'forbidden'},403);return;
      }catch{json(res,{error:'invalid-report'},400);return;}
    }
    const rootFiles=new Set(['','index.html','manifest.webmanifest','service-worker.js','version.json','favicon.ico']);
    const publicAsset=/^(css|js|data|images|icons|assets\/other-reference)\/.+\.(css|js|json|png|jpe?g|webp|svg|ico|woff2?)$/i.test(rel);
    if(!['GET','HEAD'].includes(req.method)||/(^|\/)\./.test(rel)||(!rootFiles.has(rel)&&!publicAsset)){
      res.writeHead(403).end('Preview assets only');return;
    }
    // This origin is for an isolated test account, not cloud or account sync.
    res.setHeader('Content-Security-Policy',"default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; object-src 'none'; frame-src 'none'");
    res.setHeader('X-Qin-Device-Preview','local-only');
    if(audit&&['','index.html'].includes(rel)){
      const keyboardRevision=crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'../js/responsive-ux.js'))).digest('hex').slice(0,12);
      const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')
        .replace(/(js\/responsive-ux\.js\?[^" ]+)/,'$1&device-preview='+keyboardRevision)
        .replace('</body>','<script src="/__device-audit/probe.js"></script></body>');
      res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}).end(req.method==='HEAD'?'':html);return;
    }
    staticHandler(req,res);
  });
  server.audit={sessions,command(action,target){
    if(!['measure','partition','reference','forge-query','keyboard-target'].includes(action))return null;
    if(action==='partition'&&!partitions.includes(target)||action==='reference'&&!references.includes(target))return null;
    return {id:++commandId,action,target};
  }};
  return server;
}
function createControllerServer(preview){
  return http.createServer(async(req,res)=>{
    if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)){json(res,{},403);return;}
    try{
      const url=new URL(req.url,'http://localhost'),state=preview.audit;
      if(req.method==='GET'&&url.pathname==='/status'){
        json(res,Array.from(state.sessions.values(),s=>({id:s.id,lastSeen:s.lastSeen,reportCount:s.reports.length,latest:s.reports.at(-1)})));return;
      }
      if(req.method==='GET'&&url.pathname==='/reports'){json(res,state.sessions.get(url.searchParams.get('client'))?.reports||[]);return;}
      if(req.method==='POST'&&url.pathname==='/command'){
        const value=await body(req),client=state.sessions.get(value.client),command=state.command(value.action,value.target);
        if(!client||!command){json(res,{error:'invalid-command'},400);return;}
        if(client.queue.length>=50){json(res,{error:'queue-limit'},429);return;}
        client.queue.push(command);json(res,command);return;
      }
      json(res,{},404);
    }catch{json(res,{},400);}
  });
}
if(require.main===module){
  const host=process.argv[2]||'127.0.0.1',port=Number(process.argv[3]||8001);
  if(!/^(127\.|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)||!Number.isInteger(port)||port<1024||port>65535)throw new Error('Use an explicit private IPv4 address and unprivileged port');
  const server=createPreviewServer({audit:true}),controller=createControllerServer(server);
  controller.listen(port+1,'127.0.0.1');
  server.listen(port,host,()=>console.log('Local device preview: http://'+host+':'+port+'/'));
  const stop=()=>{controller.close();server.close(()=>process.exit(0));};
  process.on('SIGINT',stop);process.on('SIGTERM',stop);
  setTimeout(stop,2*60*60*1000).unref();
}
module.exports={createPreviewServer,createControllerServer};
