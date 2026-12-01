'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const core=()=>require('../js/tool-manual.js');
const fixture={
  sections:[{id:'atlas',name:'图鉴',destination:{partition:'atlas'}},{id:'sage',name:'小圣贤庄',destination:{partition:'other-reference',section:'sage'}}],
  types:[{id:'howto',name:'操作步骤'},{id:'safety',name:'保存与注意'}],
  articles:[
    {id:'a',section:'atlas',type:'howto',title:'升级材料',summary:'设置目标',steps:['查看当前到目标所需装备'],notes:['库存不会自动扣除'],keywords:['成长']},
    {id:'b',section:'sage',type:'howto',title:'兑换需求',summary:'圣贤令方案',steps:['按体力、活跃、周元宝安排经验'],notes:['累计消费解锁下一层'],keywords:['商城']},
    {id:'c',section:'atlas',type:'safety',title:'个人库存',summary:'保存',steps:[],notes:['先确认当前账号'],keywords:['备份']}
  ]
};
test('全文检索覆盖正文和别名，并与分区、说明类型取交集',()=>{
  assert.deepEqual(core().filterArticles(fixture,{query:'不会自动扣除'}).map(a=>a.id),['a']);
  assert.deepEqual(core().filterArticles(fixture,{query:'成长'}).map(a=>a.id),['a']);
  assert.deepEqual(core().filterArticles(fixture,{section:'atlas',type:'safety',query:'账号'}).map(a=>a.id),['c']);
  assert.deepEqual(core().filterArticles(fixture,{section:'atlas',query:'圣贤令'}),[]);
});
test('空输入保留顺序，多关键词不区分空白并可跨步骤匹配',()=>{
  assert.deepEqual(core().filterArticles(fixture,{query:'  '}).map(a=>a.id),['a','b','c']);
  assert.deepEqual(core().filterArticles(fixture,{query:'体力  解锁'}).map(a=>a.id),['b']);
  assert.deepEqual(core().filterArticles(fixture,{query:'[x] <img>'}),[]);
  assert.deepEqual(core().filterArticles(fixture,{section:'missing'}),[]);
  assert.equal(fixture.articles[0].steps[0],'查看当前到目标所需装备');
});
test('跳转只解析静态说明条目的目标，不接受任意路由或共享可变对象',()=>{
  assert.deepEqual(core().getDestination(fixture,'b'),{partition:'other-reference',section:'sage'});
  assert.equal(core().getDestination(fixture,'https://example.com'),null);
  const dest=core().getDestination(fixture,'a');dest.partition='settings';
  assert.equal(core().getDestination(fixture,'a').partition,'atlas');
});
test('说明书包含每个现有主分区及其他资料子区的可读说明与有效目标',()=>{
  const data=require('../data/tool-manual.js');
  const reference=require('../data/other-reference-data.js').sections.concat(require('../data/reference-expansion.js').sections);
  const expected=['atlas','forging','drops','equipment','forbidden','secret-realm','inscription','machine-beasts','tactics','wooden-man-alley','loulan','formations','other-reference'].concat(reference.filter(s=>s.id!=='tool-manual').map(s=>s.id));
  for(const id of expected){
    const section=data.sections.find(s=>s.id===id);assert.ok(section,'Missing '+id);
    const rows=core().filterArticles(data,{section:id});assert.ok(rows.length>=2,id+' needs usable steps and context');
    assert.ok(rows.some(a=>a.steps.length>0),id+' needs steps');
    for(const row of rows)assert.ok(core().getDestination(data,row.id),row.id+' invalid route');
  }
  assert.equal(new Set(data.articles.map(a=>a.id)).size,data.articles.length);
});
