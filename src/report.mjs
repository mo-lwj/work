import {exportFiles} from './files.mjs';
// This module receives only the allow-listed single-student projection.
const exactKeys=(value,keys)=>value&&Object.keys(value).sort().join('|')===[...keys].sort().join('|');
function validateProjection(p) {
  if(!exactKeys(p,['institution','studentName','generatedAt','balances','attendance'])||!Array.isArray(p.balances)||!Array.isArray(p.attendance)||p.balances.some(x=>!exactKeys(x,['course','units']))||p.attendance.some(x=>!exactKeys(x,['date','time','course','units']))) throw new Error('报告必须使用单人投影');
}
function wrap(ctx,value,x,y,width,lineHeight=32) {
  let line='';for(const character of String(value)) {if(ctx.measureText(line+character).width>width){ctx.fillText(line,x,y);y+=lineHeight;line='';}line+=character;}ctx.fillText(line,x,y);return y+lineHeight;
}
export async function renderReport(projection) {
  validateProjection(projection);
  const lines=[...projection.balances.map(b=>`课程余额 · ${b.course}：${b.units/2} 课时`),'已到课记录',...projection.attendance.map(r=>`${r.date} ${r.time} · ${r.course} · ${r.units/2} 课时`)];
  if(!projection.attendance.length) lines.push('暂无已到课记录');
  // Wrap before pagination; even long course/student names never clip or leak off-page.
  const measure=document.createElement('canvas').getContext('2d');measure.font='24px sans-serif';
  const wrapped=[];for(const value of lines){let part='';for(const ch of value){if(measure.measureText(part+ch).width>680){wrapped.push(part);part='';}part+=ch;}wrapped.push(part);}
  const template=document.createElement('canvas');template.width=800;template.height=1200;const header=template.getContext('2d');header.fillStyle='#fff';header.fillRect(0,0,800,1200);header.fillStyle='#183a39';header.font='bold 30px sans-serif';
  let y=wrap(header,projection.institution,60,65,680,36);header.font='bold 28px sans-serif';y=wrap(header,`${projection.studentName} · 学习报告`,60,y+16,680,34);
  const headerEnd=y+28;
  const capacity=Math.max(1,Math.floor((1110-headerEnd)/36));const actualCount=Math.max(1,Math.ceil(wrapped.length/capacity));
  const result=[];
  for(let i=0;i<actualCount;i++) {
    const canvas=template.cloneNode();canvas.width=800;canvas.height=1200;const ctx=canvas.getContext('2d');ctx.drawImage(template,0,0);ctx.font='24px sans-serif';ctx.fillStyle='#183a39';
    wrapped.slice(i*capacity,(i+1)*capacity).forEach((line,n)=>ctx.fillText(line,60,headerEnd+n*36));
    ctx.font='18px sans-serif';ctx.fillStyle='#627270';ctx.fillText(`生成：${new Date(projection.generatedAt).toLocaleString('zh-CN')}`,60,1150);ctx.fillText(`${i+1} / ${actualCount}`,680,1150);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));result.push({blob,url:URL.createObjectURL(blob),name:`学习报告-${i+1}.png`});
  }
  return result;
}
export async function shareReport(pages) {
  const {Capacitor}=await import('@capacitor/core');
  if(Capacitor.isNativePlatform()) {
    await exportFiles(pages,{title:'学习报告'});return;
  }
  const files=pages.map(p=>new File([p.blob],p.name,{type:'image/png'}));
  if(navigator.canShare?.({files})) {await navigator.share({files,title:'学习报告'});return;}
  throw new Error('此浏览器不支持系统图片分享，请点击各页下载后发送');
}
