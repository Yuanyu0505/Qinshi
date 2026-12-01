/* Searchable help. Reading state lives in memory, never in account storage. */
(function(root,factory){'use strict';var api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.TOOL_MANUAL=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  var views=new WeakMap();
  function normalize(value){return String(value==null?'':value).normalize('NFKC').toLocaleLowerCase().trim();}
  function filterArticles(data,filters){
    var f=filters||{},words=normalize(f.query).split(/\s+/).filter(Boolean);
    return data.articles.filter(function(a){
      if(f.section&&a.section!==f.section||f.type&&a.type!==f.type)return false;
      var section=data.sections.find(function(s){return s.id===a.section;}),type=data.types.find(function(t){return t.id===a.type;});
      var text=normalize([section&&section.name,type&&type.name,a.title,a.summary].concat(a.steps||[],a.notes||[],a.keywords||[]).join(' '));
      return words.every(function(word){return text.includes(word);});
    });
  }
  function getDestination(data,id){
    var article=data.articles.find(function(a){return a.id===id;});
    var section=article&&data.sections.find(function(s){return s.id===article.section;});
    return section&&section.destination?Object.assign({},section.destination):null;
  }
  function esc(value){return String(value==null?'':value).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function viewFor(root){
    if(!views.has(root))views.set(root,{section:'',type:'',query:'',expanded:[],scroll:0,focus:'',host:null});
    return views.get(root);
  }
  function capture(root){
    var v=viewFor(root),host=v.host,active=root.document.activeElement;
    return {section:v.section,type:v.type,query:v.query,
      expanded:host?Array.from(host.querySelectorAll('[data-manual-article][open]')).map(function(node){return node.dataset.manualArticle;}):v.expanded.slice(),
      scroll:root.scrollY||0,focus:active&&active.dataset?active.dataset.manualVisit||'':''};
  }
  function mount(root,host){
    var data=root.TOOL_MANUAL_DATA,v=viewFor(root);
    if(!data){host.innerHTML='<p role="alert">说明书未能加载，请重新进入此分区。</p>';return;}
    v.host=host;
    function options(rows){return rows.map(function(s){return '<option value="'+esc(s.id)+'">'+esc(s.name)+'</option>';}).join('');}
    var groups=Array.from(new Set(data.sections.map(function(s){return s.group;})));
    host.innerHTML='<section class="ref-section tool-manual" data-ref-kind="tool-manual"><header class="ref-heading"><h2 tabindex="-1">工具使用说明书</h2><button class="seg" type="button" data-ref-home>返回目录</button></header>'+
      '<div class="manual-controls"><label>分区<select data-manual-section><option value="">全部分区</option>'+groups.map(function(group){return '<optgroup label="'+esc(group)+'">'+options(data.sections.filter(function(s){return s.group===group;}))+'</optgroup>';}).join('')+'</select></label>'+
      '<label>说明类型<select data-manual-type><option value="">全部类型</option>'+options(data.types)+'</select></label>'+
      '<label class="manual-search">搜索<input type="search" data-manual-query autocomplete="off" placeholder="搜索功能、操作或注意事项，如：库存 / 返回 / 备份"></label><button type="button" class="seg" data-manual-clear>清除筛选</button></div>'+
      '<div class="manual-result-heading"><p data-manual-count role="status"></p><button type="button" class="seg" data-manual-expand aria-expanded="false">一键展开</button></div><div data-manual-results></div></section>';
    host.querySelector('[data-manual-section]').value=v.section;
    host.querySelector('[data-manual-type]').value=v.type;
    host.querySelector('[data-manual-query]').value=v.query;
    var result=host.querySelector('[data-manual-results]');
    function updateExpand(){
      var details=Array.from(result.querySelectorAll('[data-manual-article]')),expanded=details.length>0&&details.every(function(n){return n.open;});
      var button=host.querySelector('[data-manual-expand]');button.textContent=expanded?'一键收起':'一键展开';button.disabled=!details.length;button.setAttribute('aria-expanded',String(expanded));
      v.expanded=details.filter(function(n){return n.open;}).map(function(n){return n.dataset.manualArticle;});
    }
    function render(searchChanged){
      var rows=filterArticles(data,v),openIds=new Set(v.expanded),count=0;
      result.innerHTML=data.sections.map(function(s){
        var articles=rows.filter(function(a){return a.section===s.id;});if(!articles.length)return '';count++;
        return '<section class="manual-section-group"><h3>'+esc(s.name)+'</h3>'+articles.map(function(a){
          var type=data.types.find(function(t){return t.id===a.type;});
          return '<details data-manual-article="'+esc(a.id)+'"'+((searchChanged&&normalize(v.query)||!searchChanged&&openIds.has(a.id))?' open':'')+'><summary><span>'+esc(a.title)+'</span><small>'+esc(type?type.name:'')+'</small></summary><div class="manual-article-body"><p>'+esc(a.summary)+'</p>'+
            (a.steps.length?'<ol>'+a.steps.map(function(step){return '<li>'+esc(step)+'</li>';}).join('')+'</ol>':'')+
            (a.notes.length?'<div class="manual-notes"><h4>注意事项</h4><ul>'+a.notes.map(function(note){return '<li>'+esc(note)+'</li>';}).join('')+'</ul></div>':'')+
            '<button type="button" class="seg" data-manual-visit="'+esc(a.id)+'">前往'+esc(s.id==='general'?'其他资料目录':s.name)+'</button></div></details>';
        }).join('')+'</section>';
      }).join('')||'<p class="manual-empty" role="status">没有符合条件的说明，请减少筛选条件或更换关键词。</p>';
      host.querySelector('[data-manual-count]').textContent=rows.length+' 条说明 · '+count+' 个分区';
      updateExpand();
    }
    host.oninput=function(e){if(e.target.hasAttribute('data-manual-query')){v.query=e.target.value;if(!e.isComposing)render(true);}};
    if(v.compositionHost&&v.onComposition)v.compositionHost.removeEventListener('compositionend',v.onComposition);
    v.onComposition=function(e){if(e.target.hasAttribute('data-manual-query')){v.query=e.target.value;render(true);}};v.compositionHost=host;
    host.addEventListener('compositionend',v.onComposition);
    host.onchange=function(e){if(e.target.hasAttribute('data-manual-section'))v.section=e.target.value;else if(e.target.hasAttribute('data-manual-type'))v.type=e.target.value;else return;render(true);};
    host.onclick=function(e){
      var b=e.target.closest('button');if(!b)return;
      if(b.hasAttribute('data-manual-clear')){
        v.section='';v.type='';v.query='';v.expanded=[];
        host.querySelector('[data-manual-section]').value='';host.querySelector('[data-manual-type]').value='';host.querySelector('[data-manual-query]').value='';render(false);
      }else if(b.hasAttribute('data-manual-expand')){
        var nodes=Array.from(result.querySelectorAll('[data-manual-article]')),expand=nodes.some(function(n){return !n.open;});nodes.forEach(function(n){n.open=expand;});updateExpand();
      }else if(b.hasAttribute('data-manual-visit')){
        root.document.dispatchEvent(new root.CustomEvent('qinshi:manual-navigate',{detail:{articleId:b.dataset.manualVisit}}));
      }
    };
    if(v.toggleHost&&v.onToggle)v.toggleHost.removeEventListener('toggle',v.onToggle,true);
    v.onToggle=function(e){if(e.target.hasAttribute('data-manual-article'))updateExpand();};v.toggleHost=host;
    host.addEventListener('toggle',v.onToggle,true);
    render(false);
    root.document.dispatchEvent(new root.CustomEvent('qinshi:manual-opened'));
  }
  function restore(root,snapshot){
    if(!snapshot)return;
    var v=viewFor(root),host=v.host;
    ['section','type','query','scroll','focus'].forEach(function(key){if(snapshot[key]!==undefined)v[key]=snapshot[key];});v.expanded=(snapshot.expanded||[]).slice();
    if(!host||!host.isConnected)return;
    mount(root,host);
    var focus=Array.from(host.querySelectorAll('[data-manual-visit]')).find(function(b){return b.dataset.manualVisit===v.focus;});
    if(focus)focus.focus({preventScroll:true});
    root.scrollTo({top:Number(v.scroll)||0,behavior:'instant'});
  }
  return {filterArticles:filterArticles,getDestination:getDestination,mount:mount,capture:capture,restore:restore};
});
