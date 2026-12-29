import test from 'node:test';
import assert from 'node:assert/strict';
import { runAgent, replaySample } from '../lib/agent.js';
import { SAMPLE_DOCS, SAMPLE_FACTS } from '../lib/sample.js';

// Stands in for the model: returns each scripted turn and keeps what it was sent.
function scripted(turns) {
  const sent = [];
  let n = 0;
  return { sent, beta: { messages: { create: async (p) => {
    sent.push(structuredClone(p));
    const calls = turns[n++];
    return calls ? { stop_reason: 'tool_use', content: calls.map(([name, input], i) => ({ type: 'tool_use', id: `t${n}_${i}`, name, input })) } : { stop_reason: 'end_turn', content: [] };
  } } } };
}
const all = SAMPLE_FACTS.map((f) => ({ ...f, document: f.document + 1 }));
const go = async (turns, input = {}) => {
  const events = []; const client = scripted(turns);
  await runAgent({ docs: SAMPLE_DOCS, lang: 'en', ...input }, (e) => events.push(e), client);
  return { events, client, last: events.at(-1) };
};
const lastResult = (client, i) => JSON.parse(client.sent[i].messages.at(-1).content[0].content);

test('reads, runs the rules, then asks the one missing question', async () => {
  const { last } = await go([[['record_facts', { facts: all }]], [['run_rules', {}]], [['ask_person', { field: 'role_type', question: 'Did you manage people?', why: 'It changes the law.' }]]]);
  assert.equal(last.type, 'question');
  assert.equal(last.question, 'Did you manage people?');
  assert.equal(last.options.length, 3);
});
test('an answer carries on to a letter', async () => {
  const first = await go([[['record_facts', { facts: all }]], [['ask_person', { field: 'role_type', question: 'q', why: 'w' }]]]);
  const { last } = await go([[['write_letter', { letter: 'Subject: Dues\nPlease pay ₹2,10,646.' }]]], { facts: first.last.facts, answers: [{ field: 'role_type', value: 'worker' }] });
  assert.equal(last.type, 'result');
  assert.equal(last.result.totals.gap, 210646);
});
test('invented quotes are refused', async () => {
  const { client, events } = await go([[['record_facts', { facts: [{ field: 'monthly_gross', value: '90000', document: 2, quote: 'Gross earnings 90,000' }] }]]]);
  assert.match(lastResult(client, 1).problems[0], /not in/);
  assert.equal(events.some((e) => e.type === 'fact'), false);
});
test('letters with invented amounts are sent back', async () => {
  const { client, last } = await go([[['record_facts', { facts: all }]], [['write_letter', { letter: 'Pay ₹5,00,000' }]]], { answers: [{ field: 'role_type', value: 'worker' }] });
  assert.match(lastResult(client, 2).error, /₹5,00,000/);
  assert.equal(last.type, 'result'); // falls back to the plain letter
  assert.match(last.letter, /₹2,10,646/);
});
test('the person’s answer beats a document', async () => {
  const { last } = await go([[['record_facts', { facts: [...all, { field: 'role_type', value: 'manager', document: 1, quote: 'Senior Customer Support Associate' }] }]]], { answers: [{ field: 'role_type', value: 'worker' }] });
  assert.equal(last.facts.find((f) => f.field === 'role_type').value, 'worker');
});
test('a silent model still leads to a question', async () => assert.equal((await go([])).last.field, 'exit_type'));
test('the sample replay works in both languages', () => {
  for (const lang of ['en', 'hi']) {
    const a = []; replaySample({ lang }, (e) => a.push(e));
    assert.equal(a.at(-1).field, 'role_type');
    const b = []; replaySample({ lang, answers: [{ field: 'role_type', value: 'worker' }] }, (e) => b.push(e));
    assert.equal(b.at(-1).result.totals.gap, 210646);
  }
});
