#!/usr/bin/env node
// Replays DocSync against recent commit transitions. This is a historical smoke test, not a full PR benchmark.
const {execFileSync}=require('node:child_process');
const {analyzeCode}=require('../backend/services/codeAnalyzer');
const {mapDocumentation}=require('../backend/services/docMapper');
const {detectDrift}=require('../backend/services/driftDetector');
const {generateSuggestions}=require('../backend/services/suggestionGenerator');
const exec=(args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:30*1024*1024}).trim();
const limit=Math.max(2,Number(process.argv[2]||20));
const commits=exec(['rev-list','--max-count='+limit,'--reverse','HEAD']).split('\n').filter(Boolean);
const codeExt=/\.(js|jsx|ts|tsx|mjs|cjs|py|java|cpp|c|cs|go|rb|php|swift|kt)$/i, docsExt=/\.(md|mdx|rst|txt)$/i;
function read(ref,path){try{return exec(['show',`${ref}:${path}`]);}catch{return '';}}
const reports=[];
for(let i=1;i<commits.length;i++){
 const base=commits[i-1],head=commits[i];let changed=[];
 try{changed=exec(['diff','--name-only',`${base}...${head}`]).split('\n').filter(Boolean);}catch{continue;}
 const docs=exec(['ls-tree','-r','--name-only',head]).split('\n').filter(p=>docsExt.test(p)).slice(0,250).map(filename=>({filename,content:read(head,filename)}));
 let changes=[];for(const file of changed.filter(p=>codeExt.test(p)))changes.push(...analyzeCode(read(base,file),read(head,file)).map(c=>({...c,file})));
 const findings=generateSuggestions(detectDrift(changes,mapDocumentation(changes,docs)));
 reports.push({commit:head,changedFiles:changed.length,codeChanges:changes.length,findings:findings.length,outdated:findings.filter(f=>f.status==='outdated').length,review:findings.filter(f=>f.status==='needs_review').length});
}
const summary={commitsTested:reports.length,totals:{changes:reports.reduce((s,r)=>s+r.codeChanges,0),findings:reports.reduce((s,r)=>s+r.findings,0),outdated:reports.reduce((s,r)=>s+r.outdated,0),review:reports.reduce((s,r)=>s+r.review,0),falseAlarmReviewProxy:reports.reduce((s,r)=>s+r.review,0)},results:reports};
require('fs').writeFileSync('docsync-history-report.json',JSON.stringify(summary,null,2));
console.log(JSON.stringify(summary,null,2));console.log('History replay report saved to docsync-history-report.json');
