function detectDrift(_changes,mappings) {
  const findings=[];
  for (const m of mappings) {
    const c=m.change, text=m.sentence.toLowerCase(); let status="needs_review", explanation="This documentation mentions an element related to a code change. Review whether its description remains accurate.", oldEvidence="",newEvidence="";
    if (c.type==="function_renamed" && text.includes(c.oldName.toLowerCase())&&!text.includes(c.newName.toLowerCase())) { status="outdated"; explanation=`Documentation refers to ${c.oldName}, but updated code declares ${c.newName}.`; oldEvidence=`Old name: ${c.oldName}`; newEvidence=`New name: ${c.newName}`; }
    else if (c.type==="configuration_changed" && text.includes(String(c.oldValue).toLowerCase())&&!text.includes(String(c.newValue).toLowerCase())) { status="outdated"; explanation=`Documentation says ${c.oldValue}; updated code assigns ${c.newValue} to ${c.name}.`; oldEvidence=`Old value: ${c.oldValue}`; newEvidence=`New value: ${c.newValue}`; }
    else if (c.type==="signature_changed") { const oldP=(c.oldParams||[]).join(", "), newP=(c.newParams||[]).join(", "); if (oldP&&text.includes(oldP.toLowerCase())&&!text.includes(newP.toLowerCase())) { status="outdated"; explanation=`Documented signature ${oldP} differs from updated signature ${newP}.`; } oldEvidence=`Old parameters: ${oldP||"none"}`; newEvidence=`Updated parameters: ${newP||"none"}`; }
    else if (c.type==="function_removed"||c.type==="configuration_removed") { explanation="The referenced code element was removed or is no longer detected. Confirm whether the documentation should be removed or rewritten."; oldEvidence=`Old element: ${c.symbol}`; newEvidence="No matching element detected in updated code."; }
    else if (c.type==="configuration_added" && text.includes(c.name.toLowerCase())) { status="needs_review"; explanation=`Documentation mentions ${c.name}; a new configuration assignment was added. Check whether its description or default needs documenting.`; newEvidence=`New value: ${c.newValue}`; }
    else if (c.type==="function_added" && text.includes(c.symbol.toLowerCase())) { status="needs_review"; explanation=`A new function ${c.symbol} is present and mentioned in documentation. Verify the description is complete.`; newEvidence="New function detected."; }
    findings.push({type:c.type,status,severity:status==="outdated"?"high":"medium",symbol:c.symbol,filename:m.filename,line:m.line,oldSentence:m.sentence,explanation,oldEvidence,newEvidence,change:c,docUrl:m.docUrl||null,codeUrl:m.codeUrl||null,matchedTerms:m.matchedTerms||[]});
  }
  return findings;
}
module.exports={detectDrift};
