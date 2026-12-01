const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const corePath = './workbook-reference.js';
const core = fs.existsSync(require('node:path').join(__dirname, corePath)) ? require(corePath) : {};

test('卡册按等级累计属性，比例保留原值，搜索卡片和属性', () => {
  assert.equal(typeof core.cumulativeAlbum, 'function');
  const a = {name:'基础合集1',type:'基础',cards:[{name:'操练'}],tiers:[{level:1,attribute:'攻',value:4500,ratio:3},{level:10,attribute:'护盾',value:36000,ratio:24},{level:30,attribute:'血',value:72000,ratio:48}]};
  assert.deepEqual(core.cumulativeAlbum(a,10), {攻:4500,护盾:36000});
  assert.deepEqual(core.cumulativeAlbum(a,0), {});
  assert.equal(core.filterAlbums([a],'基础','操练').length,1);
  assert.equal(core.filterAlbums([a],'高级','攻').length,0);
  assert.equal(core.filterAlbums([{...a,cards:[{name:'操练',source:'卡册!C3'}]}],'','source').length,0);
  assert.equal(a.tiers[1].ratio,24);
});
test('紫装汇总合并材料且未知阶段不视为零，不修改输入', () => {
  assert.equal(typeof core.summarizeForge, 'function');
  const item={stages:[{known:true,materials:[{name:'蓝石',count:10},{name:'木剑',count:1}]},{known:true,materials:[{name:'蓝石',count:5}]},{known:false,materials:[]}]};
  const before=JSON.stringify(item);
  assert.deepEqual(core.summarizeForge(item,0,2),{materials:[{name:'蓝石',count:15},{name:'木剑',count:1}],complete:true,missing:[]});
  assert.equal(core.summarizeForge(item,0,3).complete,false);
  assert.equal(JSON.stringify(item),before);
});
test('六堂周一至周三，6周本堂和12周联合循环，跨年与基准前正确', () => {
  assert.equal(typeof core.scheduleForYear, 'function');
  const rows=core.scheduleForYear(2026,[]);
  assert.equal(rows.find(r=>r.start==='2026-01-19').hall,'魁隗');
  assert.equal(rows.find(r=>r.start==='2026-01-26').other,'神农');
  assert.equal(rows.find(r=>r.start==='2026-04-13').hall,'魁隗');
  assert.equal(rows.find(r=>r.start==='2026-01-05').hall,'共工');
  assert.equal(core.scheduleForYear(2027,[]).find(r=>r.start==='2027-01-04').hall,'烈山');
  assert.equal(rows[0].source,'推算');
});
test('图鉴只返回精确弟子及显式对应神将，不匹配相似变体', () => {
  assert.equal(typeof core.originTargets, 'function');
  const items=['白凤凰','神·白凤','神·渊虹盖聂','盖聂','神·盖聂','相似盖聂'].map(name=>({name}));
  assert.deepEqual(core.originTargets('白凤凰',items),['白凤凰','神·白凤']);
  assert.deepEqual(core.originTargets('盖聂',items),['盖聂','神·盖聂']);
  assert.deepEqual(core.originTargets('不存在',items),[]);
  const aliases=['刺客荆轲','神·荆轲','燕月儿','神·高月','神·千泷高月','徐福','神·云中君','楚王项羽','神·项羽','神·王道少羽'].map(name=>({name}));
  assert.deepEqual(core.originTargets('刺客荆轲',aliases),['刺客荆轲','神·荆轲']);
  assert.deepEqual(core.originTargets('燕月儿',aliases),['燕月儿','神·高月']);
  assert.deepEqual(core.originTargets('徐福',aliases),['徐福','神·云中君']);
  assert.deepEqual(core.originTargets('楚王项羽',aliases),['楚王项羽','神·项羽']);
});
test('商城进度只筛选已解锁商品，频率和搜索共同生效', () => {
  assert.equal(typeof core.filterShop,'function');
  const rows=[{progress:0,name:'强化石',frequency:'固定'},{progress:70,name:'金树银铃',frequency:'固定'},{progress:1200,name:'紫书2',frequency:'随机'}];
  assert.deepEqual(core.filterShop(rows,70,'固定',''),rows.slice(0,2));
  assert.deepEqual(core.filterShop(rows,null,'随机','紫书'),rows.slice(2));
});

test('实际18册、44种紫装、57名奇遇与41名突破完整且未混入排期发行时间', () => {
  const d=require('../data/workbook-completion.js');
  assert.equal(d.albums.length,18);
  assert.equal(d.purpleForging.items.length,44);
  assert.equal(d.encounters.length,57);
  assert.equal(new Set(d.encounters.map(e=>e.name)).size,57);
  assert.equal(d.breakthroughAudit.length,41);
  assert.ok(d.breakthroughAudit.every(e=>e.missing.length===0));
  assert.deepEqual(d.breakthroughAudit.filter(e=>e.differences.length).map(e=>e.name),['神虞姬','神东皇太一','神诺敏','神巨阙陈胜']);
  assert.ok(d.albums.every(a=>a.cards.length===(a.type==='进阶'?4:3)&&a.tiers.length===4&&!('releaseDate' in a)));
  const materials=core.albumMaterials(d.albums);
  assert.equal(materials.reduce((s,c)=>s+c.count,0),57);
  for(const row of d.albumConsumption)assert.equal(materials.find(c=>c.name===row.name).count,row.count,row.name);
  assert.deepEqual(d.albums.filter(a=>a.type==='进阶').map(a=>a.cards[3].name),['神游','夜游','捣药']);
  const allGains={};
  for(const a of d.albums)for(const [key,value]of Object.entries(core.cumulativeAlbum(a,Math.max(...a.tiers.map(t=>t.level)))))allGains[key]=(allGains[key]||0)+value;
  assert.deepEqual(allGains,{攻:207000,护盾:1548000,内力:193500,血:1548000});
  for(const row of d.albumGains)assert.equal(allGains[row.attribute],row.value,row.attribute);
  assert.equal(d.albumConsumption.reduce((s,c)=>s+c.count,0),57);
  assert.deepEqual(core.cumulativeAlbum(d.albums[0],30),{攻:4500,护盾:36000,内力:4500,血:72000});
  assert.deepEqual(d.purchases.map(p=>p.total),[50,100,150,200,300,400,500,600,800,1000]);
});
test('原表明确日期逐条吻合周期；每个推算年跨年范围完整', () => {
  const d=require('../data/workbook-completion.js');
  assert.equal(d.scheduleRecords.length,51);
  for(const record of d.scheduleRecords){
    const row=core.scheduleForYear(Number(record.start.slice(0,4)),[]).find(r=>r.start===record.start);
    assert.deepEqual([row.hall,row.other],[record.hall,record.other],record.start);
  }
  for(const year of [1900,2024,2025,2026,2027,2032,2100,2200]){
    const rows=core.scheduleForYear(year,d.scheduleRecords);
    assert.ok(rows.length>=52&&rows.length<=53);
    assert.ok(rows.every(r=>new Date(r.start+'T00:00:00Z').getUTCDay()===1));
    assert.equal(new Set(rows.map(r=>r.start)).size,rows.length);
  }
});
test('紫装后5段确实缺失，前12段含明确材料；两表补齐缺字而不继承橙装', () => {
  const d=require('../data/workbook-completion.js');
  const item=d.purpleForging.items.find(i=>i.name==='木剑');
  assert.ok(item.stages.slice(12).every(s=>!s.known&&s.materials.length===0));
  assert.deepEqual(core.summarizeForge(item,0,1).materials,[{name:'麒麟刺',count:1},{name:'刈鹿刃',count:1},{name:'蓝石',count:10},{name:'紫石',count:1}]);
  assert.equal(core.summarizeForge(item,0,12).complete,true);
  const book=d.purpleForging.items.find(i=>i.name==='孙子兵法');
  const stone=book.stages[11].materials.find(m=>m.name==='橙石');
  assert.equal(stone.count,2);
  assert.ok(stone.source.some(s=>s.startsWith('紫装锻造!')));
  assert.ok(d.purpleForging.items.every(i=>i.stages.slice(12).every(s=>!s.known)));
});

test('紫装查询反查使用材料命中，隐藏无资料阶段且仅统计可见阶段', () => {
  const d=require('../data/workbook-completion.js');
  const before=JSON.stringify(d.purpleForging);
  const found=core.findPurpleForging(d.purpleForging.items,'  木剑  ','material','');
  assert.ok(found.length>1);
  for(const entry of found){
    assert.equal(entry.stages.length,12);
    assert.ok(entry.hits.length>0);
    assert.ok(entry.hits.every(h=>entry.stages[h.stageIdx].materials[h.tokenIdx].name==='木剑'));
    assert.equal(entry.stages[11].label,'橙色5锻→橙金');
    assert.ok(entry.stages.every(s=>!/^橙色(?:6|7|8|9|10)/.test(s.label)));
    assert.equal(entry.summary.complete,true);
  }
  const main=core.findPurpleForging(d.purpleForging.items,'木剑','main','武器');
  assert.deepEqual(main.map(e=>e.item.name),['木剑']);
  assert.deepEqual(core.findPurpleForging(d.purpleForging.items,'木剑','main','盔甲'),[]);
  assert.ok(core.findPurpleForging(d.purpleForging.items,'嗜血双刃','material','武器').length>0);
  assert.deepEqual(core.findPurpleForging(d.purpleForging.items,'不存在','material',''),[]);
  assert.deepEqual(core.findPurpleForging(d.purpleForging.items,'   ','material',''),[]);
  assert.equal(JSON.stringify(d.purpleForging),before);
});

test('紫装品质取自原表逐格及富文本颜色，不按同名装备推断', () => {
  const {purpleForging:d}=require('../data/workbook-completion.js');
  const wood=d.items.find(i=>i.name==='木剑');
  assert.equal(wood.color,'#9e5ece');
  assert.equal(wood.stages[0].materials.find(m=>m.name==='麒麟刺').color,'#0070c0');
  assert.equal(wood.stages[3].materials.find(m=>m.name==='商君匕').color,'#0070c0');
  assert.equal(wood.stages[3].materials.find(m=>m.name==='凌虚').color,'#9e5ece');
  assert.equal(wood.stages[9].materials.find(m=>m.name==='木剑').color,'#9e5ece');
  assert.notEqual(wood.stages[6].equipmentColor,wood.color);
  for(const item of d.items)for(const stage of item.stages.slice(0,12))for(const m of stage.materials){
    if(!core.isForgeStone(m)){
      assert.match(m.color,/^#[0-9a-f]{6}$/i,item.name+' '+stage.label+' '+m.name);
      assert.match(m.colorSource,/^紫装锻造!/);
    }
  }
});

test('紫装石头按分类阶段统一展示，装备汇总保留同名不同品质且输入不变', () => {
  const {purpleForging:d}=require('../data/workbook-completion.js');
  assert.deepEqual(d.stoneCosts.map(g=>g.category),['武器','盔甲','首饰','典籍']);
  for(const group of d.stoneCosts){
    assert.equal(group.stages.length,12);
    for(const item of d.items.filter(i=>i.category===group.category))for(let i=0;i<12;i++){
      const values=materials=>Object.fromEntries(materials.filter(core.isForgeStone).map(m=>[m.name,m.count]));
      assert.deepEqual(values(item.stages[i].materials),values(group.stages[i].materials),item.name+' '+i);
    }
  }
  const stages=[{materials:[{name:'木剑',color:'#9e5ece',count:1},{name:'木剑',color:'#0070c0',count:2},{name:'蓝石',count:10}]},{materials:[{name:'木剑',color:'#9e5ece',count:3}]}];
  const before=JSON.stringify(stages);
  assert.deepEqual(core.forgeEquipmentTotals(stages),[{name:'木剑',color:'#0070c0',count:2},{name:'木剑',color:'#9e5ece',count:4}]);
  assert.equal(JSON.stringify(stages),before);
  for(const entry of core.findPurpleForging(d.items,'木剑','material',''))assert.ok(entry.equipmentTotals.every(m=>!core.isForgeStone(m)));
});

test('装备合计按蓝紫橙品质及首次锻造阶段排序，不按名称或累计数量排序', () => {
  const stages=[
    {materials:[{name:'橙材甲',color:'#e46c0a',count:1},{name:'紫材乙',color:'#9e5ece',count:1},{name:'紫材甲',color:'#9e5ece',count:1}]},
    {materials:[{name:'蓝材',color:'#0070c0',count:1},{name:'紫材丙',color:'#9e5ece',count:9},{name:'橙材乙',color:'#e46c0a',count:2}]},
    {materials:[{name:'紫材乙',color:'#9e5ece',count:3}]}
  ];
  const before=JSON.stringify(stages);
  assert.deepEqual(core.forgeEquipmentTotals(stages).map(m=>[m.name,m.count]),[['蓝材',1],['紫材乙',4],['紫材甲',1],['紫材丙',9],['橙材甲',1],['橙材乙',2]]);
  assert.equal(JSON.stringify(stages),before);
  assert.equal(core.forgeQuality({name:'同名',color:'#e46c0a'}),'orange');
  assert.equal(core.forgeQuality({name:'同名',color:'#9e5ece'}),'purple');
});
