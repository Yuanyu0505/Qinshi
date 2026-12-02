(function(root,factory){
  'use strict';var common=typeof module==='object'&&module.exports;
  var api=factory(common?require('./inscription-rules.js'):root.InscriptionRules,common?require('./inscription-terms.js'):root.InscriptionTerms,common?require('../data/inscription-recommendations.js'):root.INSCRIPTION_RECOMMENDATIONS);
  if(common)module.exports=api;
  if(root){root.InscriptionRecommendations=api;api.completeCatalog(root.INSCRIPTION_DATA);}
})(typeof window!=='undefined'?window:null,function(R,T,rows){
  'use strict';
  var aliases={'P速':'PVP速','P伤':'PVP伤害','p伤':'PVP伤害','P伤害':'PVP伤害','P免伤':'PVP免伤','抗暴':'抗暴击','治疗':'治疗效果','暴伤':'暴击伤害'};
  function attr(text){return R.normalizeAttr(aliases[text]||text);}
  function parse(raw){
    var text=String(raw||'').replace(/\s/g,''),variants=[],invalid=false,pending=false;
    if(!text)return {status:'empty',variants:[]};
    if(text==='随便')return {status:'unrestricted',variants:[]};
    var parts=[];text=text.replace(/[（(]([^）)]+)[）)]/g,function(_,alternative){parts.push(alternative);return '';});parts.unshift(text);
    parts.forEach(function(part){
      // A slash before 三 starts another complete goal; other slashes select
      // alternatives inside one attribute position, not concatenated goals.
      part.split(/\/(?=三)/).forEach(function(branch){
        var tokens=branch.split(/[、,，]/),choices=[[]];
        tokens.forEach(function(token){
          var options=token.split('/').map(function(value){
            var match=value.match(/^(三)?(.+?)([123])?$/),name=match&&attr(match[2]);
            if(!match||!R.attributes.some(function(a){return a.id===name;})){invalid=true;return null;}
            return {attr:name,count:match[1]?3:match[3]?Number(match[3]):null};
          }).filter(Boolean);
          var next=[];choices.forEach(function(choice){options.forEach(function(option){next.push(choice.concat(option));});});choices=next;
        });
        choices.forEach(function(choice){
          var counts=choice.map(function(t){return t.count;}),total=counts.reduce(function(n,c){return n+(c||1);},0),sets=[];
          if(choice.length===2&&counts.every(function(c){return c===null;}))sets=[[1,2],[2,1]];
          else if(total===3)sets=[counts.map(function(c){return c||1;})];
          else {pending=true;return;}
          sets.forEach(function(set){variants.push(choice.reduce(function(result,t,i){return result.concat(Array(set[i]).fill(t.attr));},[]));});
        });
      });
    });
    var seen=new Set();variants=variants.filter(function(v){var key=v.slice().sort().join('|');if(seen.has(key))return false;seen.add(key);return true;});
    return {status:invalid?'invalid':pending?'pending':'ready',variants:invalid?[]:variants};
  }
  function schemes(row,prefix){
    var cell=row&&row.slots.find(function(c){return c.prefix===prefix;});if(!cell)return [];
    var parsed=parse(cell.confirmed||cell.raw),seen=new Set(),result=[];
    if(parsed.status!=='ready')return result;
    parsed.variants.forEach(function(attrs){R.bestTargets(cell.dun,'o2',attrs).targets.forEach(function(terms){
      var key=R.signature({prefix:cell.prefix,dun:cell.dun,quality:'o2',terms:terms});if(seen.has(key))return;seen.add(key);
      result.push({id:row.id,name:row.name,prefix:cell.prefix,dun:cell.dun,quality:'o2',attrs:attrs.slice(),terms:T.sortTerms(terms,'o2'),key:key});
    });});return result;
  }
  function search(filters){
    filters=filters||{};var keyword=String(filters.keyword||'').trim().toLowerCase();
    return rows.reduce(function(result,row){row.slots.forEach(function(cell){
      if(!cell.raw&&!cell.confirmed)return;
      if(filters.prefix&&cell.prefix!==filters.prefix||filters.dun&&cell.dun!==filters.dun)return;
      var parsed=parse(cell.confirmed||cell.raw),list=schemes(row,cell.prefix);
      var haystack=[row.id,row.name,cell.prefix,cell.dun,cell.raw,cell.confirmed||'',parsed.variants.flat().join('、')].join(' ').toLowerCase();
      if(keyword&&!haystack.includes(keyword))return;
      result.push({row:row,cell:cell,schemes:list,status:parsed.status});
    });return result;},[]);
  }
  function completeCatalog(data){
    if(!data||!Array.isArray(data.items))return;
    rows.filter(function(row){return row.slots.some(function(c){return c.dun;});}).forEach(function(row){
      var item=data.items.find(function(i){return i.name===row.name&&i.quality==='红色神将';});
      if(!item){item={name:row.name,quality:'红色神将',slots:[]};data.items.push(item);}
      row.slots.forEach(function(cell){if(cell.dun&&!item.slots.some(function(s){return s.tian===cell.prefix;}))item.slots.push({tian:cell.prefix,shield:cell.dun});});
    });
    if(data.meta)data.meta.total=data.items.length;
  }
  function canApply(scheme,item){return !!scheme&&!!item&&item.quality==='红色神将'&&item.name===scheme.name&&item.slots.some(function(s){return s.tian===scheme.prefix&&R.normalizeDun(s.shield)===scheme.dun;});}
  function termsHtml(scheme){return scheme.terms.map(function(term){return T.html(term,'o2');}).join(' ＋ ');}
  function notice(entry){
    if(entry.status==='unrestricted')return '不限定属性';
    if(entry.status==='pending'||entry.status==='invalid')return '推荐组合待确认：'+(entry.cell.confirmed||entry.cell.raw);
    return '此遁位无法组成原图推荐的三词条，待核实：'+entry.cell.raw;
  }
  return {rows:rows,parse:parse,schemes:schemes,search:search,completeCatalog:completeCatalog,canApply:canApply,termsHtml:termsHtml,notice:notice};
});
