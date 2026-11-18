// Pure commands: callers persist only the fully validated returned clone.
export const SCHEMA_VERSION = 1;
const MAX = 1_000_000_000;
const fail = message => { throw new Error(message); };
const check = (value, message) => { if (!value) fail(message); };
const integer = (v, positive = false) => check(Number.isSafeInteger(v) && v >= (positive ? 1 : 0) && v <= MAX, '金额或课时超出有效整数范围');
const text = (v, label = '名称') => { check(typeof v === 'string' && v.trim().length > 0 && v.length <= 200, `${label}必填且不超过 200 字`); return v.trim(); };
export function date(value) { check(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0,10) === value, '日期无效'); return value; }
export function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
export function parseMoney(input) { check(/^\d+(\.\d{1,2})?$/.test(String(input)), '金额须为非负数，最多两位小数'); const [a,b='']=String(input).split('.'); const n=Number(a)*100+Number(b.padEnd(2,'0')); integer(n); return n; }
export function parseUnits(input) { check(/^\d+(\.[05])?$/.test(String(input)), '课时须为正 0.5 倍数'); const n=Number(input)*2; integer(n,true); return n; }
export function createState() { return {schemaVersion:1,revision:0,sequence:0,settings:{name:'课衡教务'},students:[],courses:[],teachers:[],classes:[],packages:[],lessons:[],ledger:[],holidays:[],audit:[]}; }
const find = (s,table,id) => s[table].find(x=>x.id===id) || fail(`${table} 记录不存在`);
const next = (s,prefix) => `${prefix}-${++s.sequence}`;
const stamp = () => new Date().toISOString();
const active = (s,id) => { const row=find(s,'students',id); check(!row.archived,'归档学员不能参与新操作'); return row; };
const fraction = (cents, units, remaining) => units === remaining ? cents : Number((BigInt(cents)*BigInt(units)*2n+BigInt(remaining))/(BigInt(remaining)*2n));
function teacherShares(allocations) {
  let weighted=0n, previous=0;
  return allocations.map(a=>{weighted+=BigInt(a.teacherRateCents)*BigInt(a.units);const rounded=Number((weighted+1n)/2n),share=rounded-previous;previous=rounded;return share;});
}
function allocate(s, studentId, courseId, units, onDate, refund=false) {
  const cards=s.packages.filter(p=>p.studentId===studentId&&p.courseId===courseId&&p.remainingUnits>0&&(refund||(!p.expiry||p.expiry>=onDate))&&p.date<=onDate).sort((a,b)=>a.date.localeCompare(b.date)||a.sequence-b.sequence);
  if(refund) cards.reverse();
  check(cards.reduce((n,p)=>n+p.remainingUnits,0)>=units,'可用课程卡余额不足（请检查课程及有效期）');
  const allocations=[];
  for(const p of cards) {
    if(!units) break;
    const used=Math.min(units,p.remainingUnits), cents=fraction(p.remainingCents,used,p.remainingUnits);
    const teacherCents=0;
    allocations.push({packageId:p.id,units:used,cents,teacherCents,teacherRateCents:p.teacherRateCents});
    p.remainingUnits-=used; p.remainingCents-=cents; units-=used;
  }
  if(!refund)teacherShares(allocations).forEach((share,i)=>{integer(share);allocations[i].teacherCents=share;});
  return allocations;
}
const total = (rows,key) => rows.reduce((n,x)=>n+x[key],0);
function append(s,row) { s.ledger.push({id:next(s,'ledger'),...row}); }

export function refundQuote(source, command) {
  const s=structuredClone(source),c=command;
  const student=find(s,'students',c.studentId),course=find(s,'courses',c.courseId);integer(c.units,true);date(c.date);
  const allocations=allocate(s,c.studentId,c.courseId,c.units,c.date,true);
  const quote={studentId:student.id,studentName:student.name,courseId:course.id,courseName:course.name,date:c.date,units:c.units,allocations,cents:total(allocations,'cents')};
  return {...quote,fingerprint:JSON.stringify(quote)};
}

export function executeCommand(source, command) {
  check(command && typeof command.type==='string','命令无效');
  if(command.type==='restore') {
    check(command.confirmed===true,'恢复前必须确认替换本机数据');
    const b=typeof command.backup==='string'?JSON.parse(command.backup):command.backup;
    check(b?.format==='keheng-ledger'&&b.schemaVersion===1,'备份格式或版本不受支持');
    validateState(b.state); return structuredClone(b.state);
  }
  if(command.type==='demo.initialize') {
    check(source.revision===0&&['students','courses','teachers','classes','packages','lessons','ledger','holidays','audit'].every(t=>source[t].length===0),'仅可在空账本初始化演示');
    const day=date(command.date||today());
    const commands=[{type:'student.save',id:'demo-student',name:'演示小禾',note:'虚构演示资料'},{type:'course.save',id:'demo-course',name:'创意美术'},{type:'teacher.save',id:'demo-teacher',name:'演示陈老师',rateCents:4000},{type:'package.add',studentId:'demo-student',courseId:'demo-course',units:12,cents:60000,teacherRateCents:4000,date:day},{type:'class.save',id:'demo-class',name:'周末创作班',courseId:'demo-course',teacherId:'demo-teacher',studentIds:['demo-student']},{type:'schedule',classId:'demo-class',start:day,end:day,weekdays:[new Date(day+'T00:00:00Z').getUTCDay()],time:'10:00',units:2}];
    return commands.reduce((state,c)=>executeCommand(state,c),source);
  }
  const s=structuredClone(source); const c=command; let row;const details=structuredClone(c);
  switch(c.type) {
    case 'student.save': {
      row=c.id?s.students.find(x=>x.id===c.id):null;
      const data={name:text(c.name),phone:String(c.phone||'').slice(0,100),note:String(c.note||'').slice(0,1000)};
      if(row) Object.assign(row,data); else s.students.push({id:c.id||next(s,'student'),archived:false,...data}); break;
    }
    case 'student.archive': find(s,'students',c.studentId).archived=true; break;
    case 'course.save': {
      row=c.id?s.courses.find(x=>x.id===c.id):null;
      if(row) row.name=text(c.name); else s.courses.push({id:c.id||next(s,'course'),name:text(c.name)}); break;
    }
    case 'teacher.save': {
      integer(c.rateCents); row=c.id?s.teachers.find(x=>x.id===c.id):null;
      if(row) Object.assign(row,{name:text(c.name),rateCents:c.rateCents}); else s.teachers.push({id:c.id||next(s,'teacher'),name:text(c.name),rateCents:c.rateCents}); break;
    }
    case 'package.add': {
      active(s,c.studentId); find(s,'courses',c.courseId); integer(c.units,true); integer(c.cents); integer(c.teacherRateCents??0); date(c.date); if(c.expiry) check(date(c.expiry)>=c.date,'到期日不能早于报名日');
      const kind=c.kind||'purchase'; check(['purchase','renewal','migration','gift'].includes(kind),'课程卡类型无效'); check(kind!=='gift'||c.cents===0,'赠课收费必须为零');
      const id=next(s,'package'); row={id,sequence:s.sequence,studentId:c.studentId,courseId:c.courseId,units:c.units,cents:c.cents,remainingUnits:c.units,remainingCents:c.cents,teacherRateCents:c.teacherRateCents??0,date:c.date,expiry:c.expiry||'',kind}; s.packages.push(row);
      append(s,{type:'purchase',date:c.date,studentId:c.studentId,courseId:c.courseId,packageId:id,units:c.units,valueCents:c.cents,cashCents:kind==='migration'?0:c.cents,teacherCents:0}); break;
    }
    case 'package.extend': row=find(s,'packages',c.packageId); check(date(c.expiry)>=row.date&&(!row.expiry||c.expiry>=row.expiry),'有效期不得缩短'); check(row.expiry!=='','永久卡无需延期'); details.previousExpiry=row.expiry;row.expiry=c.expiry; break;
    case 'class.save': {
      find(s,'courses',c.courseId); find(s,'teachers',c.teacherId); check(Array.isArray(c.studentIds)&&c.studentIds.length>0,'班级学员不能为空'); check(new Set(c.studentIds).size===c.studentIds.length,'班级学员不能重复'); c.studentIds.forEach(id=>active(s,id));
      row=c.id?s.classes.find(x=>x.id===c.id):null; const data={name:text(c.name),courseId:c.courseId,teacherId:c.teacherId,studentIds:[...c.studentIds]};
      if(row) Object.assign(row,data); else s.classes.push({id:c.id||next(s,'class'),...data}); break;
    }
    case 'schedule': {
      const cl=find(s,'classes',c.classId); cl.studentIds.forEach(id=>active(s,id)); date(c.start); date(c.end); check(c.start<=c.end,'起止日期倒置'); check((Date.parse(c.end)-Date.parse(c.start))/86400000<=730,'一次排课最多两年'); check(/^([01]\d|2[0-3]):[0-5]\d$/.test(c.time),'时间无效'); integer(c.units,true);
      check(Array.isArray(c.weekdays)&&c.weekdays.length&&c.weekdays.every(x=>Number.isInteger(x)&&x>=0&&x<=6),'请选择周几');
      for(let timestamp=Date.parse(c.start+'T00:00:00Z'),end=Date.parse(c.end+'T00:00:00Z');timestamp<=end;timestamp+=86400000) {
        const d=new Date(timestamp),day=d.toISOString().slice(0,10); if(!c.weekdays.includes(d.getUTCDay())||s.holidays.some(h=>h.date===day)||s.lessons.some(l=>l.status!=='cancelled'&&l.classId===cl.id&&l.date===day&&l.time===c.time)) continue;
        s.lessons.push({id:next(s,'lesson'),classId:cl.id,className:cl.name,courseId:cl.courseId,courseName:find(s,'courses',cl.courseId).name,teacherId:cl.teacherId,teacherName:find(s,'teachers',cl.teacherId).name,studentIds:[...cl.studentIds],studentNames:Object.fromEntries(cl.studentIds.map(id=>[id,find(s,'students',id).name])),date:day,time:c.time,units:c.units,status:'scheduled',attendance:{}});
      } break;
    }
    case 'lesson.cancel': {row=find(s,'lessons',c.lessonId);check(row.status==='scheduled','只能取消未完成排课；已完成或取消课程不可取消');row.status='cancelled';break;}
    case 'lesson.complete': {
      row=find(s,'lessons',c.lessonId); check(row.status==='scheduled','课程已完成或取消，不能签到'); check(c.attendance&&Object.keys(c.attendance).length===row.studentIds.length,'请为每位学员选择出勤');
      for(const studentId of row.studentIds) {
        const status=c.attendance[studentId]; check(['present','late','leave','absent'].includes(status),'出勤状态无效');
        if(status==='present'||status==='late') { const allocations=allocate(s,studentId,row.courseId,row.units,row.date); append(s,{type:'consume',lessonId:row.id,studentId,courseId:row.courseId,teacherId:row.teacherId,date:row.date,units:row.units,allocations,valueCents:total(allocations,'cents'),cashCents:0,teacherCents:total(allocations,'teacherCents')}); }
      }
      row.status='completed'; row.attendance={...c.attendance}; break;
    }
    case 'refund': {
      const quote=refundQuote(s,c);check(c.expectedQuoteFingerprint===quote.fingerprint,'退款报价已变化，请重新预览并确认');
      const allocations=allocate(s,c.studentId,c.courseId,c.units,c.date,true); append(s,{type:'refund',studentId:c.studentId,courseId:c.courseId,date:c.date,units:c.units,allocations,valueCents:total(allocations,'cents'),cashCents:-total(allocations,'cents'),teacherCents:0}); break;
    }
    case 'product.sell': integer(c.cents); integer(c.teacherCents); check(c.teacherCents<=c.cents,'老师所得不得大于收款'); find(s,'teachers',c.teacherId); date(c.date); append(s,{type:'product',name:text(c.name,'商品名'),teacherId:c.teacherId,date:c.date,cashCents:c.cents,teacherCents:c.teacherCents,valueCents:0,units:0}); break;
    case 'settings.save': s.settings.name=text(c.name,'机构名'); break;
    case 'holiday.save': date(c.date); row=s.holidays.find(x=>x.date===c.date); if(c.remove) s.holidays=s.holidays.filter(x=>x.date!==c.date); else if(row) row.name=text(c.name); else s.holidays.push({date:c.date,name:text(c.name)}); break;
    default: fail('不支持的命令');
  }
  s.revision++; s.audit.push({id:next(s,'audit'),revision:s.revision,type:c.type,at:stamp(),details}); validateState(s); return s;
}

export function validateState(s) {
  check(s&&s.schemaVersion===1,'数据版本不受支持'); integer(s.revision); integer(s.sequence); text(s.settings?.name);
  const tables=['students','courses','teachers','classes','packages','lessons','ledger','holidays','audit'];
  for(const table of tables) { check(Array.isArray(s[table])&&s[table].length<=100000,'数据表无效或过大'); if(table!=='holidays') { const ids=s[table].map(x=>x?.id); check(ids.every(id=>typeof id==='string'&&id.length>0&&id.length<=100)&&new Set(ids).size===ids.length,'记录 ID 无效或重复'); } }
  for(const table of tables.filter(t=>t!=='holidays'))for(const row of s[table]){const match=/^(student|course|teacher|class|package|lesson|ledger|audit)-(\d+)$/.exec(row.id);check(!match||BigInt(match[2])<=BigInt(s.sequence),'创建序号小于已有自动 ID');}
  s.students.forEach(x=>{text(x.name);check(typeof x.archived==='boolean'&&typeof x.phone==='string'&&typeof x.note==='string','学员结构无效');});
  s.courses.forEach(x=>text(x.name)); s.teachers.forEach(x=>{text(x.name);integer(x.rateCents);});
  const members=ids=>{check(Array.isArray(ids)&&ids.length>0&&new Set(ids).size===ids.length,'学员名单无效');ids.forEach(id=>find(s,'students',id));};
  s.classes.forEach(x=>{text(x.name);find(s,'courses',x.courseId);find(s,'teachers',x.teacherId);members(x.studentIds);});
  check(new Set(s.holidays.map(x=>x.date)).size===s.holidays.length,'假期重复'); s.holidays.forEach(x=>{date(x.date);text(x.name);});
  const balances=new Map();
  s.packages.forEach(p=>{find(s,'students',p.studentId);find(s,'courses',p.courseId);integer(p.units,true);integer(p.cents);integer(p.remainingUnits);integer(p.remainingCents);integer(p.teacherRateCents);integer(p.sequence,true);check(p.sequence<=s.sequence,'创建序号小于批次序号');date(p.date);if(p.expiry)check(date(p.expiry)>=p.date,'到期无效');check(['purchase','renewal','migration','gift'].includes(p.kind)&&(p.kind!=='gift'||p.cents===0),'卡类型无效');balances.set(p.id,{units:p.units,cents:p.cents,purchases:0});});
  const consumption=new Map();
  for(const r of s.ledger) {
    check(['purchase','consume','refund','product'].includes(r.type),'账本类型无效'); date(r.date); integer(r.valueCents); integer(r.teacherCents); integer(r.units); check(Number.isSafeInteger(r.cashCents)&&Math.abs(r.cashCents)<=MAX,'流水无效');
    if(r.type==='product') {text(r.name);find(s,'teachers',r.teacherId);check(r.cashCents>=r.teacherCents&&r.units===0&&r.valueCents===0,'商品账本无效');continue;}
    find(s,'students',r.studentId);find(s,'courses',r.courseId);integer(r.units,true);
    if(r.type==='purchase') {
      const p=find(s,'packages',r.packageId);check(p.studentId===r.studentId&&p.courseId===r.courseId&&p.units===r.units&&p.cents===r.valueCents&&r.cashCents===(p.kind==='migration'?0:p.cents)&&r.teacherCents===0&&r.date===p.date,'报名账本不一致');balances.get(p.id).purchases++; continue;
    }
    check(Array.isArray(r.allocations)&&r.allocations.length>0&&new Set(r.allocations.map(a=>a.packageId)).size===r.allocations.length,'分摊无效');
    const shares=r.type==='refund'?r.allocations.map(()=>0):teacherShares(r.allocations);
    for(const [index,a] of r.allocations.entries()) {
      const p=find(s,'packages',a.packageId), b=balances.get(a.packageId); integer(a.units,true);integer(a.cents);integer(a.teacherCents);check(p.studentId===r.studentId&&p.courseId===r.courseId&&p.date<=r.date&&a.teacherRateCents===p.teacherRateCents,'批次关联无效');
      check(a.units<=b.units&&a.cents===fraction(b.cents,a.units,b.units),'批次金额或课时不守恒');
      check(a.teacherCents===shares[index],'课酬快照无效');if(r.type==='consume')check(!p.expiry||p.expiry>=r.date,'消课卡过期'); b.units-=a.units;b.cents-=a.cents;
    }
    check(total(r.allocations,'units')===r.units&&total(r.allocations,'cents')===r.valueCents&&total(r.allocations,'teacherCents')===r.teacherCents,'分摊总额不一致');
    if(r.type==='refund') check(r.cashCents===-r.valueCents&&r.teacherCents===0,'退款账本无效');
    else { const l=find(s,'lessons',r.lessonId);find(s,'teachers',r.teacherId);check(l.status==='completed'&&l.studentIds.includes(r.studentId)&&l.courseId===r.courseId&&l.teacherId===r.teacherId&&l.date===r.date&&l.units===r.units&&['present','late'].includes(l.attendance[r.studentId])&&r.cashCents===0,'消课关联无效'); const key=r.lessonId+':'+r.studentId;check(!consumption.has(key),'重复消课');consumption.set(key,r); }
  }
  s.packages.forEach(p=>{const b=balances.get(p.id);check(b.purchases===1&&b.units===p.remainingUnits&&b.cents===p.remainingCents,'课程卡余额与账本不一致');});
  check(new Set(s.lessons.filter(l=>l.status!=='cancelled').map(l=>`${l.classId}|${l.date}|${l.time}`)).size===s.lessons.filter(l=>l.status!=='cancelled').length,'排课重复');
  s.lessons.forEach(l=>{find(s,'classes',l.classId);find(s,'courses',l.courseId);find(s,'teachers',l.teacherId);members(l.studentIds);text(l.className);text(l.courseName);text(l.teacherName);check(l.studentNames&&Object.keys(l.studentNames).length===l.studentIds.length,'排课名单快照无效');l.studentIds.forEach(id=>text(l.studentNames[id]));date(l.date);integer(l.units,true);check(/^([01]\d|2[0-3]):[0-5]\d$/.test(l.time)&&['scheduled','completed','cancelled'].includes(l.status)&&l.attendance&&typeof l.attendance==='object','课程结构无效');if(l.status==='completed'){check(Object.keys(l.attendance).length===l.studentIds.length,'出勤记录缺失');l.studentIds.forEach(id=>{check(['present','late','leave','absent'].includes(l.attendance[id]),'出勤无效');check(consumption.has(l.id+':'+id)===['present','late'].includes(l.attendance[id]),'出勤与消课不一致');});}else check(Object.keys(l.attendance).length===0,'未完成课不能含签到');});
  check(s.audit.length===s.revision,'审计版本不一致'); s.audit.forEach((a,i)=>check(a.revision===i+1&&typeof a.type==='string'&&a.details?.type===a.type&&typeof a.at==='string'&&!Number.isNaN(Date.parse(a.at)),'审计记录无效'));
  return true;
}
export function exportBackup(s) { validateState(s); return {format:'keheng-ledger',schemaVersion:1,exportedAt:stamp(),state:structuredClone(s)}; }
export function summarize(s,start,end,teacherId='') {
  date(start);date(end);check(start<=end,'起止日期倒置');const rows=s.ledger.filter(x=>x.date>=start&&x.date<=end), consumes=rows.filter(x=>x.type==='consume');
  return {netCashCents:total(rows,'cashCents'),receiptsCents:total(rows.filter(x=>x.cashCents>=0),'cashCents'),refundCents:-total(rows.filter(x=>x.type==='refund'),'cashCents'),recognizedCents:total(consumes,'valueCents'),completedLessons:s.lessons.filter(x=>x.status==='completed'&&x.date>=start&&x.date<=end).length,attendance:consumes.length,units:total(consumes,'units'),teacherCents:total(rows.filter(x=>!teacherId||x.teacherId===teacherId),'teacherCents')};
}
export function studentReport(s,studentId) {
  const student=find(s,'students',studentId);return {institution:s.settings.name,studentName:student.name,generatedAt:stamp(),balances:s.courses.filter(c=>s.packages.some(p=>p.studentId===studentId&&p.courseId===c.id)).map(c=>({course:c.name,units:s.packages.filter(p=>p.studentId===studentId&&p.courseId===c.id).reduce((n,p)=>n+p.remainingUnits,0)})),attendance:s.ledger.filter(r=>r.type==='consume'&&r.studentId===studentId).map(r=>({date:r.date,time:find(s,'lessons',r.lessonId).time,course:find(s,'lessons',r.lessonId).courseName,units:r.units})).sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time))};
}
export function reminders(s,onDate=today()) {
  date(onDate);const rows=[]; for(const st of s.students.filter(x=>!x.archived))for(const c of s.courses) {const cards=s.packages.filter(p=>p.studentId===st.id&&p.courseId===c.id),units=cards.reduce((n,p)=>n+p.remainingUnits,0);if(!cards.length)continue;const expiring=cards.filter(p=>p.remainingUnits>0&&p.expiry&&p.expiry>=onDate&&(Date.parse(p.expiry)-Date.parse(onDate))/86400000<=7),expired=cards.filter(p=>p.remainingUnits>0&&p.expiry&&p.expiry<onDate);if(units<=6||expiring.length||expired.length)rows.push({studentId:st.id,name:st.name,course:c.name,units,low:units<=6,expiring:expiring.map(p=>p.expiry),expired:expired.length});}return rows;
}
