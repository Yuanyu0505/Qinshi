'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const tables=require('../data/other-reference-tables-c.js').tables;
const ui=require('../js/other-reference-ui.js');

test('神将编号保持完整标识符，普通数量仍按四位分隔',()=>{
  assert.equal(ui.formatReferenceValue('神将编号','10070'),'10070');
  assert.equal(ui.formatReferenceValue('神将编号','1,0070'),'10070');
  assert.equal(ui.formatReferenceValue('神将编号','0010070'),'0010070');
  assert.equal(ui.formatReferenceValue('数量','10070'),'1,0070');
});

test('氪佬版47名逐弟子速度均使用满称号5速度及5PVP，非重复增加PVP',()=>{
  const table=tables.find(t=>t.id==='speed-paid-ranking');
  assert.equal(table.rows.length,47);
  // Fixed panel subtotal: evolution20+elixir160+book151+beast35+spirit10+
  // guild10+10+12+treasure5+6+wardrobe3+fishing4+cards124.74+title5 = 555.74.
  for(const row of table.rows){
    const expectedPanel=Math.round((Number(row[3])+Number(row[4])+Number(row[5])+Number(row[6])+Number(row[7])+555.74)*100);
    const expectedPvp=expectedPanel+100*(Number(row[9])+Number(row[10])+Number(row[11])+40+60+10+5);
    assert.equal(Math.round(Number(row[8])*100),expectedPanel,row[2]+'面板');
    assert.equal(Math.round(Number(row[12])*100),expectedPvp,row[2]+'PVP');
  }
  assert.deepEqual(table.rows.find(r=>r[1]==='10070').slice(8),['1198.74','24','7','7','1351.74']);
  assert.deepEqual(table.rows.find(r=>r[1]==='10104').slice(8),['1183.74','0','0','7','1305.74']);
  assert.deepEqual(tables.find(t=>t.id==='speed-paid-components').rows.find(r=>r[0]==='满称号'),['满称号','速度+5 PVP速度+5']);
});

test('平民版47名均不计称号，面板和PVP保持原方案',()=>{
  const table=tables.find(t=>t.id==='speed-free-ranking');
  assert.equal(table.rows.length,47);
  for(const row of table.rows){
    const panel=Math.round((Number(row[3])+Number(row[4])+Number(row[5])+Number(row[6])+Number(row[7])+Number(row[8])+410)*100);
    const pvp=panel+100*(Number(row[10])+Number(row[11])+Number(row[12])+Number(row[13])+Number(row[14]));
    assert.equal(Math.round(Number(row[9])*100),panel,row[2]+'面板');
    assert.equal(Math.round(Number(row[15])*100),pvp,row[2]+'PVP');
  }
  assert.equal(table.rows.find(r=>r[1]==='10070')[9],'1159.74');
  assert.equal(table.rows.find(r=>r[1]==='10070')[15],'1297.74');
  assert.ok(!tables.find(t=>t.id==='speed-free-components').rows.some(r=>/称号/.test(r[0])));
});
