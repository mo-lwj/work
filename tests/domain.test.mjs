import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, executeCommand, validateState, exportBackup, parseMoney, parseUnits, summarize, studentReport, reminders, refundQuote } from '../src/domain.mjs';
import {createFileExporter,readBlobBase64} from '../src/files.mjs';

function fixture(two = false) {
  let state = createState();
  const run = command => { state = executeCommand(state, command.type==='refund'&&!command.expectedQuoteFingerprint?{...command,expectedQuoteFingerprint:refundQuote(state,command).fingerprint}:command); return state; };
  run({type:'student.save', id:'s1', name:'小禾', phone:'13000000001'});
  if(two) run({type:'student.save', id:'s2', name:'小星', phone:'13000000002'});
  run({type:'course.save', id:'c1', name:'美术'});
  run({type:'course.save', id:'c2', name:'书法'});
  run({type:'teacher.save', id:'t1', name:'陈老师', rateCents:2000});
  run({type:'class.save', id:'cl1', name:'周末班', courseId:'c1', teacherId:'t1', studentIds:two?['s1','s2']:['s1']});
  return {run, get state(){return state;}};
}
const card = (extra={}) => ({type:'package.add',studentId:'s1',courseId:'c1',units:6,cents:10000,teacherRateCents:2000,date:'2026-11-01',expiry:'2026-12-31',...extra});
const schedule = (extra={}) => ({type:'schedule',classId:'cl1',start:'2026-11-18',end:'2026-11-18',weekdays:[3],time:'10:00',units:2,...extra});
const complete = (f,attendance={s1:'present'}) => f.run({type:'lesson.complete',lessonId:f.state.lessons.at(-1).id,attendance});

test('FIFO 批次保留收费与课酬快照，课程隔离',()=>{
 const f=fixture(); f.run(card({units:1,cents:1000,teacherRateCents:1000})); f.run(card({units:4,cents:8000,teacherRateCents:3000})); f.run(card({courseId:'c2'})); f.run(schedule()); complete(f);
 const row=f.state.ledger.find(x=>x.type==='consume'); assert.equal(row.allocations.length,2); assert.equal(row.valueCents,3000); assert.equal(row.teacherCents,2000); assert.equal(f.state.packages[2].remainingUnits,6);
 assert.throws(()=>complete(f),/完成/);
});
test('最后一位学员不足，所有状态（含 revision/audit）原样',()=>{
 const f=fixture(true); f.run(card()); f.run(schedule()); const before=JSON.stringify(f.state); assert.throws(()=>complete(f,{s1:'present',s2:'present'}),/余额/); assert.equal(JSON.stringify(f.state),before);
});
test('100 元三课时分次消课退款，分币守恒及 LIFO',()=>{
 const f=fixture(); f.run(card()); f.run(schedule()); complete(f); f.run(card({units:2,cents:2000})); f.run({type:'refund',studentId:'s1',courseId:'c1',units:2,date:'2026-11-19'}); assert.equal(f.state.ledger.at(-1).cashCents,-2000);
 for(let i=0;i<4;i++) f.run({type:'refund',studentId:'s1',courseId:'c1',units:1,date:'2026-11-19'});
 const used=f.state.ledger.filter(x=>x.type==='consume').reduce((n,x)=>n+x.valueCents,0); const refunded=-f.state.ledger.filter(x=>x.type==='refund').reduce((n,x)=>n+x.cashCents,0); assert.equal(used+refunded,12000); assert.equal(f.state.packages[0].remainingCents,0);
});
test('请假缺勤不扣课、到期按上课日，赠课和延期审计',()=>{
 const f=fixture(); f.run(card({expiry:'2026-11-17'})); f.run(schedule()); assert.throws(()=>complete(f),/余额/); complete(f,{s1:'leave'}); assert.equal(f.state.packages[0].remainingUnits,6);
 f.run({type:'package.extend',packageId:f.state.packages[0].id,expiry:'2026-12-31'}); assert.throws(()=>f.run({type:'package.extend',packageId:f.state.packages[0].id,expiry:'2026-12-01'}),/缩短/);
 f.run(card({kind:'gift',cents:0,teacherRateCents:0})); assert.ok(f.state.audit.length);
});
test('排课跳过假期、幂等；归档与重复班级成员拒绝',()=>{
 const f=fixture(); f.run({type:'holiday.save',date:'2026-11-18',name:'休息'}); f.run(schedule()); assert.equal(f.state.lessons.length,0);
 f.run(schedule({start:'2026-11-19',end:'2026-11-19',weekdays:[4]})); f.run(schedule({start:'2026-11-19',end:'2026-11-19',weekdays:[4]})); assert.equal(f.state.lessons.length,1);
 assert.throws(()=>f.run({type:'class.save',name:'重复',courseId:'c1',teacherId:'t1',studentIds:['s1','s1']}),/重复/);
 f.run({type:'student.archive',studentId:'s1'}); assert.throws(()=>f.run(schedule()),/归档/);
});
test('报告单人投影，无电话价格及其他人；统计口径独立',()=>{
 const f=fixture(true); f.run(card()); f.run(schedule()); complete(f,{s1:'present',s2:'absent'}); f.run({type:'product.sell',name:'教材',teacherId:'t1',cents:5000,teacherCents:1000,date:'2026-11-19'});
 const report=JSON.stringify(studentReport(f.state,'s1')); assert.ok(!report.includes('小星')&&!report.includes('13000000001')&&!report.includes('Cents'));
 const sum=summarize(f.state,'2026-11-18','2026-11-19','other'); assert.equal(sum.netCashCents,5000); assert.equal(sum.teacherCents,0); assert.equal(sum.attendance,1); assert.equal(sum.recognizedCents,3333);
});
test('备份恢复等价，结构、余额、关联、未知版本篡改拒绝',()=>{
 const f=fixture(); f.run(card()); f.run(schedule()); complete(f); const backup=exportBackup(f.state); const restored=executeCommand(createState(),{type:'restore',backup,confirmed:true}); assert.deepEqual(restored,f.state);
 for(const mutate of [b=>b.schemaVersion=99,b=>b.state.packages[0].remainingUnits++,b=>b.state.ledger[0].studentId='unknown',b=>b.state.lessons[0].attendance.s1='wrong',b=>b.state.audit=[]]) { const b=structuredClone(backup); mutate(b); assert.throws(()=>executeCommand(f.state,{type:'restore',backup:b,confirmed:true})); }
 assert.throws(()=>executeCommand(f.state,{type:'restore',backup})); validateState(f.state);
});
test('输入边界、商品所得、提醒边界、查询只读',()=>{
 for(const x of ['NaN','Infinity','-1','999999999999999999999']) { assert.throws(()=>parseMoney(x)); assert.throws(()=>parseUnits(x)); }
 assert.throws(()=>parseUnits('0.3')); assert.equal(parseMoney('100.01'),10001); assert.equal(parseUnits('0.5'),1);
 const f=fixture(); f.run(card({expiry:'2026-11-25'})); const before=JSON.stringify(f.state); assert.equal(reminders(f.state,'2026-11-18').length,1); summarize(f.state,'2026-11-01','2026-11-30'); assert.equal(JSON.stringify(f.state),before);
 assert.throws(()=>f.run({type:'product.sell',name:'商品',teacherId:'t1',cents:1,teacherCents:2,date:'2026-11-18'}));
 assert.throws(()=>summarize(f.state,'2026-11-30','2026-11-01'));
});
test('耗尽课程仍提醒；高余额有效期 0/7/8 天、过期及归档分开判断',()=>{
 const f=fixture();f.run(card({units:2}));f.run(schedule());complete(f);let result=reminders(f.state,'2026-11-18');assert.equal(result[0].units,0);assert.equal(result[0].low,true);
 for(const [expiry,expiring,expired] of [['2026-11-18',1,0],['2026-11-25',1,0],['2026-11-26',0,0],['2026-11-17',0,1]]) {const g=fixture();g.run(card({units:20,expiry}));result=reminders(g.state,'2026-11-18');assert.equal(result.length,expiring||expired);if(result.length){assert.equal(result[0].low,false);assert.equal(result[0].expiring.length,expiring);assert.equal(result[0].expired,expired);}g.run({type:'student.archive',studentId:'s1'});assert.deepEqual(reminders(g.state,'2026-11-18'),[]);}
});
test('恢复拒绝低 sequence；合法恢复后继续生成 ID 无碰撞',()=>{
 const f=fixture();f.run(card());const b=exportBackup(f.state);b.state.sequence=0;assert.throws(()=>executeCommand(f.state,{type:'restore',backup:b,confirmed:true}),/序号/);
 const badPackage=exportBackup(f.state);badPackage.state.packages[0].sequence=badPackage.state.sequence+1;assert.throws(()=>executeCommand(f.state,{type:'restore',backup:badPackage,confirmed:true}),/序号/);
 const restored=executeCommand(createState(),{type:'restore',backup:exportBackup(f.state),confirmed:true});const next=executeCommand(restored,{type:'student.save',name:'新增'});assert.equal(next.students.length,2);validateState(next);
});
test('单节跨批次课酬仅舍入一次；两节半课分别结算',()=>{
 const f=fixture();f.run(card({units:1,teacherRateCents:10001}));f.run(card({units:1,teacherRateCents:10001}));f.run(schedule());complete(f);const r=f.state.ledger.at(-1);assert.equal(r.teacherCents,10001);assert.deepEqual(r.allocations.map(a=>a.teacherCents),[5001,5000]);validateState(f.state);
 const g=fixture();g.run(card({units:2,teacherRateCents:10001}));g.run(schedule({units:1}));complete(g);g.run(schedule({units:1,time:'11:00'}));complete(g);assert.equal(g.state.ledger.filter(r=>r.type==='consume').reduce((n,r)=>n+r.teacherCents,0),10002);
});
test('排课保留快照，未完成课可取消再排；完成课不可取消',()=>{
 const f=fixture();f.run(card());f.run(schedule());const original=structuredClone(f.state.lessons[0]);f.run({type:'course.save',id:'c1',name:'新课程名'});assert.equal(f.state.lessons[0].courseName,'美术');f.run({type:'lesson.cancel',lessonId:original.id});assert.equal(f.state.lessons[0].status,'cancelled');assert.throws(()=>f.run({type:'lesson.complete',lessonId:original.id,attendance:{s1:'present'}}));f.run(schedule());assert.equal(f.state.lessons.length,2);complete(f);assert.throws(()=>f.run({type:'lesson.cancel',lessonId:f.state.lessons[1].id}));assert.equal(f.state.lessons[0].status,'cancelled');
});
test('9999 年末单日排课正确结束',()=>{const f=fixture();f.run(schedule({start:'9999-12-31',end:'9999-12-31',weekdays:[5]}));assert.equal(f.state.lessons.length,1);});
test('原生导出契约：JSON/PNG 写入 Cache 并分享 URI；网页走下载',async()=>{
 const calls=[];const exporter=createFileExporter({isNative:true,cacheDirectory:'CACHE',readBase64:async blob=>Buffer.from(await blob.arrayBuffer()).toString('base64'),writeFile:async args=>{calls.push(['write',args]);return {uri:'file:///cache/'+args.path};},share:async args=>calls.push(['share',args]),download:()=>assert.fail('native must not anchor download')});
 await exporter([{blob:new Blob(['{"valid":true}'],{type:'application/json'}),name:'备份.json'},{blob:new Blob(['PNG'],{type:'image/png'}),name:'报告.png'}],{title:'本地导出'});
 assert.equal(calls.length,3);assert.equal(calls[0][1].directory,'CACHE');assert.equal(Buffer.from(calls[0][1].data,'base64').toString(),'{"valid":true}');assert.equal(calls[2][1].files.length,2);assert.ok(calls[2][1].files.every(uri=>uri.startsWith('file:///cache/')));
 let downloaded;await createFileExporter({isNative:false,download:(blob,name)=>downloaded=name})([{blob:new Blob(['{}']),name:'backup.json'}]);assert.equal(downloaded,'backup.json');
 await assert.rejects(createFileExporter({isNative:true,cacheDirectory:'CACHE',readBase64:async()=>'',writeFile:async()=>{throw Error('disk full');},share:()=>assert.fail('failed write must not share')})([{blob:new Blob(['x']),name:'x.png'}]),/disk full/);
});
test('FileReader error/abort 明确拒绝，成功返回 Base64',async()=>{
 for(const event of ['error','abort']) {class Reader{readAsDataURL(){this['on'+event]();}}await assert.rejects(readBlobBase64(new Blob(['x']),Reader),event==='abort'?/取消/:/读取/);}
 class Success{readAsDataURL(){this.result='data:image/png;base64,UE5H';this.onload();}}assert.equal(await readBlobBase64(new Blob(['x']),Success),'UE5H');
});
test('历史报告准确采用已签到课快照，排除缺勤学员',()=>{const f=fixture(true);f.run(card());f.run(schedule());complete(f,{s1:'present',s2:'absent'});f.run({type:'course.save',id:'c1',name:'改名'});assert.deepEqual(studentReport(f.state,'s1').attendance,[{date:'2026-11-18',time:'10:00',course:'美术',units:2}]);assert.deepEqual(studentReport(f.state,'s2').attendance,[]);});
test('退款报价在并发新卡后失效，不接受变化金额',()=>{const f=fixture();f.run(card());const c={type:'refund',studentId:'s1',courseId:'c1',date:'2026-11-19',units:2};const quote=refundQuote(f.state,c);f.run(card({cents:20000}));const before=JSON.stringify(f.state);assert.throws(()=>f.run({...c,expectedQuoteFingerprint:quote.fingerprint}),/报价已变化/);assert.equal(JSON.stringify(f.state),before);});
test('演示初始化为完整纯命令，非空账本拒绝且无部分变更',()=>{const original=createState(),s=executeCommand(original,{type:'demo.initialize',date:'2026-11-18'});assert.equal(s.packages.length,1);assert.equal(s.lessons.length,1);assert.equal(original.revision,0);assert.throws(()=>executeCommand(s,{type:'demo.initialize'}),/空账本/);});
