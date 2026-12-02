const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Rules = require('./inscription-rules.js');
const Terms = require('./inscription-terms.js');
function model() {
  assert.ok(fs.existsSync(__dirname+'/inscription-recommendations.js'), 'recommendation model must exist');
  return require('./inscription-recommendations.js');
}
test('source recommendations expand into exact highest legal orange-two terms, not count-only text', () => {
  const M=model(), row=M.rows.find(r=>r.id===10059);
  assert.equal(row.name,'神荆轲');
  const result=M.schemes(row,'天机');
  assert.equal(result.length,1);
  assert.deepEqual(result[0].attrs.slice().sort(),['血','血','暴击伤害'].sort());
  assert.deepEqual(Terms.sortTerms(result[0].terms,'o2').map(t=>Terms.plain(t,'o2')),['12%血（高档）','10%血（中档）','5%暴击伤害（中档）']);
});
test('countless pair expands both count distributions using the actual legal tiers',()=>{
  const M=model(), row=M.rows.find(r=>r.id===10103), cloud=M.schemes(row,'天机');
  assert.equal(cloud.length,2);
  assert.deepEqual(cloud.map(s=>s.attrs.filter(a=>a==='护盾').length).sort(),[1,2]);
  assert.ok(cloud.some(s=>Terms.sortTerms(s.terms,'o2').map(t=>Terms.plain(t,'o2')).join(' ＋ ')==='12%护盾（高档） ＋ 10%护盾（中档） ＋ 6%技免（高档）'));
  assert.deepEqual(M.parse('技伤减免2、P免伤').variants,[['技免','技免','PVP免伤']]);
  assert.equal(M.schemes({id:0,name:'test',slots:[{prefix:'天机',dun:'神遁',raw:'三P速'}]},'天机').length,0,'a non-extreme attribute cannot invent a third tier');
});
test('parentheses and slash alternatives expand as independent goals, including mixed component alternatives',()=>{
  const M=model();
  assert.deepEqual(M.parse('血、P速2（三P速）').variants,[['血','PVP速','PVP速'],['PVP速','PVP速','PVP速']]);
  assert.deepEqual(M.parse('攻/内力、P速2').variants,[['攻','PVP速','PVP速'],['内力','PVP速','PVP速']]);
  assert.deepEqual(M.parse('三血/三抗暴').variants,[['血','血','血'],['抗暴击','抗暴击','抗暴击']]);
  assert.deepEqual(M.parse('血、技伤减免2/三P速').variants,[['血','技免','技免'],['PVP速','PVP速','PVP速']]);
  assert.equal(M.parse('血/暴击、P速（三P速）').variants.length,5);
});
test('missing, unrestricted and incomplete recommendations never become guessed three-term goals',()=>{
  const M=model();
  assert.equal(M.parse('').status,'empty');
  assert.equal(M.parse('随便').status,'unrestricted');
  assert.equal(M.parse('P速').status,'pending');
  assert.equal(M.parse('未知属性').status,'invalid');
  const confirmed=M.schemes(M.rows.find(r=>r.id===10068),'天梁');
  assert.equal(confirmed.length,1);
  assert.deepEqual(confirmed[0].attrs,['PVP速','PVP速','PVP伤害']);
  const xiaoli=M.schemes(M.rows.find(r=>r.id===10065),'天相');
  assert.deepEqual(xiaoli.map(s=>s.attrs),[['PVP速','PVP速','PVP伤害'],['PVP伤害','PVP伤害','PVP伤害']]);
});
test('all image cells preserve their raw content and legal outputs satisfy unchanged inscription rules',()=>{
  const M=model();
  assert.deepEqual(M.rows.map(r=>r.id),Array.from({length:47},(_,i)=>10059+i));
  let cells=0;
  for(const row of M.rows) for(const cell of row.slots){
    if(!cell.raw)continue;
    cells++;
    assert.notEqual(M.parse(cell.raw).status,'invalid',`${row.id}/${cell.prefix}: ${cell.raw}`);
    for(const scheme of M.schemes(row,cell.prefix)){
      assert.equal(scheme.quality,'o2');
      assert.equal(scheme.attrs.length,3);
      assert.ok(['crafted','wash'].some(origin=>Rules.validate({prefix:scheme.prefix,dun:scheme.dun,quality:'o2',origin,terms:scheme.terms}).valid));
    }
  }
  assert.ok(cells>150);
});
test('catalog supplement adds confirmed missing positions but never overwrites conflicting saved game bindings',()=>{
  const M=model(), context={window:{}};
  for(const file of ['../data/inscription.js','../data/2026-10-inscription-update.js'])vm.runInNewContext(fs.readFileSync(__dirname+'/'+file,'utf8'),context);
  const data=context.window.INSCRIPTION_DATA, before=JSON.parse(JSON.stringify(data));
  M.completeCatalog(data);
  const zhong=data.items.find(r=>r.name==='神贯侯钟离昧');
  assert.ok(zhong.slots.some(s=>s.tian==='天机'&&Rules.normalizeDun(s.shield)==='风遁'));
  assert.ok(data.items.some(r=>r.name==='神隐虎季布'&&r.slots.length===5));
  const leibao=data.items.find(r=>r.name==='神雷豹英布');
  assert.ok(leibao,'known Lei Bao positions must be available in disciple queries');
  assert.deepEqual(JSON.parse(JSON.stringify(leibao.slots)),[
    {tian:'天相',shield:'地遁'},{tian:'天同',shield:'云遁'},{tian:'天梁',shield:'虎遁'},{tian:'天府',shield:'人遁'}
  ],'known positions are imported even if all recommendation cells are blank');
  assert.equal(data.items.some(r=>r.name==='瑶瑶'),false,'all-empty slots must not become invented positions');
  for(const old of before.items) for(const slot of old.slots){
    const actual=data.items.find(r=>r.name===old.name&&r.quality===old.quality).slots.find(s=>s.tian===slot.tian);
    assert.equal(actual.shield,slot.shield);
  }
  const conflicting={items:[{name:'神荆轲',quality:'红色神将',slots:[{tian:'天机',shield:'云遁'}]}]};
  M.completeCatalog(conflicting);
  assert.equal(conflicting.items[0].slots.find(s=>s.tian==='天机').shield,'云遁');
  assert.equal(M.canApply(M.schemes(M.rows[0],'天机')[0],conflicting.items[0]),false);
  const first=JSON.stringify(data); M.completeCatalog(data); assert.equal(JSON.stringify(data),first);
});
test('reference search matches literal IDs, disciple names, abbreviated attributes and slot filters',()=>{
  const M=model();
  assert.ok(M.search({keyword:'10103'}).every(r=>r.row.name==='神隐虎季布'));
  assert.equal(M.search({keyword:'不存在的弟子'}).length,0);
  const entries=M.search({keyword:'P速',prefix:'天相',dun:'神遁'});
  assert.ok(entries.length>0);
  assert.ok(entries.every(e=>e.cell.prefix==='天相'&&e.cell.dun==='神遁'));
});
