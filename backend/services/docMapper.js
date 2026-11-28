const { splitIntoSentences } = require("../utils/textUtils");
function termsFor(change) {
  const terms=[change.symbol,change.oldName,change.newName,change.name].filter(Boolean).map(String);
  for (const p of [...(change.oldParams||[]),...(change.newParams||[])]) terms.push(p);
  for (const v of [change.oldValue,change.newValue]) if (v!=null) terms.push(String(v).replace(/^['"`]|['"`]$/g,""));
  return [...new Set(terms.filter(t=>t.length>=2))];
}
function mapDocumentation(changes, documentation) {
  const mappings=[];
  for (const change of changes) for (const doc of documentation) for (const sentence of splitIntoSentences(doc.content)) {
    const terms=termsFor(change), lower=sentence.text.toLowerCase();
    const matchedTerms=terms.filter(term=>lower.includes(term.toLowerCase()));
    // A sentence is mapped only with a direct symbol/value/parameter anchor; broad generic words are excluded.
    if (matchedTerms.length) mappings.push({change,filename:doc.filename,sentence:sentence.text,line:sentence.line,matchedTerms,docUrl:doc.url||null,codeUrl:doc.codeUrl||null});
  }
  return mappings;
}
module.exports={mapDocumentation,termsFor};
