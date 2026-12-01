'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
test('reference library exposes the confirmed directory order including limited events', () => {
  const data = require('../data/other-reference-data.js');
  assert.deepEqual(data.sections.map(s => s.name), ['诸子卡','五行天枢录','橙弟子来源','灵宝','极限速度','守护神','功能开放等级','器灵','弟子相关','六堂','机师','战匣丹囊','答题','逐鹿','限时活动','战纹与翻翻乐','工具使用说明书','设置']);
  assert.equal(data.elements.length, 28);
  for (const row of data.elements) assert.equal(['金','木','水','火','土'].reduce((n,k)=>n+row[k],0),row['总计']);
  assert.equal(data.elements.filter(r=>r.kind==='气蕴').length,25);
  assert.equal(data.cardAlbum.three_cards_total['防御'],120000);
  assert.equal(data.guides.length,6);
});
test('every supplied image is preserved byte for byte and mapped to a section or explicit archive', () => {
  const data = require('../data/other-reference-data.js');
  assert.equal(data.images.length,39);
  for (const item of data.images) {
    const file=path.join(__dirname,'../assets/other-reference/sources',item.path);
    assert.equal(crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),item.sha256,item.path);
    assert.ok(data.sections.some(s=>s.sourcePaths.includes(item.path))||item.path.includes('误传原图留档'),item.path);
  }
  assert.ok(data.sections.find(s=>s.id==='levels').sourcePaths.every(p=>!p.includes('误传')));
});
test('every transcribed row retains columns and reachable sources; filtering never mutates data', () => {
  const root={OTHER_REFERENCE_DATA:require('../data/other-reference-data.js'),OTHER_REFERENCE_TABLES_A:require('../data/other-reference-tables-a.js'),OTHER_REFERENCE_TABLES_B:require('../data/other-reference-tables-b.js'),OTHER_REFERENCE_TABLES_C:require('../data/other-reference-tables-c.js')};
  const ui=require('../js/other-reference-ui.js'),tables=ui.tablesFor(root),ids=new Set();
  for(const table of tables){
    assert.ok(!ids.has(table.id),table.id);ids.add(table.id);
    assert.ok(root.OTHER_REFERENCE_DATA.sections.some(s=>s.id===table.section));
    assert.ok(table.sourcePaths.length);
    for(const source of table.sourcePaths)assert.ok(root.OTHER_REFERENCE_DATA.images.some(i=>i.path===source),source);
    for(const row of table.rows)assert.equal(row.length,table.columns.length,table.id+': '+row[0]);
  }
  const table=tables.find(t=>t.id==='elements-cost'),before=JSON.stringify(table);
  assert.deepEqual(ui.filterRows(table,'无双鬼','蓝').map(r=>r[0]),['无双鬼气蕴']);
  assert.equal(ui.filterRows(table,'无双鬼','紫').length,0);
  assert.equal(ui.filterRows(table,'<script>','').length,0);
  assert.equal(JSON.stringify(table),before);
});
test('both speed rankings use the user-confirmed disciple names',()=>{
  const tables=require('../data/other-reference-tables-c.js').tables;
  const names={'10102':'神贯侯钟离昧','10066':'神蚩魔卫庄','10096':'神鲨齿卫庄','10085':'神赤霄刘季'};
  for(const id of ['speed-paid-ranking','speed-free-ranking']){
    const table=tables.find(t=>t.id===id);
    assert.equal(table.rows.length,47);
    for(const [number,name] of Object.entries(names))assert.equal(table.rows.find(row=>row[1]===number)[2],name);
  }
});

test('speed tables retain one source image per version and no stale partial status',()=>{
  const tables=require('../data/other-reference-tables-c.js').tables;
  for(const version of ['paid','free']){
    const source='01_原始资料_17张/'+(version==='paid'?'12.png':'13.png');
    for(const kind of ['ranking','components']){
      const table=tables.find(t=>t.id==='speed-'+version+'-'+kind);
      assert.deepEqual(table.sourcePaths,[source]);
      assert.equal(table.verification,'visually-transcribed');
      assert.ok(table.rows.every(row=>row.every(value=>!String(value).includes('待核对'))));
    }
  }
});

test('guardian materials distinguish activation, label stages and omit redundant subtotals',()=>{
  const tables=require('../data/other-reference-tables-c.js').tables;
  for(const [color,activation,maxStage,total] of [['orange','25',10,['295','2200','1650']],['red','35',15,['705','7850','7850']]]){
    const table=tables.find(t=>t.id==='guardians-'+color+'-materials');
    assert.deepEqual(table.columns,['当前阶数','碎片','锦书残卷','淬火印记']);
    assert.deepEqual(table.rows[0],['0阶激活',activation,'—','—']);
    assert.equal(table.rows.length,maxStage+2);
    for(let stage=1;stage<=maxStage;stage++)assert.equal(table.rows[stage][0],stage+'阶');
    assert.deepEqual(table.rows.at(-1),['合计',...total]);
    assert.ok(!table.rows.some(row=>/原图|小表/.test(row[0])));
  }
});

test('guardian names and both formerly uncertain effects use user-confirmed text',()=>{
  const tables=require('../data/other-reference-tables-c.js').tables.filter(t=>t.section==='guardians');
  const skills=tables.find(t=>t.id==='guardians-aid-skills');
  const special=tables.find(t=>t.id==='guardians-aid-special');
  assert.equal(skills.rows.find(row=>row[0]==='10028')[2],'噤若寒蝉');
  for(const table of [skills,special])assert.equal(table.rows.find(row=>row[0]==='10045')[1],'神诺敏');
  assert.equal(skills.verification,'visually-transcribed');
  assert.equal(special.verification,'visually-transcribed');
  assert.ok(special.rows.find(row=>row[0]==='10037')[2].includes('残废1回合'));
  assert.ok(special.rows.find(row=>row[0]==='10050')[2].includes('侠义誓约：永久提升5%攻和防'));
  const pending=tables.flatMap(table=>table.rows.filter(row=>row.some(value=>String(value).includes('待核对'))).map(row=>row[0]));
  assert.deepEqual(pending,[]);
  for(const table of tables){
    assert.equal(table.sourcePaths.length,1);
    assert.ok(table.columns.every(column=>!column.includes('原图')));
  }
});

test('guardian aid search includes the two workbook disciples in both skill and special views',()=>{
  const ui=require('../js/other-reference-ui.js');
  const tables=require('../data/other-reference-tables-c.js').tables;
  const skills=tables.find(table=>table.id==='guardians-aid-skills');
  const special=tables.find(table=>table.id==='guardians-aid-special');
  assert.equal(skills.rows.length,36);
  assert.equal(special.rows.length,36);
  for(const [name,skillRow,specialRow] of [
    ['神张良',['10052','神张良','决胜千里','含光无形：虚无光华对血量较高的两个目标额外造成30%伤害且必然暴击。'],['10052','神张良','守护神援助技能不触发反击、反伤和奇袭技能。开场提升前排弟子攻击值20%的防御和内力。']],
    ['神伏念',['10053','神伏念','王道之威','使用此技能时附加目标总血量10%的额外伤害，对攻击低于自己的目标造成伤害无视内力。'],['10053','神伏念','守护神援助技能不触发反击、反伤和奇袭技能,对护盾值未消耗完的目标提升30%技能伤害。']]
  ]){
    assert.deepEqual(ui.filterRows(skills,name,''),[skillRow]);
    assert.deepEqual(ui.filterRows(special,name,''),[specialRow]);
  }
  const flame=ui.filterRows(skills,'神焰灵姬','')[0];
  assert.match(flame[3],/目标爆燃（受到的伤害提升10%，且行动前时损失总血量25%的生命）1回合/);
  assert.doesNotMatch(flame[3],/燃烧/);
});

test('level bands include overlapping league ranges and spirit names use confirmed text',()=>{
  const ui=require('../js/other-reference-ui.js');
  assert.equal(ui.matchesLevelBand('70–100级','80'),true);
  assert.equal(ui.matchesLevelBand('70–100级','100'),true);
  assert.equal(ui.matchesLevelBand('60–69级','80'),false);
  assert.equal(ui.matchesLevelBand('38级','30'),true);
  assert.equal(ui.matchesLevelBand('合计','30'),false);
  const spirits=require('../data/other-reference-tables-a.js').tables.find(t=>t.id==='spirits-elements');
  assert.equal(spirits.rows.find(r=>r[0]==='金'&&r[1]==='紫')[2],'紫煞蟠龙');
});

test('training reference queries distinguish guardian strengthening, disciple breakthrough and red evolution stones',()=>{
  const ui=require('../js/other-reference-ui.js');
  const tables=require('../data/other-reference-tables-a.js').tables;
  const guardian=tables.find(t=>t.id==='guardians-strengthening-100');
  assert.deepEqual(ui.filterRows(guardian,'','红色'),[['红色','100级','126亿','30000','5049']]);
  assert.deepEqual(ui.filterRows(guardian,'','橙色'),[['橙色','100级','94亿','24000','1027']]);
  const breakthrough=tables.find(t=>t.id==='disciples-breakthrough-1-10');
  assert.equal(breakthrough.title,'突破1-10阶');
  assert.deepEqual(breakthrough.columns,['突破阶段','橙弟子魂魄','累计橙弟子魂魄','神弟子魂魄','累计神弟子魂魄']);
  assert.deepEqual(breakthrough.rows[0],['0→1阶','35','35','40','40']);
  assert.deepEqual(ui.filterRows(breakthrough,'9→10阶',''),[['9→10阶','180','890','210','1100']]);
  assert.equal(tables.find(t=>t.id==='disciples-soul-fruit').title,'突破11-25阶');
  const highBreakthrough=tables.find(t=>t.id==='disciples-soul-fruit');
  assert.deepEqual(highBreakthrough.rows[0],['10阶','11阶','5','10']);
  assert.ok(highBreakthrough.rows.slice(0,-1).every(row=>/^\d+阶$/.test(row[0])&&/^\d+阶$/.test(row[1])));
  assert.deepEqual(highBreakthrough.rows.at(-1),['合计','—','120','240']);
  assert.ok(tables.indexOf(breakthrough)<tables.findIndex(t=>t.id==='disciples-soul-fruit'));
  const evolution=tables.find(t=>t.id==='disciples-evolution-10');
  assert.deepEqual(evolution.columns,['进化阶段','红将进化石','累计红将进化石']);
  assert.deepEqual(evolution.rows.at(-1),['＋9→＋10','1800','10000']);
  assert.deepEqual(evolution.rows.map(r=>Number(r[1])),[400,500,600,700,800,1000,1200,1400,1600,1800]);
});

test('war pattern and flip references retain star limits, costs and the orange reset rule',()=>{
  const ui=require('../js/other-reference-ui.js');
  const tables=require('../data/other-reference-tables-a.js').tables;
  const pattern=tables.find(t=>t.id==='war-patterns-strengthening');
  assert.equal(pattern.columns[0],'强化等级');
  assert.deepEqual(pattern.rows[0],['0→1级','100','100','100']);
  assert.deepEqual(ui.filterRows(pattern,'14→15级',''),[['14→15级','7100','37550','37550']]);
  assert.deepEqual(ui.filterRows(pattern,'17→18级',''),[['17→18级','10900','—','66200']]);
  assert.deepEqual(pattern.rows.at(-1),['合计','—','37550','66200']);
  const flip=tables.find(t=>t.id==='war-patterns-flip');
  assert.deepEqual(ui.filterRows(flip,'全翻',''),[['直接全翻','800','800']]);
  assert.deepEqual(ui.filterRows(flip,'单点',''),[['单点，翻出橙色后重置','25、50、75、100、125、150、175、200','900']]);
  assert.equal(pattern.section,'war-patterns');
  assert.equal(flip.section,'war-patterns');
  assert.equal(pattern.sourcePaths[0],flip.sourcePaths[0]);
  const sections=ui.directorySections({OTHER_REFERENCE_DATA:require('../data/other-reference-data.js'),REFERENCE_EXPANSION_DATA:require('../data/reference-expansion.js')});
  assert.deepEqual(sections.slice(-3).map(section=>section.id),['war-patterns','tool-manual','settings']);
});
