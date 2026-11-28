#!/usr/bin/env node
const {execFileSync}=require('node:child_process');
const {analyzeCode}=require('../backend/services/codeAnalyzer');
const {mapDocumentation}=require('../backend/services/docMapper');
const {detectDrift}=require('../backend/services/driftDetector');
const {generateSuggestions}=require('../backend/services/suggestionGenerator');
const exec=(args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:30*1024*1024}).trim();
const base=process.env.DOCSYNC_BASE||process.argv[2]||'origin/main';
const head=process.env.DOCSYNC_HEAD||process.argv[3]||'HEAD';
const codeExt=/\.(js|jsx|ts|tsx|mjs|cjs|py|java|cpp|c|cs|go|rb|php|swift|kt)$/i;
const docsExt=/\.(md|mdx|rst|txt)$/i;
function readAt(ref,path){try{return exec(['show',`${ref}:${path}`]);}catch{return '';}}
function permalink(ref,path){let remote="";try{remote=exec(["config","--get","remote.origin.url"]).replace(/\.git$/,"");}catch{return null;}if(!remote)return null;return `${remote}/blob/${ref}/${path}`;}
const changed=exec(['diff','--name-only',`${base}...${head}`]).split('\n').filter(Boolean);
const docs=exec(['ls-tree','-r','--name-only',head]).split('\n').filter(p=>docsExt.test(p)&&!p.startsWith('node_modules/')).slice(0,250).map(filename=>({filename,content:readAt(head,filename),url:permalink(head,filename)}));
const changes=[];
for(const filename of changed.filter(p=>codeExt.test(p))){const old=readAt(base,filename),updated=readAt(head,filename);if(!old&&!updated)continue;
 for(const c of analyzeCode(old,updated)){c.file=filename;const codeLines=updated.split(/\r?\n/);const anchor=c.newName||c.name||c.symbol;const idx=codeLines.findIndex(line=>anchor&&line.includes(String(anchor)));c.codeLine=idx>=0?idx+1:null;const baseUrl=permalink(head,filename);c.codeUrl=baseUrl&&c.codeLine?`${baseUrl}#L${c.codeLine}`:baseUrl;changes.push(c);}}
const mapped=mapDocumentation(changes,docs);
const findings=generateSuggestions(detectDrift(changes,mapped));
console.log(`DocSync: ${changed.length} changed files; ${changes.length} code changes; ${findings.length} documentation finding(s).`);
for(const f of findings){const severity=f.status==='outdated'?'high':'review';const line=f.line||1;const file=f.filename;const msg=`${f.status}: ${f.explanation}${f.codeUrl?` Code: ${f.codeUrl}`:''}`;
 console.log(`::warning file=${file},line=${line},title=DocSync ${severity}::${msg.replace(/\n/g,' ')}`);
}
const out={base,head,changedFiles:changed,codeChanges:changes,findings};require('fs').writeFileSync('docsync-pr-report.json',JSON.stringify(out,null,2));
console.log(`Report written to docsync-pr-report.json. Findings are warnings only; this check does not fail the PR by default.`);
