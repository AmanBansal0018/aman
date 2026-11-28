// Lightweight multi-language change analyzer (heuristic; no full AST dependency).
function extractFunctions(source) {
  const out = [];
  const patterns = [
    /function\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)\s*\{([\s\S]*?)\}/g,
    /(?:async\s+)?([A-Za-z_$][\w$]*)\s*\(([^)]*)\)\s*\{([\s\S]*?)\}/g,
    /^\s*def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*:\s*([\s\S]*?)(?=^\s*def\s|\s*$)/gm
  ];
  // JavaScript function declarations and common Python def declarations.
  let m;
  const js = patterns[0];
  while ((m = js.exec(source))) out.push({ language: "javascript", name:m[1], params:normalizeParams(m[2]), body:normalizeBody(m[3]) });
  const py = patterns[2];
  while ((m = py.exec(source))) out.push({ language:"python", name:m[1], params:normalizeParams(m[2]), body:normalizeBody(m[3]) });
  // Common arrow functions assigned to const/let/var.
  const arrow = /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\(([^)]*)\)\s*=>\s*\{([\s\S]*?)\}/g;
  while ((m = arrow.exec(source))) out.push({ language:"javascript", name:m[1], params:normalizeParams(m[2]), body:normalizeBody(m[3]) });
  return out;
}
function normalizeParams(raw) { return raw.split(",").map(p=>p.trim()).filter(Boolean).map(p=>p.replace(/\s*=\s*.+$/, "").replace(/^\*{1,2}/, "")); }
function normalizeBody(raw) { return raw.replace(/\s+/g, " ").trim(); }
function extractAssignments(source) {
  const out = [], re = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*([^;\n]+)\s*;?/g;
  let m; while ((m = re.exec(source))) out.push({ name:m[1], value:m[2].trim().replace(/;$/, "") });
  // Python uppercase constants and simple assignments.
  const py = /^\s*([A-Z][A-Z0-9_]*)\s*=\s*([^#\n]+)\s*$/gm;
  while ((m = py.exec(source))) out.push({ name:m[1], value:m[2].trim() });
  return out;
}
function analyzeCode(oldSource, newSource) {
  const changes = [], oldFns=extractFunctions(oldSource), newFns=extractFunctions(newSource);
  const oldByName=new Map(oldFns.map(f=>[f.name,f])), newByName=new Map(newFns.map(f=>[f.name,f]));
  for (const oldFn of oldFns) {
    const updated = newByName.get(oldFn.name);
    if (!updated) {
      const candidates = newFns.filter(n=>!oldByName.has(n.name)&&JSON.stringify(n.params)===JSON.stringify(oldFn.params)&&n.body===oldFn.body);
      if (candidates.length===1) changes.push({type:"function_renamed",symbol:oldFn.name,oldName:oldFn.name,newName:candidates[0].name,oldParams:oldFn.params,newParams:candidates[0].params,confidence:"high",evidence:"Matching body and parameters; function name changed."});
      else changes.push({type:"function_removed",symbol:oldFn.name,oldName:oldFn.name,oldParams:oldFn.params,confidence:"medium",evidence:"Function not found in updated source."});
    } else if (JSON.stringify(oldFn.params)!==JSON.stringify(updated.params)) {
      changes.push({type:"signature_changed",symbol:oldFn.name,name:oldFn.name,oldParams:oldFn.params,newParams:updated.params,confidence:"high",evidence:"Function parameters changed."});
    }
  }
  for (const fn of newFns) if (!oldByName.has(fn.name)) changes.push({type:"function_added",symbol:fn.name,newName:fn.name,newParams:fn.params,confidence:"medium",evidence:"New function detected."});
  const oldVars=new Map(extractAssignments(oldSource).map(x=>[x.name,x.value])), newVars=new Map(extractAssignments(newSource).map(x=>[x.name,x.value]));
  for (const [name,oldValue] of oldVars) {
    if (newVars.has(name)&&newVars.get(name)!==oldValue) changes.push({type:"configuration_changed",symbol:name,name,oldValue,newValue:newVars.get(name),confidence:"high",evidence:"Assigned value changed."});
    else if (!newVars.has(name)) changes.push({type:"configuration_removed",symbol:name,name,oldValue,confidence:"medium",evidence:"Assignment no longer detected."});
  }
  for (const [name,newValue] of newVars) if (!oldVars.has(name)) changes.push({type:"configuration_added",symbol:name,name,newValue,confidence:"medium",evidence:"New assignment detected."});
  return changes;
}
module.exports={analyzeCode,extractFunctions,extractAssignments};
