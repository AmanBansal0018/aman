const test = require('node:test');
const assert = require('node:assert/strict');
const { DocSyncGraftcode } = require('../graftcode/receiver');

test('Graftcode Receiver advertises its public DocSync methods', () => {
  const result = DocSyncGraftcode.getCapabilities();
  assert.equal(result.integration, 'Graftcode Receiver');
  assert.ok(result.methods.includes('analyzeDocumentation'));
  assert.ok(result.methods.includes('analyzeRepository'));
});

test('Graftcode Receiver runs the existing documentation drift analysis', () => {
  const oldSource = 'function createUser(name, email) { return { name, email }; }';
  const newSource = 'function registerUser(name, email) { return { name, email }; }';
  const documentation = [{ filename: 'README.md', content: 'Use createUser(name, email) to create an account.' }];
  const result = DocSyncGraftcode.analyzeDocumentation(oldSource, newSource, documentation);
  assert.equal(result.success, true);
  assert.equal(result.summary.totalChanges, 2);
  assert.equal(result.summary.issuesFound, 1);
  assert.equal(result.findings[0].suggestedSentence, 'Use registerUser(name, email) to create an account.');
});

test('Graftcode Receiver validates malformed analysis input', () => {
  assert.throws(() => DocSyncGraftcode.analyzeDocumentation('', '', []), /documentation must be a non-empty array/);
});
