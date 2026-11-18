import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {root} from './build.mjs';
const files=['project-context.md','_bmad-output/planning-artifacts/PRD.md','_bmad-output/planning-artifacts/architecture.md','_bmad-output/planning-artifacts/epics.md','_bmad-output/implementation-artifacts/spec-offline-ledger.md'];
const content=await Promise.all(files.map(file=>readFile(path.join(root,file),'utf8')));
const mappings=[['FR-01','S1.1','student.save'],['FR-02','S1.2','teacher.save'],['FR-03','S1.3','package.add'],['FR-04','S2.1','class.save'],['FR-05','S2.2',"case 'schedule'"],['FR-06','S2.3','lesson.complete'],['FR-07','S2.4','teacherRateCents'],['FR-08','S3.1',"case 'refund'"],['FR-09','S1.4','package.extend'],['FR-10','S3.2','product.sell'],['FR-11','S3.3','function summarize'],['FR-12','S3.4','function reminders'],['FR-13','S4.1','function studentReport'],['FR-14','S4.2',"case 'restore'"],['FR-15','S4.3','settings.save']];
const domain=await readFile(path.join(root,'src/domain.mjs'),'utf8');
for(const [fr,story,symbol] of mappings){if(!content[1].includes(fr)||!content[3].includes(`### Story ${story.slice(1)}:`)||!domain.includes(symbol==="case 'restore'"?"command.type==='restore'":symbol))throw new Error(`Traceability missing: ${fr} → ${story} → ${symbol}`);}
for(let i=1;i<=7;i++)if(!content[2].includes(`ADR-${String(i).padStart(3,'0')}`))throw new Error('ADR missing');
for(const file of ['tests/domain.test.mjs','tests/browser.spec.mjs','src/store.mjs','src/report.mjs'])await readFile(path.join(root,file));
if(!content[1].includes('FR-16')||!content[3].includes('backlog'))throw new Error('Deferred makeup scope missing');
console.log('15 requirements → 15 stories → implementation symbols; 7 ADRs; unit/browser test files present. FR-16 remains backlog. This is a structural check, not human acceptance.');
