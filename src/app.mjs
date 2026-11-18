import {openStore} from './store.mjs';
import {parseMoney,parseUnits,today,summarize,reminders,studentReport,refundQuote} from './domain.mjs';
import {renderReport,shareReport} from './report.mjs';
import {exportFiles} from './files.mjs';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>(n/100).toFixed(2);
const units=n=>n/2;
const options=(rows,selected='')=>rows.map(r=>`<option value="${esc(r.id)}" ${r.id===selected?'selected':''}>${esc(r.name)}</option>`).join('');
const label=(name,html)=>`<label>${esc(name)}${html}</label>`;
const input=(name,type='text',value='',extra='')=>`<input name="${name}" type="${type}" value="${esc(value)}" ${extra}>`;
const select=(name,rows,extra='',selected='')=>`<select name="${name}" ${extra}>${options(rows,selected)}</select>`;
const field=(title,name,type='text',value='',extra='required')=>label(title,input(name,type,value,extra));
const panel=(title,body)=>`<section class="panel"><h2>${esc(title)}</h2>${body}</section>`;
const form=(id,body,button='保存')=>`<form id="${id}">${body}<button>${button}</button></form>`;
const table=(heads,rows)=>rows.length?`<div class="table-wrap"><table><thead><tr>${heads.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(x=>`<tr>${x.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:'<div class="empty">暂无记录</div>';
let state,store,recoveryEvents=[],reportGeneration=0,cacheStatus='loading',reportPages=[],studentFilter='',editing='',period={start:today().slice(0,7)+'-01',end:today(),teacherId:''};
const lookup=(tableName,id)=>state[tableName].find(x=>x.id===id)?.name||id;
function notice(message,error=false){$('#notice').textContent=message;$('#notice').className=error?'error':'';}
async function refresh(){state=await store.read();recoveryEvents=await store.recoveryEvents();$('#updates').hidden=true;render();}
async function dispatch(command){await store.dispatch(command);await refresh();notice('已保存到本机账本');}
function bind(id,handler){const element=$('#'+id);if(!element)return;element.addEventListener('submit',async event=>{event.preventDefault();const button=element.querySelector('button');button.disabled=true;try{await handler(Object.fromEntries(new FormData(element)),element);}catch(error){notice(error.message,true);}finally{button.disabled=false;}});}
function invalidateReport(){reportGeneration++;reportPages.forEach(p=>URL.revokeObjectURL(p.url));reportPages=[];}
function render(){
  invalidateReport();
  $('#institution').textContent=state.settings.name;const route=location.hash.slice(1)||'students';document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+route));
  const views={students,teaching,finance,reports,settings};$('#app').innerHTML=(views[route]||students)();bindView(route);
}
function students(){
 const active=state.students.filter(s=>!s.archived),edit=state.students.find(s=>s.id===editing),filtered=state.students.filter(s=>s.name.includes(studentFilter));
 const reminderRows=reminders(state);const alerts=reminderRows.length?panel('续费提醒',reminderRows.map(r=>`<div class="reminder">${esc(r.name)} · ${esc(r.course)} · 余额 ${units(r.units)} 课时${r.low?' · 低余额':''}${r.expiring.length?' · 7 天内到期 '+esc(r.expiring.join('、')):''}${r.expired?' · 有过期批次':''}</div>`).join('')):'';
 return `<div class="grid">${panel(edit?'编辑学员':'新增学员',form('student-form',field('姓名','name','text',edit?.name||'')+field('联系电话','phone','tel',edit?.phone||'','')+field('备注','note','text',edit?.note||'',''))+(edit?'<button class="secondary" data-cancel-edit>取消编辑</button>':''))}${panel('登记课程卡',form('package-form',label('学员',select('studentId',active))+label('课程',select('courseId',state.courses))+label('类型',select('kind',[{id:'purchase',name:'新卡报名'},{id:'renewal',name:'续费新批次'},{id:'migration',name:'迁入（不新增收款）'},{id:'gift',name:'赠课（收费须为 0）'}]))+field('课时','lessons','number','3','required min="0.5" step="0.5"')+field('实收 / 迁入剩余价值（元）','amount','number','0','required min="0" step="0.01"')+label('套用教师默认课酬（可选）',`<select name="rateTeacher"><option value="">手动设置</option>${options(state.teachers)}</select>`)+field('每课时教师课酬（元）','rate','number','0','required min="0" step="0.01"')+field('报名日期','date','date',today())+field('有效期（可留空）','expiry','date','',''),'登记独立批次')+'<p class="muted">各批次独立定价；消课先进先出，退款后进先出。可套用教师默认课酬，再为本批次覆盖。</p>')}</div>`+
 panel('学员档案',form('search-form',field('按姓名检索','keyword','search',studentFilter,''),'检索')+table(['姓名','联系 / 备注','课程余额','操作'],filtered.map(s=>[esc(s.name)+(s.archived?' <small>已归档</small>':''),`${esc(s.phone)}<br><span class="muted">${esc(s.note)}</span>`,state.courses.map(c=>{const cards=state.packages.filter(p=>p.studentId===s.id&&p.courseId===c.id);return cards.length?`${esc(c.name)} ${units(cards.reduce((n,p)=>n+p.remainingUnits,0))} 课时`:'';}).filter(Boolean).join('<br>')||'—',`<button class="secondary" data-edit="${esc(s.id)}">编辑</button> ${s.archived?'':`<button class="danger" data-archive="${esc(s.id)}">归档</button>`}`])))+
 panel('课程卡批次',table(['学员 / 课程','类型 / 日期','剩余课时 / 预收','课酬 / 有效期','延期'],state.packages.map(p=>[`${esc(lookup('students',p.studentId))}<br>${esc(lookup('courses',p.courseId))}`,`${esc(({purchase:'新卡',renewal:'续费',migration:'迁入',gift:'赠课'})[p.kind])}<br>${p.date}`,`${units(p.remainingUnits)} / ¥${money(p.remainingCents)}`,`¥${money(p.teacherRateCents)}/课时<br>${p.expiry||'长期'}`,p.expiry?`<form data-extend="${esc(p.id)}"><input aria-label="新有效期" name="expiry" type="date" min="${p.expiry}" required><button class="secondary">延期</button></form>`:'长期有效'])))+alerts;
}
function teaching(){
 const classes=panel('新建 / 编辑班级',form('class-form',label('编辑已有班（可选）',`<select name="id"><option value="">新建班级</option>${options(state.classes)}</select>`)+field('班级名称','name')+label('课程',select('courseId',state.courses))+label('老师',select('teacherId',state.teachers))+label('学员（Ctrl 多选）',select('studentIds',state.students.filter(s=>!s.archived),'multiple required'))));
 const schedule=panel('单次 / 按周排课',form('schedule-form',label('班级',select('classId',state.classes))+field('起始日期','start','date',today())+field('结束日期（单次同起始日）','end','date',today())+label('星期（Ctrl 多选）',select('weekdays',[{id:'1',name:'周一'},{id:'2',name:'周二'},{id:'3',name:'周三'},{id:'4',name:'周四'},{id:'5',name:'周五'},{id:'6',name:'周六'},{id:'0',name:'周日'}],'multiple required'))+field('时间','time','time','10:00')+field('每节课时','lessons','number','1','required min="0.5" step="0.5"'),'生成排课')+'<p class="muted">自动跳过假期和相同班级时段。排课不占余额；签到按上课日判断有效期。</p>');
 return `<div class="grid">${classes}${schedule}</div>`+panel('班级一览',table(['班级','课程 / 教师','学员'],state.classes.map(c=>[esc(c.name),`${esc(lookup('courses',c.courseId))} / ${esc(lookup('teachers',c.teacherId))}`,c.studentIds.map(id=>esc(lookup('students',id))).join('、')])))+
 panel('课程签到',state.lessons.length?state.lessons.slice().sort((a,b)=>b.date.localeCompare(a.date)||a.time.localeCompare(b.time)).map(l=>`<div class="lesson"><h3>${l.date} ${l.time} · ${esc(l.className)} · ${esc(l.courseName)} / ${esc(l.teacherName)} · ${units(l.units)} 课时 ${l.status==='completed'?'<span class="badge">已完成</span>':l.status==='cancelled'?'<span class="badge">已取消</span>':''}</h3>${l.status==='cancelled'?l.studentIds.map(id=>esc(l.studentNames[id])).join(' / '):l.status==='completed'?l.studentIds.map(id=>`${esc(l.studentNames[id])}：${esc(({present:'到课',late:'迟到（到课）',leave:'请假',absent:'缺勤'})[l.attendance[id]])}`).join(' / '):`<form data-complete="${esc(l.id)}">${l.studentIds.map(id=>label(l.studentNames[id],`<select name="${esc(id)}" required><option value="" selected disabled>请选择出勤</option><option value="present">到课</option><option value="late">迟到（按到课）</option><option value="leave">请假</option><option value="absent">缺勤</option></select>`)).join('')}<button>完成整节签到</button></form><button class="secondary" data-cancel="${esc(l.id)}">取消未完成排课</button>`}</div>`).join(''):'<p class="empty">暂无排课，请先创建班级</p>');
}
function finance(){
 const summary=summarize(state,period.start,period.end,period.teacherId);
 const metrics=[['净流水',`¥${money(summary.netCashCents)}`],['收款',`¥${money(summary.receiptsCents)}`],['退款',`¥${money(summary.refundCents)}`],['预收确认',`¥${money(summary.recognizedCents)}`],['教师收入',`¥${money(summary.teacherCents)}`],['完成课 / 出勤人次',`${summary.completedLessons} / ${summary.attendance}`],['消课数',`${units(summary.units)} 课时`]];
 return panel('自选日期统计',form('period-form',field('起始日期','start','date',period.start)+field('结束日期','end','date',period.end)+label('教师（仅筛选教师收入）',`<select name="teacherId"><option value="">全部教师</option>${options(state.teachers,period.teacherId)}</select>`),'查询'))+`<div class="metrics">${metrics.map(([name,value])=>`<div class="metric"><span>${name}</span><strong>${value}</strong></div>`).join('')}</div>`+
 `<div class="grid">${panel('未消课退款',form('refund-form',label('学员',select('studentId',state.students))+label('课程',select('courseId',state.courses))+field('退还课时（输入正数）','lessons','number','0.5','required min="0.5" step="0.5"')+field('退款日期','date','date',today()),'预览退款')+'<p class="muted">按后购批次剩余价值自动计算，产生负流水。历史已赚课酬保持原数。</p>')}${panel('商品销售',form('product-form',field('商品名称','name')+label('教师',select('teacherId',state.teachers))+field('收款（元）','amount','number','0','required min="0" step="0.01"')+field('教师所得（元）','earned','number','0','required min="0" step="0.01"')+field('销售日期','date','date',today()),'登记销售'))}</div>`+
 '<p class="muted">教师课酬按每位学员每节课汇总批次后舍入；分开的两节半课分别结算。</p>'+panel('追加账本明细',table(['日期 / 类型','对象','课时','收款流水','预收确认 / 退款价值','教师收入','批次快照'],state.ledger.filter(x=>x.date>=period.start&&x.date<=period.end).slice().reverse().map(r=>[`${r.date}<br>${esc(({purchase:'报名 / 迁入',consume:'消课',refund:'退款',product:'商品'})[r.type])}`,esc(r.name||lookup('students',r.studentId)),units(r.units),`¥${money(r.cashCents)}`,`¥${money(r.valueCents)}`,`¥${money(r.teacherCents)}`,r.allocations?.map(a=>`${esc(a.packageId)} · ${units(a.units)}课时 · ¥${money(a.cents)} · 课酬 ¥${money(a.teacherCents)}`).join('<br>')||'—'])));
}
function reports(){return panel('单人家长报告',form('report-form',label('选择学员',select('studentId',state.students)),'生成图片报告')+'<p class="muted">报告仅含所选学员的到课明细、课程余额与生成时间。长记录自动分页，可逐页下载或使用系统分享。</p><div id="report-preview" class="report-images"></div><div class="actions" id="report-actions"></div>');}
function settings(){return `<div class="grid">${panel('课程资料',form('course-form',label('编辑已有课程（可选）',`<select name="id"><option value="">新增</option>${options(state.courses)}</select>`)+field('课程名称','name'))+table(['课程'],state.courses.map(c=>[esc(c.name)])))}${panel('教师资料',form('teacher-form',label('编辑已有教师（可选）',`<select name="id"><option value="">新增</option>${options(state.teachers)}</select>`)+field('教师姓名','name')+field('默认每课时课酬（元）','rate','number','0','required min="0" step="0.01"'))+table(['姓名','默认课酬'],state.teachers.map(t=>[esc(t.name),`¥${money(t.rateCents)}/课时`])))}${panel('机构信息',form('settings-form',field('机构名称','name','text',state.settings.name)))}${panel('假期',form('holiday-form',field('日期','date','date',today())+field('假期名称','name'))+table(['日期','名称','操作'],state.holidays.map(h=>[h.date,esc(h.name),`<button class="secondary" data-remove-holiday="${h.date}">移除</button>`])))}</div>`+
 panel('备份与恢复','<p class="muted">备份含本机全部资料，请妥善保管。恢复会替换当前账本，先校验再在一个事务中替换。Android 导出后请在系统分享面板选择“保存到文件”或文件管理器并指定保存位置。</p><div class="actions"><button id="backup">导出 JSON 备份</button></div>'+form('restore-form',label('备份文件',input('file','file','','required accept="application/json,.json"'))+`<label class="check-row"><input name="confirmed" type="checkbox" required>我确认用备份替换当前本机数据</label>`,'校验并恢复'))+
 panel('演示数据','<p class="muted">仅可在空账本显式初始化。全部为虚构资料。</p><button id="demo" class="secondary">初始化虚构演示</button>')+
 panel('恢复事件（独立于业务备份）',table(['代际','时间','恢复来源'],recoveryEvents.map(e=>[e.generation,esc(new Date(e.at).toLocaleString('zh-CN')),esc(e.source)])))+
 panel('操作审计',table(['版本','时间','命令 / 详情'],state.audit.slice().reverse().map(a=>[a.revision,esc(new Date(a.at).toLocaleString('zh-CN')),`${esc(a.type)}<details><summary>查看操作详情</summary><pre>${esc(JSON.stringify(a.details,null,2))}</pre></details>`])))+'<p class="muted">本版暂不支持请假补课、完成课修改或跨设备同步。</p>';}

function bindView(){
 bind('student-form',async d=>{await dispatch({type:'student.save',id:editing||undefined,...d});editing='';render();});
 bind('search-form',d=>{studentFilter=d.keyword;render();});
 document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>{editing=b.dataset.edit;render();});$('[data-cancel-edit]')?.addEventListener('click',()=>{editing='';render();});
 document.querySelectorAll('[data-archive]').forEach(b=>b.onclick=()=>act(()=>dispatch({type:'student.archive',studentId:b.dataset.archive})));
 bind('package-form',d=>dispatch({type:'package.add',...d,units:parseUnits(d.lessons),cents:parseMoney(d.amount),teacherRateCents:parseMoney(d.rate)}));
 document.querySelectorAll('[data-extend]').forEach(f=>f.onsubmit=e=>{e.preventDefault();act(()=>dispatch({type:'package.extend',packageId:f.dataset.extend,expiry:new FormData(f).get('expiry')}));});
 const pf=$('#package-form');pf?.elements.kind?.addEventListener('change',()=>{if(pf.elements.kind.value==='gift'){pf.elements.amount.value='0';pf.elements.rate.value='0';pf.elements.rateTeacher.value='';}});pf?.elements.rateTeacher?.addEventListener('change',()=>{const teacher=state.teachers.find(t=>t.id===pf.elements.rateTeacher.value);if(teacher)pf.elements.rate.value=money(teacher.rateCents);});
 bind('course-form',d=>dispatch({type:'course.save',...d,id:d.id||undefined}));
 bind('teacher-form',d=>dispatch({type:'teacher.save',...d,id:d.id||undefined,rateCents:parseMoney(d.rate)}));
 for(const [id,tableName] of [['course-form','courses'],['teacher-form','teachers'],['class-form','classes']]) {const f=$('#'+id);f?.elements.id?.addEventListener('change',()=>{const r=state[tableName].find(x=>x.id===f.elements.id.value);if(!r)return;f.elements.name.value=r.name;if(tableName==='teachers')f.elements.rate.value=money(r.rateCents);if(tableName==='classes'){f.elements.courseId.value=r.courseId;f.elements.teacherId.value=r.teacherId;for(const option of f.elements.studentIds.options)option.selected=r.studentIds.includes(option.value);}});}
 bind('class-form',(d,f)=>dispatch({type:'class.save',...d,id:d.id||undefined,studentIds:[...f.elements.studentIds.selectedOptions].map(o=>o.value)}));
 bind('schedule-form',(d,f)=>dispatch({type:'schedule',...d,units:parseUnits(d.lessons),weekdays:[...f.elements.weekdays.selectedOptions].map(o=>Number(o.value))}));
 document.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=()=>act(()=>dispatch({type:'lesson.cancel',lessonId:b.dataset.cancel})));
 document.querySelectorAll('[data-complete]').forEach(f=>f.onsubmit=e=>{e.preventDefault();act(()=>dispatch({type:'lesson.complete',lessonId:f.dataset.complete,attendance:Object.fromEntries(new FormData(f))}));});
 bind('period-form',d=>{summarize(state,d.start,d.end,d.teacherId);period=d;render();});
 bind('refund-form',async d=>{
   const command={type:'refund',...d,units:parseUnits(d.lessons)},quote=refundQuote(state,command);
   const lines=[`学员：${quote.studentName}`,`课程：${quote.courseName}`,`退还：${units(quote.units)} 课时`,...quote.allocations.map(a=>`${a.packageId}：${units(a.units)}课时 / ¥${money(a.cents)}`),`退款合计：¥${money(quote.cents)}`, '确认后将记入不可修改的退款账本。'];
   if(!window.confirm(lines.join('\n')))return;
   await dispatch({...command,expectedQuoteFingerprint:quote.fingerprint});
 });
 bind('product-form',d=>dispatch({type:'product.sell',...d,cents:parseMoney(d.amount),teacherCents:parseMoney(d.earned)}));
 bind('settings-form',d=>dispatch({type:'settings.save',...d}));bind('holiday-form',d=>dispatch({type:'holiday.save',...d}));
 document.querySelectorAll('[data-remove-holiday]').forEach(b=>b.onclick=()=>act(()=>dispatch({type:'holiday.save',date:b.dataset.removeHoliday,remove:true})));
 $('#backup')?.addEventListener('click',()=>act(async()=>exportFiles([{blob:new Blob([JSON.stringify(await store.backup(),null,2)],{type:'application/json'}),name:`课衡备份-${today()}.json`}],{title:'课衡账本备份'})));
 bind('restore-form',async(d,f)=>{const file=f.elements.file.files[0];await dispatch({type:'restore',backup:await file.text(),confirmed:d.confirmed==='on',restoreSource:file.name});});
 const reportForm=$('#report-form');reportForm?.elements.studentId.addEventListener('change',()=>{invalidateReport();$('#report-preview').replaceChildren();$('#report-actions').replaceChildren();reportForm.querySelector('button').disabled=false;});
 bind('report-form',async(d,f)=>{
   invalidateReport();const token=reportGeneration,projection=studentReport(state,d.studentId);
   const pages=await renderReport(projection);
   const current=await store.isCurrent();
   if(!current||token!==reportGeneration||!f.isConnected||f.elements.studentId.value!==d.studentId){pages.forEach(p=>URL.revokeObjectURL(p.url));return;}
   reportPages=pages;
   $('#report-preview').innerHTML=pages.map((p,i)=>`<figure><img src="${esc(p.url)}" alt="${esc(projection.studentName)}学习报告"><figcaption><button class="secondary" data-export-page="${i}">下载 ${esc(p.name)}</button></figcaption></figure>`).join('');
   $('#report-actions').innerHTML='<button id="share-report">系统分享图片</button>';$('#share-report').onclick=()=>act(()=>shareReport(pages));
   document.querySelectorAll('[data-export-page]').forEach(b=>b.onclick=()=>act(()=>exportFiles([pages[Number(b.dataset.exportPage)]],{title:'学习报告'})));
 });
 $('#demo')?.addEventListener('click',()=>act(seed));
}
async function act(action){try{await action();}catch(error){notice(error.message,true);}}
async function seed(){await store.dispatch({type:'demo.initialize',date:today()});await refresh();notice('已初始化虚构演示；可前往班级与排课完成签到');}
function connectionStatus(){const resource=cacheStatus==='native'?'原生本地资源就绪':cacheStatus==='ready'?'离线资源已缓存':cacheStatus==='failed'?'离线资源缓存失败，重开需联网':'离线资源准备中';$('#connection').textContent=`${navigator.onLine?'本机存储':'离线 · 本机存储'} · ${resource}`;}
async function prepareOffline(){
  if(globalThis.Capacitor?.isNativePlatform?.()){cacheStatus='native';connectionStatus();return;}
  connectionStatus();
  try{
    if(!('serviceWorker' in navigator))throw new Error('此浏览器不支持离线缓存');
    const registration=await navigator.serviceWorker.register('./sw.js');
    if(!registration.active){const worker=registration.installing||registration.waiting;if(!worker)throw new Error('离线资源未安装');await new Promise((resolve,reject)=>{const check=()=>{if(worker.state==='activated')resolve();else if(worker.state==='redundant')reject(new Error('离线资源安装失败'));};worker.addEventListener('statechange',check);check();});}
    await navigator.serviceWorker.ready;cacheStatus='ready';
  }catch{cacheStatus='failed';}connectionStatus();
}
window.addEventListener('hashchange',()=>{notice('');render();});
window.addEventListener('online',connectionStatus);window.addEventListener('offline',connectionStatus);
try{store=await openStore();store.subscribe(({external,restored})=>{if(external){$('#updates').hidden=false;if(restored){invalidateReport();$('#report-preview')?.replaceChildren();$('#report-actions')?.replaceChildren();}}});$('#refresh-data').onclick=()=>act(async()=>{notice('正在加载最新账本…');await refresh();notice('已加载最新账本');});await refresh();void prepareOffline();}catch(error){notice('无法打开本机数据：'+error.message,true);$('#app').textContent='请允许浏览器存储后重新加载。已有数据不会自动清空。';}
