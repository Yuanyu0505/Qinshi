/* Readonly calculations; no account, inventory or browser storage access. */
(function(root,factory){var api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.WORKBOOK_REFERENCE=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  function matches(value,query){return JSON.stringify(value).toLocaleLowerCase().includes(String(query||'').trim().toLocaleLowerCase());}
  function filterAlbums(rows,type,query){return rows.filter(function(a){return (!type||a.type===type)&&matches([a.name,a.cards.map(function(c){return [c.name,c.descriptor];}),a.tiers.map(function(t){return [t.level,t.attribute,t.value,t.ratio];})],query);});}
  function cumulativeAlbum(album,level){var result={};album.tiers.forEach(function(t){if(t.level<=level)result[t.attribute]=(result[t.attribute]||0)+t.value;});return result;}
  function albumMaterials(albums){var result=new Map();albums.forEach(function(a){a.cards.forEach(function(c){if(!result.has(c.name))result.set(c.name,{name:c.name,descriptor:c.descriptor,count:0});result.get(c.name).count+=c.count;});});return Array.from(result.values());}
  function summarizeForge(item,from,to){
    if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to>item.stages.length||from>to)throw new RangeError('Invalid forging interval');
    var counts=new Map(),missing=[];
    item.stages.slice(from,to).forEach(function(s,i){if(!s.known)missing.push(s.label||String(from+i));s.materials.forEach(function(m){if(m.count==null||m.conflict!==undefined)return;counts.set(m.name,(counts.get(m.name)||0)+m.count);});});
    return {materials:Array.from(counts,function(pair){return {name:pair[0],count:pair[1]};}),complete:missing.length===0,missing:missing};
  }
  function forgeName(value){return String(value==null?'':value).trim().toLocaleLowerCase().replace(/[\s·•・]/g,'').replace(/嗜血双刃/g,'嗜血双匕');}
  function isForgeStone(material){return /^(蓝石|紫石|橙石)$/.test(material.name);}
  function forgeQuality(material){
    // Quality follows the workbook font palette, never an equipment-name lookup.
    return {'#0070c0':'blue','#9e5ece':'purple','#e46c0a':'orange'}[String(material.color||'').toLowerCase()]||'unknown';
  }
  function forgeEquipmentTotals(stages){
    var counts=new Map(),qualityOrder={blue:0,purple:1,orange:2,unknown:3};
    stages.forEach(function(s,si){s.materials.forEach(function(m,ti){
      if(isForgeStone(m)||m.count==null||m.conflict!==undefined)return;
      // Same name is not necessarily the same quality in the workbook.
      var key=JSON.stringify([m.name,m.color||'']);
      if(!counts.has(key))counts.set(key,{material:Object.assign({},m,{count:0}),stage:si,position:ti});
      counts.get(key).material.count+=m.count;
    });});
    return Array.from(counts.values()).sort(function(a,b){return qualityOrder[forgeQuality(a.material)]-qualityOrder[forgeQuality(b.material)]||a.stage-b.stage||a.position-b.position;}).map(function(entry){return entry.material;});
  }
  function findPurpleForging(items,query,mode,category){
    var key=forgeName(query),materialMode=mode==='material';
    if(materialMode&&!key)return [];
    return items.filter(function(item){return !category||item.category===category;}).map(function(item){
      var stages=item.stages.filter(function(s){return s.known||s.materials.length>0;}).map(function(s){return Object.assign({},s,{label:s.label==='橙色5→6锻'?'橙色5锻→橙金':s.label});}),hits=[];
      stages.forEach(function(s,si){s.materials.forEach(function(m,ti){if(key&&forgeName(m.name).includes(key))hits.push({stageIdx:si,tokenIdx:ti});});});
      return {item:item,stages:stages,hits:materialMode?hits:[],summary:summarizeForge({stages:stages},0,stages.length),equipmentTotals:forgeEquipmentTotals(stages)};
    }).filter(function(entry){return materialMode?entry.hits.length>0:!key||forgeName(entry.item.name).includes(key);});
  }
  function filterShop(rows,progress,frequency,query){return rows.filter(function(r){return (progress==null||r.progress<=progress)&&(!frequency||r.frequency===frequency)&&matches(r.name,query);});}
  function iso(value){return new Date(value).toISOString().slice(0,10);}
  function scheduleForYear(year,records){
    if(!Number.isInteger(year)||year<1900||year>2200)throw new RangeError('Invalid schedule year');
    var day=86400000,anchor=Date.UTC(2026,0,19),first=Date.UTC(year,0,1),last=Date.UTC(year+1,0,1),start=first-((new Date(first).getUTCDay()+6)%7)*day,result=[];
    var halls=['魁隗','蚩尤','烈山','四岳','共工','神农'],others=['神农','魁隗','蚩尤','烈山','四岳','共工'];
    for(var time=start;time<last;time+=7*day){if(time+2*day<first)continue;var week=Math.round((time-anchor)/(7*day)),position=((week%12)+12)%12,stamp=iso(time),record=(records||[]).find(function(r){return r.start===stamp;});
      result.push({start:stamp,end:iso(time+2*day),hall:record?record.hall:halls[position%6],other:record?record.other:position%2?others[(position-1)/2]:'',source:record?'原表记录':'推算',coordinate:record?record.source:''});}
    return result;
  }
  function nameKey(name){return String(name).replace(/[\s·•・]/g,'');}
  // Explicit ordinary -> god name aliases. Variants are not inferred by substring.
  var aliases={'白凤凰':'白凤','医仙端木蓉':'端木蓉','黑剑士胜七':'胜七','军神韩信':'韩信','含光颜路':'颜路','谋圣张良':'张良','圣王伏念':'伏念','罗网赵高':'赵高','秦二世':'胡亥','夜幕墨鸦':'墨鸦','夜幕白凤':'白凤','无极东皇':'东皇太一','太子燕丹':'燕丹','相国李斯':'李斯','东君焱妃':'焱妃','刺客荆轲':'荆轲','燕月儿':'高月','徐福':'云中君','楚王项羽':'项羽'};
  function originTargets(name,items){var key=nameKey(name),god=key.startsWith('神')?key:'神'+(aliases[key]||key);return items.filter(function(i){return nameKey(i.name)===key||nameKey(i.name)===god;}).map(function(i){return i.name;});}
  return {filterAlbums:filterAlbums,cumulativeAlbum:cumulativeAlbum,albumMaterials:albumMaterials,summarizeForge:summarizeForge,isForgeStone:isForgeStone,forgeQuality:forgeQuality,forgeEquipmentTotals:forgeEquipmentTotals,findPurpleForging:findPurpleForging,filterShop:filterShop,scheduleForYear:scheduleForYear,originTargets:originTargets};
});
