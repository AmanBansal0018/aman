const test=require('node:test');const assert=require('node:assert/strict');
const {analyzeCode,extractFunctions}=require('../backend/services/codeAnalyzer');
const {mapDocumentation}=require('../backend/services/docMapper');
const {detectDrift}=require('../backend/services/driftDetector');

test('detects function rename and changed configuration',()=>{
 const old=`function createUser(name, email) { return {name,email}; }\nconst timeout = 30;`;
 const updated=`function registerUser(name, email) { return {name,email}; }\nconst timeout = 60;`;
 const changes=analyzeCode(old,updated);
 assert.ok(changes.some(c=>c.type==='function_renamed'&&c.oldName==='createUser'&&c.newName==='registerUser'));
 assert.ok(changes.some(c=>c.type==='configuration_changed'&&c.name==='timeout'&&c.oldValue==='30'&&c.newValue==='60'));
 const docs=[{filename:'README.md',content:'Call createUser(name, email) to create an account.\nThe default timeout is 30 seconds.'}];
 const mapped=mapDocumentation(changes,docs);const findings=detectDrift(changes,mapped);
 assert.ok(findings.some(f=>f.status==='outdated'&&f.type==='function_renamed'));
 assert.ok(findings.some(f=>f.status==='outdated'&&f.type==='configuration_changed'));
});
test('detects signature changes',()=>{
 const changes=analyzeCode('function login(user) { return user; }','function login(user, otp) { return user; }');
 assert.ok(changes.some(c=>c.type==='signature_changed'&&c.oldParams.includes('user')&&c.newParams.includes('otp')));
});
test('detects new and removed config assignments',()=>{
 const changes=analyzeCode('const oldFlag = true;','const newFlag = false;');
 assert.ok(changes.some(c=>c.type==='configuration_removed'&&c.name==='oldFlag'));
 assert.ok(changes.some(c=>c.type==='configuration_added'&&c.name==='newFlag'));
});
