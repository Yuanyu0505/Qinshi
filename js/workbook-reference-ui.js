/* Shared readonly views mounted inside the existing reference partitions. */
(function(root,factory){var api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.WORKBOOK_REFERENCE_UI=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  function esc(value){return String(value==null?'':value).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function mount(root,host,kind){
    if(!host||host.dataset.wbKind===kind)return;
    var data=root.WORKBOOK_COMPLETION_DATA,core=root.WORKBOOK_REFERENCE,format=root.QinshiNumberFormat;
    if(!data||!core){host.textContent='资料未能加载。';return;}
    host.dataset.wbKind=kind;host.classList.add('wb-reference');
    var state={query:'',type:'',mode:'main',progress:'',frequency:'',month:'',year:Number(new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Shanghai',year:'numeric'}).format(new Date()))};
    if(kind==='schedule')state.year=Math.max(2026,Math.min(2028,state.year));
    function num(n){return n==null?'':esc(format?format.format(n):String(n));}
    function totalText(values){return Object.keys(values).map(function(k){return esc(k)+' '+num(values[k]);}).join('、');}
    function albumTable(album){
      var headings=['所需卡片','卡册等级','属性','本档加成','比例','累计生效属性'];
      var cards=album.cards.map(function(c){var quality=String(c.descriptor||'').startsWith('普通')?'common':String(c.descriptor||'').startsWith('稀有')?'rare':String(c.descriptor||'').startsWith('史诗')?'epic':'';return '<div class="wb-album-card'+(quality?' wb-album-quality-'+quality:'')+'">'+esc(c.name)+'<span>'+esc(c.descriptor)+'</span></div>';}).join('');
      return '<div class="ref-table-scroll wb-scroll" tabindex="0" role="region" aria-label="'+esc(album.name)+'资料表"><table class="ref-table wb-table wb-album-table"><thead><tr>'+headings.map(function(h){return '<th scope="col">'+h+'</th>';}).join('')+'</tr></thead><tbody>'+album.tiers.map(function(t,i){return '<tr>'+(i===0?'<td class="wb-album-cards" rowspan="'+album.tiers.length+'">'+cards+'</td>':'')+'<td>'+num(t.level)+'级</td><td>'+esc(t.attribute)+'</td><td>'+num(t.value)+'</td><td>'+num(t.ratio)+'</td><td>'+totalText(core.cumulativeAlbum(album,t.level))+'</td></tr>';}).join('')+'</tbody></table></div>';
    }
    function table(head,rows,attrs){return '<div class="ref-table-scroll wb-scroll" tabindex="0" role="region" aria-label="'+esc(head.join('、'))+'"><table class="ref-table wb-table" '+(attrs||'')+'><thead><tr>'+head.map(function(h){return '<th scope="col">'+esc(h)+'</th>';}).join('')+'</tr></thead><tbody>'+rows.map(function(row){return '<tr>'+row.map(function(v){return '<td>'+(kind==='shop'&&(v==null||String(v).trim()==='')?'—':v)+'</td>';}).join('')+'</tr>';}).join('')+'</tbody></table></div>';}
    function select(label,attr,values,value){return '<label>'+label+'<select '+attr+'>'+values.map(function(v){return '<option value="'+esc(v[0])+'"'+(String(v[0])===String(value)?' selected':'')+'>'+esc(v[1])+'</option>';}).join('')+'</select></label>';}
    function forgeColor(color){
      if(!/^#[\da-f]{6}$/i.test(color||''))return '';
      var quality=core.forgeQuality({color:color});
      return ' data-wb-quality="'+quality+'" style="--wb-quality-color:'+(quality==='orange'?'#f0a04b;--wb-quality-border:#f79646;--wb-quality-background:rgba(247,150,70,.12)':color)+'"';
    }
    function forgeEquipment(item){return '<button type="button" class="wb-purple-equipment wb-source-quality"'+forgeColor(item.color)+' data-wb-pick="'+esc(item.name)+'">'+esc(item.category)+'-'+esc(item.name)+'</button>';}
    function forgeMaterial(m,hit,materialMode){
      var classes='wb-source-quality'+(materialMode?' material-token':'')+(hit?' hit':'');
      var content=esc(m.name)+(m.count===1?'':m.count==null?'（数量缺失）':' ×'+num(m.count));
      return '<button type="button" class="'+classes+' wb-purple-material"'+forgeColor(m.color)+' data-wb-material="'+esc(m.name)+'" aria-label="反查素材'+esc(m.name)+'">'+content+'</button>';
    }
    function forgeTotals(entry,label){
      return '<details class="wb-forge-total" data-wb-forge-total-for="'+esc(entry.item.name)+'"><summary>'+esc(label||'装备合计')+'</summary><div class="forge-stage-materials">'+entry.equipmentTotals.map(function(m){return forgeMaterial(m,false,false);}).join('')+'</div>'+(!entry.summary.complete?'<p class="wb-warning">部分材料数量缺失</p>':'')+'</details>';
    }
    function forgeComparison(entries){
      var headings='<tr><th scope="col">装备</th>'+entries[0].stages.map(function(s){return '<th scope="col">'+esc(s.label)+'</th>';}).join('')+'</tr>';
      var rows=entries.map(function(entry){
        return '<tr class="hit-row" data-wb-forge-result="'+esc(entry.item.name)+'"><td class="forge-eq">'+forgeEquipment(entry.item)+'</td>'+entry.stages.map(function(s,si){
          var hit=entry.hits.some(function(h){return h.stageIdx===si;});
          return '<td data-label="'+esc(s.label)+'"'+(hit?' class="hit-cell"':'')+'><div class="forge-stage-materials">'+s.materials.map(function(m,ti){return core.isForgeStone(m)?'':'<div class="mat-line">'+forgeMaterial(m,entry.hits.some(function(h){return h.stageIdx===si&&h.tokenIdx===ti;}),true)+'</div>';}).join('')+(s.known?'':'<span class="wb-warning">资料不完整</span>')+'</div></td>';
        }).join('')+'</tr>';
      }).join('');
      return '<div class="forge-scroll forge-scroll-material wb-purple-comparison mobile-scroll-region" tabindex="0" role="region" aria-label="紫装素材装备横向对比表，可左右滑动"><table class="forge-h-table"><thead>'+headings+'</thead><tbody>'+rows+'</tbody></table></div><section class="wb-block" data-wb-comparison-totals><div class="wb-forge-total-heading"><h3>装备合计</h3><button type="button" class="seg" data-wb-totals-toggle aria-expanded="false" aria-controls="wb-forge-comparison-total-list">一键展开</button></div><div id="wb-forge-comparison-total-list">'+entries.map(function(entry){return forgeTotals(entry,entry.item.category+'-'+entry.item.name);}).join('')+'</div></section>';
    }
    function forgeTable(entries){
      var materialMode=state.mode==='material';
      return entries.map(function(entry){
        var item=entry.item;
        var rows=entry.stages.map(function(s,si){
          var stageHit=entry.hits.some(function(h){return h.stageIdx===si;});
          var materials=s.materials.map(function(m,ti){return core.isForgeStone(m)?'':forgeMaterial(m,entry.hits.some(function(h){return h.stageIdx===si&&h.tokenIdx===ti;}),materialMode);}).join('');
          return '<tr'+(stageHit?' class="hit-cell"':'')+'><th scope="row"><span class="wb-forge-stage"'+forgeColor(s.equipmentColor)+'>'+esc(s.label)+'</span></th><td><div class="forge-stage-materials">'+materials+(s.known?'':'<span class="wb-warning">资料不完整</span>')+'</div></td></tr>';
        }).join('');
        return '<section class="wb-block" data-wb-forge-result="'+esc(item.name)+'"><h3>'+forgeEquipment(item)+'</h3><div class="wb-scroll wb-forge-vertical"><table class="ref-table wb-table"><thead><tr><th scope="col">锻造阶段</th><th scope="col">所需装备</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+forgeTotals(entry)+'</section>';
      }).join('');
    }
    function forgeStones(){
      var groups=(data.purpleForging.stoneCosts||[]).filter(function(group){return !state.type||group.category===state.type;});
      if(!groups.length)return '';
      var headings='<tr><th scope="col">分类</th>'+groups[0].stages.map(function(s){return '<th scope="col">'+esc(s.label)+'</th>';}).join('')+'<th scope="col">合计</th></tr>';
      var rows=groups.map(function(group){
        var total={};
        var cells=group.stages.map(function(s){s.materials.forEach(function(m){total[m.name]=(total[m.name]||0)+m.count;});return '<td data-label="'+esc(s.label)+'">'+s.materials.map(function(m){return '<span class="wb-forge-stone">'+esc(m.name)+' ×'+num(m.count)+'</span>';}).join('')+'</td>';}).join('');
        return '<tr><th scope="row">'+esc(group.category)+'</th>'+cells+'<td data-label="合计">'+Object.keys(total).map(function(name){return '<span class="wb-forge-stone">'+esc(name)+' ×'+num(total[name])+'</span>';}).join('')+'</td></tr>';
      }).join('');
      return '<section class="wb-block" data-wb-stone-costs><h3>分类阶段石头消耗</h3><div class="wb-scroll wb-forge-stone-overview mobile-scroll-region" tabindex="0" role="region" aria-label="各分类锻造阶段石头消耗横向总表，可左右滑动"><table class="ref-table wb-table"><thead>'+headings+'</thead><tbody>'+rows+'</tbody></table></div></section>';
    }
    var filters='',hint='';
    if(kind==='albums'){
      filters=select('类型','data-wb-type',[['','全部类型'],['基础','基础'],['进阶','进阶'],['高级','高级'],['命名卡册','命名卡册']],'');
      hint='搜索卡册、所需卡片或加成属性，如：操练 / 护盾';
    }else if(kind==='forging'){
      filters=select('分类','data-wb-type',[['','全部分类'],['武器','武器'],['盔甲','盔甲'],['首饰','首饰'],['典籍','典籍']],'');
      hint='搜索紫装名称，如：木剑 / 星云法衣';
    }else if(kind==='shop'){
      filters=select('解锁进度','data-wb-progress',[['','全部进度']].concat(Array.from(new Set(data.shop.map(function(r){return r.progress;}))).map(function(n){return [n,n+'进度解锁'];})), '')+select('出现频率','data-wb-frequency',[['','全部频率']].concat(Array.from(new Set(data.shop.map(function(r){return r.frequency;}))).map(function(v){return [v,v];})), '');
      hint='搜索逐鹿商城商品，如：聚神印 / 红色锻造石';
    }else if(kind==='schedule'){
      filters=select('年份','data-wb-year',[2026,2027,2028].map(function(y){return [y,y+'年'];}),state.year)+select('月份','data-wb-month',[['','全部月份']].concat(Array.from({length:12},function(_,i){return [i+1,(i+1)+'月'];})),state.month);
      hint='搜索堂口或日期，如：魁隗 / 2026-12';
    }
    host.innerHTML='<div class="wb-controls">'+filters+'<label class="wb-search">搜索<input type="search" data-wb-query autocomplete="off" placeholder="'+esc(hint)+'"></label><button type="button" class="seg" data-wb-clear>清除筛选</button></div><div data-wb-results aria-live="polite"></div>';
    if(kind==='forging'){
      host.querySelector('.wb-controls').classList.add('panel','wb-purple-controls');
      host.querySelector('.wb-controls').insertAdjacentHTML('afterbegin','<div class="panel-title">查找方式</div><div class="filter-row wb-purple-modes"><span class="filter-label">模式</span><div class="segs"><button type="button" class="seg active" data-wb-mode="main" aria-pressed="true">作为主锻造装备</button><button type="button" class="seg" data-wb-mode="material" aria-pressed="false">作为素材装备</button></div></div>');
    }
    var results=host.querySelector('[data-wb-results]');
    function syncForgeTotals(){
      var section=results.querySelector('[data-wb-comparison-totals]');
      if(!section)return;
      var details=Array.from(section.querySelectorAll('.wb-forge-total'));
      var expanded=details.length>0&&details.every(function(d){return d.open;});
      var button=section.querySelector('[data-wb-totals-toggle]');
      button.textContent=expanded?'一键收起':'一键展开';
      button.setAttribute('aria-expanded',String(expanded));
    }
    results.addEventListener('toggle',function(e){if(e.target.matches('.wb-forge-total'))syncForgeTotals();},true);
    function render(){
      var html='';
      if(kind==='albums'){
        var albums=core.filterAlbums(data.albums,state.type,state.query);
        html=albums.map(function(a){return '<section class="wb-block" data-wb-album><h3>'+esc(a.name)+'</h3>'+albumTable(a)+'</section>';}).join('');
        if(!albums.length)html='<p role="status">未找到匹配卡册。</p>';
        var totals=core.albumMaterials(data.albums);
        html+='<section class="wb-block"><h3>全部卡册消耗汇总</h3>'+table(['卡片','类型','按卡册汇总'],totals.map(function(c){return [esc(c.name),esc(c.descriptor),num(c.count)];}))+'</section>';
        var mismatches=totals.filter(function(c){var o=data.albumConsumption.find(function(x){return x.name===c.name;});return o&&o.count!==c.count;});
        if(mismatches.length)html+='<p class="wb-warning">原表汇总与逐册卡片存在差异：'+mismatches.map(function(c){var o=data.albumConsumption.find(function(x){return x.name===c.name;});return esc(c.name)+'（逐册 '+num(c.count)+'／原表 '+num(o.count)+'）';}).join('、')+'。</p>';
        var allGains={};data.albums.forEach(function(a){var gain=core.cumulativeAlbum(a,Math.max.apply(null,a.tiers.map(function(t){return t.level;})));Object.keys(gain).forEach(function(k){allGains[k]=(allGains[k]||0)+gain[k];});});
        html+='<section class="wb-block"><h3>全部卡册满级加成</h3>'+table(['属性','逐档合计','原表比例'],data.albumGains.map(function(g){return [esc(g.attribute),num(allGains[g.attribute]),num(g.ratio)];}))+'</section>';
        var gainDifferences=data.albumGains.filter(function(g){return allGains[g.attribute]!==g.value;});
        if(gainDifferences.length)html+='<p class="wb-warning">原表合计与逐档加成存在差异：'+gainDifferences.map(function(g){return esc(g.attribute)+'（逐档 '+num(allGains[g.attribute])+'／原表 '+num(g.value)+'）';}).join('、')+'。</p>';
      }else if(kind==='forging'){
        host.querySelectorAll('[data-wb-mode]').forEach(function(b){b.classList.toggle('active',b.dataset.wbMode===state.mode);b.setAttribute('aria-pressed',String(b.dataset.wbMode===state.mode));});
        host.querySelector('[data-wb-query]').placeholder=state.mode==='material'?'搜索素材名称，查看用于哪些紫装及阶段，如：木剑 / 蓝石':hint;
        var entries=core.findPurpleForging(data.purpleForging.items,state.query,state.mode,state.type);
        if(!state.query.trim()&&state.mode==='main')html='<div class="wb-purple-catalog">'+entries.map(function(entry){return forgeEquipment(entry.item);}).join('')+'</div>';
        else if(!state.query.trim())html='<div class="empty"><p>输入素材名称，查询使用该素材的紫装和锻造阶段。</p></div>';
        else if(entries.length)html=state.mode==='material'?forgeComparison(entries):forgeTable(entries);
        else html='<div class="empty" role="status"><p>'+(state.mode==='material'?'未找到使用该素材的紫装':'未找到匹配紫装')+'</p></div>';
        if(state.mode==='main')html+=forgeStones();
      }else if(kind==='shop'){
        var shop=core.filterShop(data.shop,state.progress===''?null:Number(state.progress),state.frequency,state.query);
        html=shop.length?table(['解锁进度','商品','出现频率','每日上限','单价（逐鹿币）','总价（逐鹿币）','所需元宝'],shop.map(function(r){return [num(r.progress),esc(r.name),esc(r.frequency),num(r.limit),num(r.price),num(r.total),num(r.yuanbao)];})):'<p role="status">未找到匹配商品。</p>';
        html+='<section class="wb-block" data-wb-purchases><h3>花元宝买次数</h3>'+table(['第几次（每日最多10次）','单次消耗元宝','累计消耗元宝'],data.purchases.map(function(r){return [num(r.times),num(r.price),num(r.total)];}))+'</section>';
      }else if(kind==='schedule'){
        var selectedMonth=state.month?state.year+'-'+String(state.month).padStart(2,'0'):'';
        var rows=core.scheduleForYear(state.year,data.scheduleRecords).filter(function(r){return (!selectedMonth||(r.start.slice(0,7)<=selectedMonth&&r.end.slice(0,7)>=selectedMonth))&&[r.start,r.end,r.hall,r.other].join(' ').includes(state.query.trim());});
        html=table(['日期','星期','本堂兑换','本堂换其他','资料状态'],rows.map(function(r){return [esc(r.start)+' 至 '+esc(r.end),'周一至周三',esc(r.hall),esc(r.other),esc(r.source)];}));
      }
      results.innerHTML=html;
    }
    host.addEventListener('input',function(e){if(e.target.hasAttribute('data-wb-query')){state.query=e.target.value;if(!e.isComposing)render();}});
    host.addEventListener('compositionend',function(e){if(e.target.hasAttribute('data-wb-query')){state.query=e.target.value;render();}});
    host.addEventListener('change',function(e){var names={type:'type',mode:'mode',progress:'progress',frequency:'frequency',month:'month',year:'year'};Object.keys(names).forEach(function(k){if(e.target.hasAttribute('data-wb-'+k))state[k]=k==='year'?Number(e.target.value):e.target.value;});render();});
    host.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-wb-totals-toggle')){var details=Array.from(results.querySelectorAll('[data-wb-comparison-totals] .wb-forge-total'));var expand=details.some(function(d){return !d.open;});details.forEach(function(d){d.open=expand;});syncForgeTotals();}else if(b.hasAttribute('data-wb-clear')){state.query='';state.type='';state.mode='main';state.progress='';state.frequency='';state.month='';host.querySelectorAll('input').forEach(function(i){i.value='';});host.querySelectorAll('select').forEach(function(s){if(!s.hasAttribute('data-wb-year'))s.value=s.hasAttribute('data-wb-mode')?'main':'';});render();}else if(b.hasAttribute('data-wb-mode')){state.mode=b.dataset.wbMode;render();}else if(b.hasAttribute('data-wb-pick')){state.mode='main';state.query=b.dataset.wbPick;host.querySelector('[data-wb-query]').value=state.query;render();}else if(b.hasAttribute('data-wb-material')){state.mode='material';state.query=b.dataset.wbMaterial;host.querySelector('[data-wb-query]').value=state.query;render();}});
    render();
  }
  return {mount:mount};
});
