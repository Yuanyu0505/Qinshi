/* Reference directory and read-only tables. Only directory ordering is persisted here. */
(function(root,factory){'use strict';var api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.OTHER_REFERENCE_UI=api;})(typeof self!=='undefined'?self:this,function(){
  'use strict';
  var sectionOpeners=new WeakMap();
  var navigationViews=new WeakMap();
  var NUMBER_FORMAT=(typeof globalThis!=='undefined'&&globalThis.QinshiNumberFormat)||(typeof require==='function'?require('./number-format.js'):null);
  var ORDER_KEY='qinshi_reference_section_order_v1';
  function directorySections(root){
    var sections=root.OTHER_REFERENCE_DATA.sections.slice(),ids=new Set(sections.map(function(s){return s.id;}));
    ((root.REFERENCE_EXPANSION_DATA||{}).sections||[]).forEach(function(section){if(!ids.has(section.id)){sections.push(section);ids.add(section.id);}});
    return sections.filter(function(s){return s.id!=='settings'&&s.id!=='war-patterns'&&s.id!=='tool-manual';})
      .concat(sections.filter(function(s){return s.id==='war-patterns';}))
      .concat(sections.filter(function(s){return s.id==='tool-manual';}))
      .concat(sections.filter(function(s){return s.id==='settings';}));
  }
  function normalizeSectionOrder(sections,saved){
    var ids=sections.map(function(s){return s.id;}),order=[];
    (Array.isArray(saved)?saved:[]).concat(ids).forEach(function(id){if(ids.includes(id)&&!order.includes(id))order.push(id);});
    var savedIds=(Array.isArray(saved)?saved:[]).filter(function(id){return ids.includes(id);});
    if(!savedIds.includes('settings')||savedIds.indexOf('settings')===savedIds.length-1){
      order=order.filter(function(id){return id!=='settings';}).concat(order.includes('settings')?['settings']:[]);
    }
    return order;
  }
  function filterSections(sections,query){var q=String(query||'').trim().toLocaleLowerCase();return sections.filter(function(s){return s.name.toLocaleLowerCase().includes(q);});}
  function swapSectionOrder(order,first,second){
    var next=order.slice(),left=next.indexOf(first),right=next.indexOf(second);
    if(left>=0&&right>=0){next[left]=second;next[right]=first;}
    return next;
  }
  function openSection(root,id){var host=root&&root.document&&root.document.getElementById('partition-other-reference'),open=host&&sectionOpeners.get(host);return open?open(id):false;}
  function captureView(root){var host=root&&root.document&&root.document.getElementById('partition-other-reference'),view=host&&navigationViews.get(host);return view?view.capture():{};}
  function restoreView(root,snapshot){var host=root&&root.document&&root.document.getElementById('partition-other-reference'),view=host&&navigationViews.get(host);if(view)view.restore(snapshot);}
  function esc(value){return String(value==null?'':value).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function limitedEventsHtml(events){
    function formatted(value){return esc(NUMBER_FORMAT.formatText(value));}
    function block(title,aside,content,index){
      return '<details class="ref-event-block"'+(index===0?' open':'')+'><summary><span>'+title+'</span>'+aside+'</summary>'+content+'</details>';
    }
    var days=events.sevenDays.map(function(day,i){
      return block('第'+(i+1)+'天','<small>累计消耗体力 '+day.stamina+' 点</small>',
        '<ul class="ref-event-list">'+day.tasks.map(function(task){
          return '<li><span>'+formatted(task[0])+'</span>'+(task[1]?'<small>'+formatted(task[1])+'</small>':'')+'</li>';
        }).join('')+'</ul>',i);
    }).join('');
    var rounds=events.lanternRounds.map(function(round,i){
      return block('第'+(i+1)+'轮','','<dl class="ref-event-rewards">'+round.map(function(tier){
        return '<div><dt>'+tier[0]+' 盏花灯</dt><dd><ul class="ref-event-list">'+tier[1].map(function(reward){
          var contents=reward[2]||events.packageContents[reward[0]];
          return '<li><span>'+esc(reward[0])+' ×'+formatted(String(reward[1]))+'</span>'+(contents?'<small>'+formatted(contents)+'</small>':'')+'</li>';
        }).join('')+'</ul></dd></div>';
      }).join('')+'</dl>',i);
    }).join('');
    return '<section class="panel ref-section" data-ref-kind="limited-events"><header class="ref-heading"><h2 tabindex="-1">限时活动</h2><button type="button" class="seg" data-ref-home>返回目录</button></header><div class="ref-event-grid">'+
      '<section><h3>共赴逍遥</h3>'+days+'</section><section><h3>醉梦楼</h3><p>'+esc(events.candleRule)+'</p>'+rounds+'</section></div></section>';
  }
  function filterRows(table,query,quality){
    var q=String(query||'').trim().toLocaleLowerCase(),index=table.columns.indexOf('品质');
    return table.rows.filter(function(row){var values=table.section==='cards'?row.filter(function(value,i){return table.columns[i]!=='特别说明';}):row;return (!quality||index<0||row[index]===quality)&&(!q||values.join(' ').toLocaleLowerCase().includes(q));});
  }
  function matchesLevelBand(value,band){
    if(band==='')return true;
    var match=String(value).match(/^(\d+)(?:\s*[~～–—-]\s*(\d+))?/);
    if(!match)return false;
    var start=Number(match[1]),end=match[2]===undefined?start:Number(match[2]);
    return start<=(Number(band)===90?100:Math.min(100,Number(band)+9))&&end>=Number(band);
  }
  function tablesFor(root){
    var d=root.OTHER_REFERENCE_DATA,source=d.elements[0].source;
    var tables=[{id:'elements-cost',section:'elements',title:'气蕴消耗',columns:['名称','品质','金','木','水','火','土','总计'],rows:d.elements.filter(function(r){return r.kind==='气蕴';}).map(function(r){return [r.name,r.quality,r['金'],r['木'],r['水'],r['火'],r['土'],r['总计']].map(String);}),sourcePaths:[source],verification:'visually-transcribed',note:'原表的五行消耗值。每种气蕴总计1500；此处仅展示原值，不提供计算器。'},
      {id:'elements-stones',section:'elements',title:'五极石',columns:['名称','品质','金','木','水','火','土','总计'],rows:d.elements.filter(function(r){return r.kind==='五极石';}).map(function(r){return [r.name,r.quality,r['金'],r['木'],r['水'],r['火'],r['土'],r['总计']].map(String);}),sourcePaths:[source],verification:'visually-transcribed',note:'初级与中级均为每行1350，高级4050；按来源原值保留。'},
      {id:'cards-album',section:'cards',title:'传说卡册 · 已确认属性',columns:['范围','生命','攻击','防御','内力','护盾','三级迷珏消耗'],rows:[['单册','320,000','40,000','40,000','20,000','180,000','75个'],['三册合计','960,000','120,000','120,000','60,000','540,000','225个']],sourcePaths:d.guides[4].sourcePaths,verification:'user-confirmed',note:'三册总防御已按用户确认修订为12万。原图写6万，原图保留不改；此项不再待核对。'}];
    ['OTHER_REFERENCE_TABLES_A','OTHER_REFERENCE_TABLES_B','OTHER_REFERENCE_TABLES_C'].forEach(function(key){if(root[key])tables=tables.concat(root[key].tables);});
    if(root.WORKBOOK_COMPLETION_DATA){
      tables.push({id:'cards-workbook',section:'cards',title:'卡册资料',columns:[],rows:[],sourcePaths:[]});
      tables.push({id:'origins-encounters',section:'origins',title:'奇遇',columns:['弟子','可获得来源'],rows:root.WORKBOOK_COMPLETION_DATA.encounters.map(function(r){return [r.name,'奇遇'];}),sourcePaths:[]});
    }
    var origins=tables.filter(function(t){return t.section==='origins';});
    if(origins.length){
      var originKeys=new Set(),originRows=[];
      origins.forEach(function(t){t.rows.forEach(function(row){var key=JSON.stringify([row[0],row[1]]);if(!originKeys.has(key)){originKeys.add(key);originRows.push([row[0],row[1]]);}});});
      tables.unshift({id:'origins-all',section:'origins',title:'按弟子查来源',columns:['弟子','可获得来源'],rows:originRows,sourcePaths:Array.from(new Set(origins.flatMap(function(t){return t.sourcePaths;}))),verification:'visually-transcribed'});
    }
    var gainIds=['elements-qiyun-gains','elements-stone-gains','elements-progression'];
    var gains=gainIds.map(function(id){return tables.find(function(t){return t.id===id;});}).filter(Boolean);
    if(gains.length){
      var first=tables.findIndex(function(t){return t.id===gains[0].id;});
      tables=tables.filter(function(t){return !gainIds.includes(t.id);});
      tables.splice(first,0,{id:'elements-gains',section:'elements',title:'品质、进度与属性增益',columns:[],rows:[],parts:gains,sourcePaths:Array.from(new Set(gains.flatMap(function(t){return t.sourcePaths||[];})))});
    }
    return tables;
  }
  // Presentation metadata only: the underlying tables and filter fields stay intact.
  function cleanSourceLabel(value){return String(value==null?'':value).replace(/[（(](?:原图|补图)\s*\d+[^）)]*[）)]/g,'').trim();}
  function titleFor(table){var title=table.id==='elements-cost'?'气蕴需求数量对照':table.id==='elements-stones'?'五极石五行数量对照':table.id==='cards-substats-ratio'?'副属性比例':table.title;return cleanSourceLabel(title).replace(/原图/g,'');}
  function isMapping(table){return Boolean(table&&table.section==='elements'&&/mappings$/.test(table.id));}
  function formatReferenceValue(column,value){return column==='神将编号'?String(value==null?'':value).replace(/,/g,''):NUMBER_FORMAT.formatText(value);}
  function cellHtml(table,column,value){
    if(table.section==='origins'&&column==='弟子')return '<button type="button" class="wb-name-link" data-ref-origin-name="'+esc(value)+'">'+esc(value)+'</button>';
    value=formatReferenceValue(column,value);
    if(['disciples-evolution-10','disciples-breakthrough-1-10','war-patterns-strengthening'].includes(table.id)&&column===table.columns[0]&&String(value).includes('→')){
      var stages=String(value).split('→');
      return '<span class="ref-stage-range"><span>'+esc(stages[0])+'</span><span class="ref-stage-arrow"><svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M3 10h14m-5-5 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="ref-visually-hidden">→</span></span><span>'+esc(stages[1])+'</span></span>';
    }
    if(table.id==='spirits-fates'&&column==='单橙色器灵总属性'){var number=String(value).match(/^\d+(?:,\d{4})*(?:\.\d+)?/);return number?'<span class="ref-spirit-total-number">'+esc(number[0])+'</span>'+esc(String(value).slice(number[0].length)):esc(value);}
    if(table.id==='spirits-elements'&&column==='器灵名称'){
      var quality=table.spiritQualities&&table.spiritQualities[value],color={'蓝':'blue','紫':'purple','橙':'orange'}[quality];
      return color?'<strong class="ref-spirit-name ref-quality-'+color+'" title="'+esc(quality)+'色品质">'+esc(value)+'</strong>':esc(value);
    }
    if(table.id==='levels-leagues'&&column==='联赛'){var note=(table.leagueNotes||[]).find(function(item){return item[0]===value;});return esc(value+(note?'（'+note[1]+'）':''));}
    if(table.section==='cards'&&column==='正高')return '<span class="ref-positive-high">'+esc(value)+'</span>';
    if(table.section==='speed'&&(column==='PVP速度'||column==='原图名次'))return '<span class="'+(column==='PVP速度'?'ref-speed-pvp':'ref-speed-rank')+'">'+esc(value)+'</span>';
    if(table.id==='elements-progression'&&String(value).includes('→'))return String(value).split('→').map(function(token){return '<span class="ref-quality-step">'+esc(token.trim())+'</span>';}).join(' → ');
    if(!isMapping(table)||column!=='气蕴组合')return esc(cleanSourceLabel(value));
    return String(value).split('、').map(function(part){var match=part.match(/^(.*)（([蓝紫橙红])）$/);return match?'<span class="ref-member ref-quality-'+({'蓝':'blue','紫':'purple','橙':'orange','红':'red'}[match[2]])+'">'+esc(match[1])+'</span>':esc(part);}).join('、');
  }
  function columnLabel(table,column){return /^elements-(cost|stones)$/.test(table.id)&&['金','木','水','火','土'].includes(column)?column+'需求':cleanSourceLabel(column);}
  function displayTable(table){
    if(!table||table.section!=='cards'||!table.columns.includes('特别说明'))return table;
    var indices=table.columns.map(function(c,i){return c==='特别说明'?-1:i;}).filter(function(i){return i>=0;});
    return Object.assign({},table,{columns:indices.map(function(i){return table.columns[i];}),rows:table.rows.map(function(row){return indices.map(function(i){return row[i];});})});
  }
  function hasRecommendedView(table,width){
    return Boolean(table&&(table.id==='origins-all'||table.id==='levels-leagues'||width<760&&(['levels','disciples'].includes(table.section)||/^speed-(paid|free)-ranking$/.test(table.id)||table.section==='guardians'&&/aid-|base-skills/.test(table.id))));
  }
  function guideText(guide,album){
    if(guide.id==='guide-4'){
      function values(row){return [['生命','血'],['攻击','攻'],['防御','防'],['内力','内力'],['护盾','护盾']].map(function(pair){return row[pair[0]]/10000+'w'+pair[1];}).join(' ');}
      return '单册：'+values(album.single_card)+'。\n\n三册合计：'+values(album.three_cards_total)+'。\n\n一个红卡册满级消耗75个三级迷珏；三个总共75×3=225个三级迷珏。';
    }
    return guide.text.split('\n').filter(function(line){return !line.trim().startsWith('>')&&!line.includes('补图06包含实际游戏奖励截图');}).join('\n').replace(/原图写[：:]\s*/g,'').replace(/原图示例描述[：:]\s*/g,'').replace(/[`「」“”"]/g,'').trim();
  }
  function groupFor(table){
    var id=table.id;
    if(table.section==='elements')return /^elements-(cost|stones)$/.test(id)?'气蕴数量与五极石':/mappings$/.test(id)?'金／木／水／火／土抵抗组合':'';
    if(table.section==='guardians')return id==='guardians-strengthening-100'?'强化材料':/materials$/.test(id)?'进阶材料':/aid-/.test(id)?'援助弟子':'守护神技能';
    if(table.section==='origins')return id==='origins-all'?'按弟子查询':'按来源查询';
    if(table.section==='speed')return id.includes('paid')?'氪佬版':'平民版';
    if(table.section==='spirits')return id==='spirits-elements'?'五行器灵':id==='spirits-fates'?'命格属性':'搭配建议';
    if(table.section==='disciples')return id==='disciples-skill-evolution'?'技能进化材料':id==='disciples-evolution-10'?'弟子进化材料':'弟子突破';
    return '';
  }
  function columnMenu(list,selected){
    var groups=new Map();list.forEach(function(t){var key=groupFor(t);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(t);});
    var current=list.find(function(t){return t.id===selected;})||list[0];
    return '<div class="ref-column-control"'+(list.length===1?' hidden':'')+'><span id="ref-column-label">资料栏目</span><details class="ref-column-menu"><summary aria-labelledby="ref-column-label ref-column-current"><span id="ref-column-current" data-ref-column-title>'+esc(current?titleFor(current):'资料栏目')+'</span></summary><div class="ref-column-options">'+Array.from(groups.entries()).map(function(entry){return '<div class="ref-column-group"'+(entry[0]?' role="group" aria-label="'+esc(entry[0])+'"':'')+'>'+(entry[0]?'<strong>'+esc(entry[0])+'</strong>':'')+entry[1].map(function(t){return '<button type="button" data-ref-table-option="'+esc(t.id)+'"'+(t.id===selected?' aria-current="true"':'')+'>'+esc(titleFor(t))+'</button>';}).join('')+'</div>';}).join('')+'</div></details></div>';
  }
  function init(root){
    root=root||window;
    var host=root.document.getElementById('partition-other-reference');
    if(!host||host.dataset.refReady)return;
    host.dataset.refReady='true';
    var data=Object.assign({},root.OTHER_REFERENCE_DATA,{sections:directorySections(root)}),tables=tablesFor(root),states={},sectionId='',homeScroll=0,restoreButton=null,zoom=1,fitWidth=0,pointers=new Map(),pinch=0;
    var directoryQuery='',sorting=false,sortSelection='',orderError='',savedOrder=null;
    try{savedOrder=JSON.parse(root.localStorage.getItem(ORDER_KEY));}catch(error){/* A directory preference never blocks access to settings. */}
    var sectionOrder=normalizeSectionOrder(data.sections,savedOrder);
    function state(){if(!states[sectionId])states[sectionId]={query:'',table:sectionId==='cards'?'cards-substats-10':sectionId==='guardians'?'guardians-red-materials':'',quality:'',attribute:'',view:['cards','war-patterns'].includes(sectionId)?'table':'auto',sort:sectionId==='speed'?'pvp':'source',band:'',scroll:0,perTable:{}};return states[sectionId];}
    function sourceButtons(paths){return '<div class="ref-sources">'+paths.map(function(p,i){return '<button type="button" class="seg" data-ref-image="'+esc(p)+'">'+(['guardians','spirits'].includes(sectionId)?'查看图片':'查看原图')+(paths.length>1?' '+(i+1):'')+'</button>';}).join('')+(sectionId==='origins'&&currentTable().id==='origins-all'&&state().view==='auto'?'<button type="button" class="seg" data-ref-origin-toggle aria-expanded="false">一键展开</button>':'')+'</div>';}
    function updateOriginToggle(){
      var button=body.querySelector('[data-ref-origin-toggle]');if(!button)return;
      var cards=Array.from(body.querySelectorAll('[data-ref-origin]')),expanded=cards.length>0&&cards.every(function(card){return card.open;});
      button.textContent=expanded?'一键收起':'一键展开';button.setAttribute('aria-expanded',String(expanded));button.disabled=!cards.length;
    }
    var viewer=root.document.createElement('dialog');viewer.className='ref-viewer';viewer.setAttribute('aria-label','图片查看器');
    viewer.innerHTML='<header><div class="ref-viewer-tools"><button type="button" class="seg" data-ref-zoom="out" aria-label="缩小图片">−</button><output aria-live="polite">100%</output><button type="button" class="seg" data-ref-zoom="in" aria-label="放大图片">＋</button><button type="button" class="seg" data-ref-zoom="reset">适应宽度</button><button type="button" class="seg" data-ref-close>关闭</button></div></header><p class="ref-image-status" role="status"></p><button type="button" class="seg" data-ref-retry hidden>重新加载图片</button><div class="ref-image-stage" tabindex="0" aria-label="图片滚动区域"><img alt="资料图片" draggable="false"></div>';
    var body=root.document.createElement('div');host.append(body,viewer);
    var sixHallsRequest=0,sixHallsReady=false;
    var img=viewer.querySelector('img'),stage=viewer.querySelector('.ref-image-stage'),status=viewer.querySelector('.ref-image-status');
    function changeZoom(next){zoom=Math.max(0.5,Math.min(4,next));if(fitWidth)img.style.width=(fitWidth*zoom)+'px';viewer.querySelector('output').textContent=Math.round(zoom*100)+'%';}
    img.addEventListener('load',function(){fitWidth=Math.min(img.naturalWidth,stage.clientWidth-2);status.textContent='原始尺寸 '+img.naturalWidth+' × '+img.naturalHeight;viewer.querySelector('[data-ref-retry]').hidden=true;changeZoom(1);});
    img.addEventListener('error',function(){status.textContent='图片加载失败，请检查网络后重试。';viewer.querySelector('[data-ref-retry]').hidden=false;});
    function closeViewer(){if(viewer.open)viewer.close();}
    viewer.addEventListener('close',function(){pointers.clear();if(host.hidden)return;var target=restoreButton&&restoreButton.isConnected?restoreButton:body.querySelector('h2');if(target)target.focus({preventScroll:true});});
    viewer.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-ref-close'))closeViewer();if(b.dataset.refZoom)changeZoom(b.dataset.refZoom==='reset'?1:zoom*(b.dataset.refZoom==='in'?1.25:0.8));if(b.hasAttribute('data-ref-retry')){status.textContent='正在重新加载图片…';var src=img.src;img.removeAttribute('src');img.src=src;}});
    viewer.addEventListener('keydown',function(e){if(e.key==='+'||e.key==='='){e.preventDefault();changeZoom(zoom*1.25);}if(e.key==='-'){e.preventDefault();changeZoom(zoom*0.8);}});
    stage.addEventListener('wheel',function(e){if(e.ctrlKey){e.preventDefault();changeZoom(zoom*(e.deltaY<0?1.1:0.9));}},{passive:false});
    stage.addEventListener('pointerdown',function(e){pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(e.pointerType==='touch'||zoom>1){stage.setPointerCapture(e.pointerId);e.preventDefault();}if(pointers.size===2){var p=Array.from(pointers.values());pinch=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);}});
    stage.addEventListener('pointermove',function(e){if(!pointers.has(e.pointerId))return;var old=pointers.get(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2){var p=Array.from(pointers.values()),distance=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);if(pinch)changeZoom(zoom*distance/pinch);pinch=distance;e.preventDefault();}else if(e.pointerType==='touch'||zoom>1){stage.scrollLeft-=e.clientX-old.x;stage.scrollTop-=e.clientY-old.y;e.preventDefault();}});
    ['pointerup','pointercancel','pointerleave'].forEach(function(type){stage.addEventListener(type,function(e){pointers.delete(e.pointerId);pinch=0;});});
    function openImage(path,button){
      if(!data.images.some(function(i){return i.path===path;}))return;
      restoreButton=button;fitWidth=0;changeZoom(1);status.textContent='正在加载图片…';
      var url=encodeURI('assets/other-reference/sources/'+path);
      viewer.showModal();img.style.width='100%';img.src=url;stage.scrollTo(0,0);
    }
    function notifySixHalls(active){root.document.dispatchEvent(new root.CustomEvent('qinshi:reference-sectionchange',{detail:{section:active?'six-halls':''}}));}
    function parkSixHalls(){
      sixHallsRequest++;
      var partition=root.document.getElementById('partition-six-halls');
      if(partition){partition.hidden=true;partition.dataset.referenceEmbedded='true';if(partition.parentNode!==host)host.appendChild(partition);}
      notifySixHalls(false);
    }
    function showSixHalls(){
      parkSixHalls();closeViewer();
      sixHallsReady=false;
      var request=++sixHallsRequest,partition=root.document.getElementById('partition-six-halls');
      body.innerHTML='<section class="panel ref-section" data-ref-kind="six-halls"><header class="ref-heading"><h2 tabindex="-1">六堂</h2><button type="button" class="seg" data-ref-home>返回目录</button></header><p data-ref-six-halls-status role="status">正在加载六堂…</p><button type="button" class="seg" data-ref-six-halls-retry hidden>重新加载</button><div class="ref-six-halls-slot"></div></section>';
      var message=body.querySelector('[data-ref-six-halls-status]'),retry=body.querySelector('[data-ref-six-halls-retry]');
      if(partition)body.querySelector('.ref-six-halls-slot').appendChild(partition);
      Promise.resolve().then(function(){
        if(!partition)throw new Error('Six halls host unavailable');
        if(root.QinshiPartitionLoader)return root.QinshiPartitionLoader.ensure('six-halls');
        if(!root.SIX_HALLS_UI)throw new Error('Six halls loader unavailable');
        root.SIX_HALLS_UI.init(root);
      }).then(function(){
        if(request!==sixHallsRequest||sectionId!=='six-halls')return;
        sixHallsReady=true;message.hidden=true;
        if(!host.hidden){partition.hidden=false;notifySixHalls(true);}
      }).catch(function(){
        if(request!==sixHallsRequest||sectionId!=='six-halls')return;
        message.textContent='六堂加载失败，请重试。';retry.hidden=false;
      });
    }
    function home(){
      root.document.dispatchEvent(new root.CustomEvent('qinshi:reference-sectionchange',{detail:{section:''}}));
      parkSixHalls();
      body.innerHTML='<section class="panel ref-directory"><h2 tabindex="-1">其他资料</h2><div class="ref-directory-controls"><label><input type="search" aria-label="搜索分区" data-ref-directory-search placeholder="输入分区名称" value="'+esc(directoryQuery)+'"'+(sorting?' disabled':'')+'></label><button type="button" class="seg" data-ref-sort-toggle aria-pressed="'+sorting+'">'+(sorting?'完成排序':'自定义排序')+'</button><button type="button" class="seg" data-ref-order-reset'+(sorting?'':' hidden')+'>恢复默认</button></div><p class="ref-order-error" data-ref-order-status role="status" hidden></p><nav class="ref-index" aria-label="其他资料目录"></nav><p data-ref-directory-empty hidden>没有符合条件的分区</p></section>';
      directoryResults();
    }
    function directoryResults(){
      var sections=sectionOrder.map(function(id){return data.sections.find(function(s){return s.id===id;});});
      var matches=filterSections(sections,directoryQuery);
      body.querySelector('.ref-index').innerHTML=matches.map(function(s){
        var index=sectionOrder.indexOf(s.id);
        return '<div class="ref-index-item"><button type="button" data-ref-section="'+s.id+'"'+(sorting?' aria-pressed="'+(sortSelection===s.id)+'"':'')+'><span>'+String(index+1).padStart(2,'0')+'</span><strong>'+esc(s.name)+'</strong>'+(s.description?'<small>'+esc(s.description)+'</small>':'')+'</button></div>';
      }).join('');
      body.querySelector('[data-ref-directory-empty]').hidden=matches.length!==0;
      var status=body.querySelector('[data-ref-order-status]');status.textContent=orderError;status.hidden=!orderError;
    }
    function saveOrder(){
      try{root.localStorage.setItem(ORDER_KEY,JSON.stringify(sectionOrder));orderError='';}
      catch(error){orderError='排序暂未保存，刷新后可能恢复原顺序。';}
    }
    function sectionTables(){var list=tables.filter(function(t){return t.section===sectionId&&t.id!=='cards-album';});if(sectionId==='levels')list.sort(function(a,b){return (a.id==='levels-features'?-1:0)-(b.id==='levels-features'?-1:0);});return list;}
    function currentTable(){var s=state(),list=sectionTables();return list.find(function(t){return t.id===s.table;})||list[0];}
    function searchHint(table){
      var id=table&&table.id||'';
      if(sectionId==='cards')return '搜索卡片属性或档位数值，如：速度 / 2.52';
      if(sectionId==='origins')return '搜索弟子名或获取来源，如：自选包 / 活动';
      if(sectionId==='treasure')return '搜索灵宝进阶阶段、材料或消耗数量';
      if(sectionId==='speed')return /components/.test(id)?'搜索速度加成项目或原图说明':'搜索神将名、编号或速度数值';
      if(sectionId==='levels')return id==='levels-leagues'?'搜索联赛、服务器类别或等级区间':'搜索开放功能、等级或前置条件';
      if(sectionId==='spirits')return id==='spirits-combinations'?'搜索命格名称或搭配内容':id==='spirits-fates'?'搜索命格、加成属性或剑／盾位弟子':'搜索器灵名、五行、品质或基础属性';
      if(sectionId==='disciples')return id==='disciples-soul-fruit'?'搜索弟子阶数或神魄、神果需求数量':id==='disciples-breakthrough-1-10'?'搜索突破阶段或橙弟子、神弟子魂魄数量，如：9→10阶':id==='disciples-evolution-10'?'搜索进化阶段或红将进化石数量，如：10000':'搜索技能进化等级或内力丹、进化石需求数量';
      if(sectionId==='elements')return /mappings/.test(id)?'搜索五行词条、属性或气蕴组合':/gains/.test(id)?'搜索品质、进度或五行加成数值':'搜索五行培养项目或消耗说明';
      if(sectionId==='guardians')return id==='guardians-strengthening-100'?'搜索品质或银币、仙书、灵璧石数量，如：红色 / 5049':/materials/.test(id)?'搜索守护神阶数或碎片、残卷、印记数量':/aid/.test(id)?'搜索援助神将、编号或技能效果':'搜索守护神名、阶数或技能效果';
      if(sectionId==='war-patterns')return id==='war-patterns-flip'?'搜索全翻、单点或元宝数量，如：800 / 900':'搜索强化等级或强化石数量，如：14→15级 / 37550';
      return '搜索'+(table?table.columns.slice(0,3).join('、'):'当前资料内容');
    }
    function controls(){
      root.document.dispatchEvent(new root.CustomEvent('qinshi:reference-sectionchange',{detail:{section:sectionId}}));
      if(sectionId==='tool-manual'){parkSixHalls();root.TOOL_MANUAL.mount(root,body);return;}
      if(sectionId==='six-halls'){showSixHalls();return;}
      parkSixHalls();
      if(root.REFERENCE_EXPANSION_UI&&root.REFERENCE_EXPANSION_UI.hasSection(sectionId)){root.REFERENCE_EXPANSION_UI.mount(root,body,sectionId);return;}
      if(sectionId==='limited-events'){body.innerHTML=limitedEventsHtml(data.limitedEvents);return;}
      var s=state(),section=data.sections.find(function(x){return x.id===sectionId;}),list=sectionTables(),table=currentTable();
      if(table)s.table=table.id;
      if(table&&table.id==='cards-workbook'){
        body.innerHTML='<section class="panel ref-section" data-ref-kind="cards"><header class="ref-heading"><h2 tabindex="-1">诸子卡</h2><button type="button" class="seg" data-ref-home>返回目录</button></header>'+columnMenu(list,s.table)+'<div data-wb-albums-host></div></section>';
        root.WORKBOOK_REFERENCE_UI.mount(root,body.querySelector('[data-wb-albums-host]'),'albums');return;
      }
      var cards=sectionId==='cards';
      body.innerHTML='<section class="panel ref-section"'+(cards?' data-ref-kind="cards"':sectionId==='speed'?' data-ref-kind="speed"':'')+'><header class="ref-heading"><h2 tabindex="-1">'+esc(section.name)+'</h2><button type="button" class="seg" data-ref-home>返回目录</button></header><div class="ref-controls"><label>'+(cards?'查找属性':'查找资料')+'<input type="search" data-ref-search placeholder="'+esc(searchHint(table))+'" value="'+esc(s.query)+'"></label>'+columnMenu(list,s.table)+(sectionId==='elements'?'<label data-ref-attribute-label hidden>属性<select data-ref-attribute><option value="">全部属性</option></select></label>':'<label data-ref-quality-label hidden>品质<select data-ref-quality><option value="">全部品质</option></select></label>')+'<label'+(sectionId==='levels'?'':' hidden')+'>等级区间<select data-ref-band><option value="">全部等级</option>'+Array.from({length:10},function(_,i){return '<option value="'+(i*10)+'">'+(i*10)+'–'+(i===9?100:i*10+9)+'级</option>';}).join('')+'</select></label><label>展示方式<select data-ref-view></select></label><label data-ref-sort-label'+(sectionId==='speed'?'':' hidden')+'>浏览排序<select data-ref-sort><option value="panel">面板速度降序</option><option value="pvp">PVP速度降序</option></select></label><button class="seg" type="button" data-ref-clear>清除筛选</button></div><div data-ref-results aria-live="polite"></div></section>';
      body.querySelector('.ref-section').dataset.refKind=sectionId;
      body.querySelector('[data-ref-search]').placeholder=searchHint(table);
      body.querySelector('[data-ref-sort]').value=s.sort;body.querySelector('[data-ref-band]').value=s.band;
      if(sectionId==='disciples')body.querySelector('[data-ref-clear]').insertAdjacentHTML('beforebegin','<label>快捷查找等级<select data-ref-level-search><option value="">全部等级</option></select></label>');
      fillQuality();results();
    }
    function updateViewOptions(table){
      var select=body.querySelector('[data-ref-view]'),s=state(),recommended=hasRecommendedView(table,host.getBoundingClientRect().width),selected=s.view==='auto'&&!recommended?'table':s.view;
      var league=table&&table.id==='levels-leagues';
      if(league&&s.view==='table'){s.view='auto';selected='auto';}
      var choices=(recommended?[['auto','推荐视图']]:[]).concat(league?[]:[['table','原始对照表']]).concat([['cards','逐项卡片']]);
      if(table&&table.id==='origins-all'){
        if(s.view==='cards')s.view='auto';
        selected=s.view;choices=[['auto','逐项卡片'],['table','原始对照表']];
      }
      var html=choices.map(function(choice){return '<option value="'+choice[0]+'"'+(choice[0]===selected?' selected':'')+'>'+choice[1]+'</option>';}).join('');
      if(select.innerHTML!==html)select.innerHTML=html;
      select.value=selected;
    }
    function fillQuality(){var table=currentTable(),s=state(),select=body.querySelector('[data-ref-quality]'),label=body.querySelector('[data-ref-quality-label]'),index=table?table.columns.indexOf('品质'):-1;
      if(select){label.hidden=index<0;var values=index<0?[]:Array.from(new Set(table.rows.map(function(row){return row[index];})));select.innerHTML='<option value="">全部品质</option>'+values.map(function(v){return '<option value="'+esc(v)+'">'+esc(v)+'</option>';}).join('');if(!values.includes(s.quality))s.quality='';select.value=s.quality;}
      var attribute=body.querySelector('[data-ref-attribute]');if(attribute){var attrs=isMapping(table)?Array.from(new Set(table.rows.map(function(row){return row[1];}))):[];body.querySelector('[data-ref-attribute-label]').hidden=!attrs.length;attribute.innerHTML='<option value="">全部属性</option>'+attrs.map(function(v){return '<option value="'+esc(v)+'">'+esc(v)+'</option>';}).join('');if(!attrs.includes(s.attribute))s.attribute='';attribute.value=s.attribute;}
      var level=body.querySelector('[data-ref-level-search]');if(level){var levels=Array.from(new Set(table.rows.flatMap(function(row){return row.slice(0,2);}).filter(function(v){return /^\d+(?:级|阶)$/.test(v);})));level.innerHTML='<option value="">全部等级</option>'+levels.map(function(v){return '<option value="'+esc(v)+'">'+esc(v)+'</option>';}).join('');level.value=levels.includes(s.query)?s.query:'';}
    }
    function renderTable(table,rows){
      if(table.id==='spirits-elements'){
        var spiritColumns=table.columns,qualityIndex=spiritColumns.indexOf('品质'),nameIndex=spiritColumns.indexOf('器灵名称'),qualities=Object.create(null);
        table.rows.forEach(function(row){qualities[row[nameIndex]]=row[qualityIndex];});
        table=Object.assign({},table,{columns:spiritColumns.filter(function(c){return c!=='品质';}),spiritQualities:qualities});
        rows=rows.map(function(row){return row.filter(function(value,i){return i!==qualityIndex;});});
      }
      // Fixed contributions remain in the source data and the components table.
      if(table.id==='speed-free-ranking'){
        var fixedColumns=['黑龙卷轴','焚天印','诸子卡','神行','兵法'];
        var visible=table.columns.map(function(c,i){return fixedColumns.includes(c)?-1:i;}).filter(function(i){return i>=0;});
        var sourceTable=table;
        table=Object.assign({},table,{columns:visible.map(function(i){return sourceTable.columns[i];})});
        rows=rows.map(function(row){return visible.map(function(i){return row[i];});});
      }
      var s=state();
      if(!rows.length)return '<p class="ref-empty" role="status">未找到匹配资料。试试其他关键词，或清除筛选。</p>';
      if(table.id==='spirits-combinations'&&s.view==='cards'){
        var elements=table.columns.map(function(element,i){return {name:element,fates:rows.map(function(row){return row[i];}).filter(function(value){return value&&value!=='—';})};}).filter(function(element){return element.fates.length;});
        return '<div class="ref-spirit-combination-grid">'+elements.map(function(element){return '<article class="ref-spirit-combination"><h3>'+esc(element.name)+'</h3><ul>'+element.fates.map(function(fate){return '<li>'+esc(fate)+'</li>';}).join('')+'</ul></article>';}).join('')+'</div>';
      }
      if(table.id==='levels-leagues'&&s.view==='auto'){
        var leagues=new Map();
        rows.forEach(function(row){if(!leagues.has(row[1]))leagues.set(row[1],new Map());var servers=leagues.get(row[1]);if(!servers.has(row[2]))servers.set(row[2],[]);servers.get(row[2]).push(row[0]);});
        return '<div class="ref-leagues">'+Array.from(leagues.entries()).map(function(league){return '<section class="ref-league-group" data-ref-league-group="'+esc(league[0])+'"><h3>'+cellHtml(table,'联赛',league[0])+'</h3><div>'+Array.from(league[1].entries()).map(function(server){return '<div class="ref-league-row">'+(server[0]?'<strong class="ref-league-server">'+esc(server[0])+'</strong>':'')+'<div class="ref-league-bands">'+server[1].map(function(band){return '<span class="ref-league-band">'+esc(band)+'</span>';}).join('')+'</div></div>';}).join('')+'</div></section>';}).join('')+'</div>';
      }
      if(table.id==='origins-all'&&s.view==='auto'){
        var groups=new Map();rows.forEach(function(row){if(!groups.has(row[0]))groups.set(row[0],[]);groups.get(row[0]).push(row);});
        return '<div class="ref-origins">'+Array.from(groups.entries()).map(function(entry){return '<details data-ref-origin="'+esc(entry[0])+'"><summary><strong>'+cellHtml(table,'弟子',entry[0])+'</strong><span>'+entry[1].length+'项来源</span></summary><ol>'+entry[1].map(function(row){return '<li data-ref-origin-record>'+esc(row[1])+'</li>';}).join('')+'</ol></details>';}).join('')+'</div>';
      }
      if((sectionId==='levels'||sectionId==='disciples')&&s.view==='auto'&&host.getBoundingClientRect().width<760){
        return '<ol class="ref-timeline">'+rows.map(function(row){return '<li><strong>'+cellHtml(table,table.columns[0],row[0])+'</strong><dl>'+table.columns.slice(1).map(function(c,i){return '<div><dt>'+esc(c)+'</dt><dd>'+esc(row[i+1])+'</dd></div>';}).join('')+'</dl></li>';}).join('')+'</ol>';
      }
      if(sectionId==='guardians'&&s.view==='auto'&&host.getBoundingClientRect().width<760&&/aid-|base-skills/.test(table.id)){
        var nameIndex=Math.max(0,table.columns.indexOf('神将名称'));
        return '<div class="ref-skill-list">'+rows.map(function(row){return '<details><summary>'+esc(row[nameIndex])+(nameIndex?' <small>编号 '+esc(row[0])+'</small>':'')+'</summary><div class="ref-detail-body"><dl>'+table.columns.map(function(c,i){return '<div><dt>'+esc(c)+'</dt><dd>'+esc(row[i])+'</dd></div>';}).join('')+'</dl></div></details>';}).join('')+'</div>';
      }
      if(/^speed-(paid|free)-ranking$/.test(table.id)){
        var name=table.columns.indexOf('神将名称'),panel=table.columns.indexOf('面板速度'),pvp=table.columns.indexOf('PVP速度'),order=[name,0,panel,pvp].concat(table.columns.map(function(c,i){return i;}).filter(function(i){return [name,0,panel,pvp].indexOf(i)<0;}));
        if(s.view==='auto'&&host.getBoundingClientRect().width<760)return '<div class="ref-speed-cards"><div class="ref-speed-head"><span>原图名次／名称</span><span>面板</span><span>PVP</span></div>'+rows.map(function(row){return '<details class="ref-speed-row"><summary><span><small class="ref-speed-rank">原图第'+esc(row[0])+'名</small><strong>'+esc(row[name])+'</strong></span><b>'+esc(NUMBER_FORMAT.formatText(row[panel]))+'</b><b class="ref-speed-pvp">'+esc(NUMBER_FORMAT.formatText(row[pvp]))+'</b></summary><div class="ref-detail-body"><dl>'+table.columns.map(function(c,i){return '<div><dt>'+esc(c)+'</dt><dd>'+cellHtml(table,c,row[i])+'</dd></div>';}).join('')+'</dl></div></details>';}).join('')+'</div>';
        table=Object.assign({},table,{columns:order.map(function(i){return table.columns[i];})});rows=rows.map(function(row){return order.map(function(i){return row[i];});});
      }
      if(s.view==='cards')return '<div class="ref-card-grid" style="--ref-card-fields:'+Math.max(1,table.columns.length-1)+';--ref-card-rows:'+Math.max(2,table.columns.length)+'">'+rows.map(function(row){return '<article class="ref-row-card"><h3>'+cellHtml(table,table.columns[0],row[0])+'</h3><dl>'+table.columns.slice(1).map(function(c,i){return '<div><dt>'+esc(columnLabel(table,c))+'</dt><dd>'+cellHtml(table,c,row[i+1])+'</dd></div>';}).join('')+'</dl></article>';}).join('')+'</div>';
      var widths=table.section==='guardians'?(/materials$/.test(table.id)?[22,26,26,26]:table.id==='guardians-base-skills'?[12,9,10,12,57]:table.id==='guardians-aid-skills'?[10,14,16,60]:table.id==='guardians-aid-special'?[10,15,75]:[14,12,74]):table.section==='origins'?[24,76]:table.section==='elements'?(/^elements-(cost|stones)$/.test(table.id)?[24,10,11,11,11,11,11,11]:isMapping(table)?[20,12,68]:table.id==='elements-qiyun-gains'?[12,12,19,19,19,19]:table.id==='elements-stone-gains'?[20,20,30,30]:table.id==='elements-progression'?[26,74]:[]):[];
      if(table.section==='levels')widths=table.id==='levels-features'?[13,37,50]:[24,52,24];
      if(table.section==='spirits')widths=table.id==='spirits-elements'?[10,24,16,50]:table.id==='spirits-fates'?[8,18,18,24,16,16]:[20,20,20,20,20];
      if(table.section==='disciples')widths=table.id==='disciples-skill-evolution'?[18,18,22,22,20]:[22,22,28,28];
      var trainingWidths={'guardians-strengthening-100':[16,20,24,20,20],'disciples-breakthrough-1-10':[20,20,20,20,20],'disciples-evolution-10':[30,35,35],'war-patterns-strengthening':[22,24,27,27],'war-patterns-flip':[28,48,24]};
      if(trainingWidths[table.id])widths=trainingWidths[table.id];
      var colgroup=widths.length?'<colgroup>'+widths.map(function(width){return '<col style="width:'+width+'%">';}).join('')+'</colgroup>':'';
      return '<div class="ref-table-scroll" tabindex="0" role="region" aria-label="'+esc(titleFor(table))+'对照表"><table data-ref-table-id="'+esc(table.id)+'" class="ref-table'+(table.section==='cards'?' ref-card-stats':'')+(isMapping(table)?' ref-element-mappings':'')+(table.section==='origins'?' ref-origin-table':'')+(table.section==='treasure'?' ref-treasure-table':'')+'"><caption class="ref-visually-hidden">'+esc(titleFor(table))+'</caption>'+colgroup+'<thead><tr>'+table.columns.map(function(c){return '<th scope="col">'+esc(columnLabel(table,c))+'</th>';}).join('')+'</tr></thead><tbody>'+rows.map(function(row){return '<tr>'+row.map(function(v,i){var quality=table.columns[i]==='品质'&&/^[蓝紫橙红]$/.test(v);return i===0&&table.id!=='spirits-combinations'?'<th scope="row">'+cellHtml(table,table.columns[i],v)+'</th>':'<td'+(String(v).length>20?' class="ref-long-text"':'')+'>'+(quality?'<span class="ref-quality ref-quality-'+({'蓝':'blue','紫':'purple','橙':'orange','红':'red'}[v])+'">'+esc(v)+'</span>':cellHtml(table,table.columns[i],v))+'</td>';}).join('')+'</tr>';}).join('')+'</tbody></table></div>';
    }
    function results(){
      if(sectionId==='tool-manual'||sectionId==='six-halls'||sectionId==='limited-events'||currentTable()&&currentTable().id==='cards-workbook'||root.REFERENCE_EXPANSION_UI&&root.REFERENCE_EXPANSION_UI.hasSection(sectionId))return;
      var table=displayTable(currentTable()),s=state(),html='';
      updateViewOptions(table);
      if(table){
        var rows=filterRows(table,s.query,sectionId==='elements'?'':s.quality);if(isMapping(table)&&s.attribute)rows=rows.filter(function(row){return row[1]===s.attribute;});if(sectionId==='levels'&&s.band!=='')rows=rows.filter(function(row){return matchesLevelBand(row[0],s.band);});
        if(sectionId==='speed'){var index=table.columns.findIndex(function(c){return s.sort==='pvp'?/PVP/i.test(c):/面板/.test(c);});if(index>=0)rows=rows.slice().sort(function(a,b){return parseFloat(String(b[index]).replace(/,/g,''))-parseFloat(String(a[index]).replace(/,/g,''));});}
        var count=table.id==='origins-all'&&s.view==='auto'?new Set(rows.map(function(r){return r[0];})).size+'名弟子 · '+rows.length+'条来源记录':'匹配 '+rows.length+'／'+table.rows.length+'条';
        if(table.parts){
          var parts=table.parts.map(function(part){return {table:part,rows:filterRows(part,s.query,'')};}),matched=parts.reduce(function(n,p){return n+p.rows.length;},0),total=table.parts.reduce(function(n,p){return n+p.rows.length;},0);
          html='<div class="ref-result-toolbar"><span>匹配 '+matched+'／'+total+'条</span>'+sourceButtons(table.sourcePaths||[])+'</div>'+(matched?'<div class="ref-element-gains">'+parts.filter(function(p){return p.rows.length;}).map(function(p){return '<section><h3>'+esc(titleFor(p.table))+'</h3>'+renderTable(p.table,p.rows)+'</section>';}).join('')+'</div>':renderTable(table,[]));
        }else html='<div class="ref-result-toolbar"><span>'+count+'</span>'+sourceButtons(table.sourcePaths||[])+'</div>'+(table.verification==='partial'?'<p class="ref-warning" role="note">部分转录 · 存在待核对内容</p>':'')+renderTable(table,rows);
      }else html='<p class="ref-empty">暂无资料。</p>';
      if(sectionId==='cards'){
        html+='<section class="ref-guides"><h3>红卡攻略</h3><details class="ref-guide-library"><summary>查看攻略章节</summary>'+data.guides.map(function(g){return '<details data-ref-guide="'+esc(g.id)+'"><summary>'+esc(g.title)+'</summary><div class="ref-guide-text">'+esc(guideText(g,data.cardAlbum))+'</div>'+sourceButtons(g.sourcePaths||[])+'</details>';}).join('')+'</details></section>';
      }
      body.querySelector('[data-ref-results]').innerHTML=html;
      updateOriginToggle();
    }
    function closeColumnMenu(focus){var menu=body.querySelector('.ref-column-menu');if(menu&&menu.open){menu.open=false;if(focus)menu.querySelector('summary').focus({preventScroll:true});}}
    function switchTable(id){
      var s=state(),previous=s.table;if(!sectionTables().some(function(t){return t.id===id;}))return;
      s.perTable[s.table]={query:s.query,quality:s.quality,attribute:s.attribute,view:s.view,sort:s.sort,band:s.band};s.table=id;
      Object.assign(s,s.perTable[id]||{query:'',quality:'',attribute:'',view:['cards','war-patterns'].includes(sectionId)?'table':'auto',sort:sectionId==='speed'?'pvp':'source',band:''});
      if(id==='cards-workbook'||previous==='cards-workbook'){controls();return;}
      body.querySelector('[data-ref-band]').value=s.band;body.querySelector('[data-ref-search]').value=s.query;body.querySelector('[data-ref-sort]').value=s.sort;
      body.querySelector('[data-ref-search]').placeholder=searchHint(currentTable());
      body.querySelector('[data-ref-column-title]').textContent=titleFor(currentTable());
      body.querySelectorAll('[data-ref-table-option]').forEach(function(button){if(button.dataset.refTableOption===id)button.setAttribute('aria-current','true');else button.removeAttribute('aria-current');});
      fillQuality();results();closeColumnMenu(true);
    }
    root.document.addEventListener('click',function(e){var menu=body.querySelector('.ref-column-menu');if(menu&&!menu.contains(e.target))closeColumnMenu(false);});
    body.addEventListener('focusout',function(e){var menu=body.querySelector('.ref-column-menu');if(menu&&menu.contains(e.target)&&e.relatedTarget&&!menu.contains(e.relatedTarget))closeColumnMenu(false);});
    body.addEventListener('keydown',function(e){if(e.key==='Escape'&&e.target.closest('.ref-column-menu')){e.preventDefault();closeColumnMenu(true);}else if(e.key==='Escape'&&!sectionId&&sorting&&sortSelection){var id=sortSelection;sortSelection='';directoryResults();var button=Array.from(body.querySelectorAll('[data-ref-section]')).find(function(node){return node.dataset.refSection===id;});if(button)button.focus({preventScroll:true});}});
    body.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;
      if(b.hasAttribute('data-ref-origin-name')){e.preventDefault();root.document.dispatchEvent(new root.CustomEvent('qinshi:origin-atlas',{detail:{name:b.dataset.refOriginName}}));}
      else if(b.hasAttribute('data-ref-origin-toggle')){
        var cards=Array.from(body.querySelectorAll('[data-ref-origin]')),expand=cards.some(function(card){return !card.open;});
        cards.forEach(function(card){card.open=expand;});updateOriginToggle();
      }
      else if(b.dataset.refSection){
        if(!sorting){openSection(root,b.dataset.refSection);return;}
        var id=b.dataset.refSection;
        if(sortSelection&&sortSelection!==id){sectionOrder=swapSectionOrder(sectionOrder,sortSelection,id);sortSelection='';saveOrder();}
        else sortSelection=sortSelection===id?'':id;
        directoryResults();var focus=Array.from(body.querySelectorAll('[data-ref-section]')).find(function(button){return button.dataset.refSection===id;});if(focus)focus.focus({preventScroll:true});
      }
      else if(b.hasAttribute('data-ref-sort-toggle')){sorting=!sorting;sortSelection='';if(sorting)directoryQuery='';home();body.querySelector('[data-ref-sort-toggle]').focus({preventScroll:true});}
      else if(b.hasAttribute('data-ref-order-reset')){sortSelection='';sectionOrder=normalizeSectionOrder(data.sections,null);saveOrder();directoryResults();}
      else if(b.hasAttribute('data-ref-home')){state().scroll=root.scrollY;sectionId='';home();root.scrollTo({top:homeScroll,behavior:'instant'});body.querySelector('h2').focus({preventScroll:true});}
      else if(b.dataset.refImage)openImage(b.dataset.refImage,b);
      else if(b.dataset.refTableOption)switchTable(b.dataset.refTableOption);
      else if(b.hasAttribute('data-ref-six-halls-retry'))showSixHalls();
      else if(b.hasAttribute('data-ref-clear')){var s=state();s.query='';s.quality='';s.attribute='';s.band='';body.querySelector('[data-ref-band]').value='';body.querySelector('[data-ref-search]').value='';var quality=body.querySelector('[data-ref-quality]'),attribute=body.querySelector('[data-ref-attribute]');if(quality)quality.value='';if(attribute)attribute.value='';var level=body.querySelector('[data-ref-level-search]');if(level)level.value='';results();}
    });
    body.addEventListener('toggle',function(e){if(e.target.hasAttribute('data-ref-origin'))updateOriginToggle();},true);
    body.addEventListener('input',function(e){if(e.target.hasAttribute('data-ref-directory-search')){directoryQuery=e.target.value;if(!e.isComposing)directoryResults();}else if(e.target.hasAttribute('data-ref-search')){state().query=e.target.value;var level=body.querySelector('[data-ref-level-search]');if(level)level.value=e.target.value;if(!e.isComposing)results();}});
    body.addEventListener('compositionend',function(e){if(e.target.hasAttribute('data-ref-directory-search')){directoryQuery=e.target.value;directoryResults();}else if(e.target.hasAttribute('data-ref-search')){state().query=e.target.value;results();}});
    body.addEventListener('change',function(e){if(e.target.hasAttribute('data-ref-search')||!e.target.matches('select'))return;var s=state();if(e.target.hasAttribute('data-ref-band'))s.band=e.target.value;if(e.target.hasAttribute('data-ref-quality'))s.quality=e.target.value;if(e.target.hasAttribute('data-ref-attribute'))s.attribute=e.target.value;if(e.target.hasAttribute('data-ref-view'))s.view=e.target.value;if(e.target.hasAttribute('data-ref-sort'))s.sort=e.target.value;if(e.target.hasAttribute('data-ref-level-search')){s.query=e.target.value;body.querySelector('[data-ref-search]').value=s.query;}results();});
    root.document.addEventListener('qinshi:reference-image',function(e){if(sectionId==='six-halls'&&!host.hidden&&e.detail)openImage(e.detail.path,e.detail.trigger);});
    root.document.addEventListener('qinshi:partitionchange',function(e){
      if(e.detail.name!=='other-reference'){closeViewer();return;}
      if(sectionId==='six-halls'){
        var partition=root.document.getElementById('partition-six-halls');
        if(sixHallsReady&&partition&&body.contains(partition)){partition.hidden=false;notifySixHalls(true);}else showSixHalls();
      }
    });
    sectionOpeners.set(host,function(id){
      sortSelection='';
      if(id===''){sectionId='';home();return true;}
      if(!data.sections.some(function(section){return section.id===id;}))return false;
      sorting=false;
      var target=data.sections.find(function(section){return section.id===id;});
      if(target.partition){root.document.dispatchEvent(new root.CustomEvent('qinshi:reference-navigate',{detail:{name:target.partition}}));return true;}
      if(!sectionId)homeScroll=root.scrollY;
      sectionId=id;controls();root.scrollTo({top:state().scroll||0,behavior:'instant'});
      var title=body.querySelector('h2');if(title)title.focus({preventScroll:true});return true;
    });
    navigationViews.set(host,{
      capture:function(){
        if(sectionId!=='origins')return {};
        var s=state(),active=root.document.activeElement;
        return {section:sectionId,table:s.table,query:s.query,quality:s.quality,attribute:s.attribute,view:s.view,sort:s.sort,band:s.band,
          expanded:Array.from(body.querySelectorAll('[data-ref-origin][open]')).map(function(card){return card.dataset.refOrigin;}),
          scrollLeft:(body.querySelector('.ref-table-scroll')||{}).scrollLeft||0,
          focusedName:active&&active.dataset?active.dataset.refOriginName||'':''};
      },
      restore:function(snapshot){
        if(!snapshot||snapshot.section!=='origins')return;
        sectionId='origins';var s=state();
        ['table','query','quality','attribute','view','sort','band'].forEach(function(key){if(snapshot[key]!==undefined)s[key]=snapshot[key];});
        controls();
        var expanded=new Set(snapshot.expanded||[]);
        body.querySelectorAll('[data-ref-origin]').forEach(function(card){card.open=expanded.has(card.dataset.refOrigin);});
        updateOriginToggle();
        var scroll=body.querySelector('.ref-table-scroll');if(scroll)scroll.scrollLeft=Number(snapshot.scrollLeft)||0;
        var focus=Array.from(body.querySelectorAll('[data-ref-origin-name]')).find(function(button){return button.dataset.refOriginName===snapshot.focusedName;});
        if(focus)focus.focus({preventScroll:true});
      }
    });
    home();
    var narrow=host.getBoundingClientRect().width<760,resizePending=false;
    if(root.ResizeObserver)new root.ResizeObserver(function(){var next=host.getBoundingClientRect().width<760;if(next===narrow||host.hidden)return;narrow=next;if(!sectionId||resizePending)return;resizePending=true;root.requestAnimationFrame(function(){resizePending=false;if(sectionId&&!host.hidden)results();});}).observe(host);
  }
  return {init:init,openSection:openSection,captureView:captureView,restoreView:restoreView,directorySections:directorySections,normalizeSectionOrder:normalizeSectionOrder,swapSectionOrder:swapSectionOrder,filterSections:filterSections,filterRows:filterRows,tablesFor:tablesFor,matchesLevelBand:matchesLevelBand,guideText:guideText,hasRecommendedView:hasRecommendedView,formatReferenceValue:formatReferenceValue};
});
