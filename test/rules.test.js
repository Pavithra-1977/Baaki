import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate, service, addWorkingDays, payBetween } from '../lib/rules.js';
import { parseDate, readValue } from '../lib/facts.js';
import { plainLetter, unknownAmounts } from '../lib/letter.js';
import { SAMPLE_FACTS } from '../lib/sample.js';

const facts = Object.fromEntries(SAMPLE_FACTS.map((x) => [x.field, readValue(x.field, x.value).value]));
const full = { ...facts, role_type: 'worker' };
const item = (r, id) => r.items.find((i) => i.id === id);
const d = parseDate;

test('sample case adds up', () => {
  const r = calculate(full);
  assert.equal(r.ready, true);
  assert.deepEqual(Object.fromEntries(r.items.map((i) => [i.id, i.expected])),
    { salary: 24387, notice: 84000, gratuity: 72692, retrenchment: 63000, leave: 7108, deducted_notice: 0 });
  assert.equal(r.totals.offered, 40541);
  assert.equal(r.totals.expected, 251187);
  assert.equal(r.totals.gap, 210646);
  assert.equal(r.totals.firm + r.totals.likely, r.totals.gap);
  assert.equal(r.deadlines.wages, '2026-12-22');
});
test('asks for the role before finishing', () => assert.deepEqual(calculate(facts).missing, ['role_type']));
test('managers get no retrenchment compensation', () => assert.equal(item(calculate({ ...full, role_type: 'manager' }), 'retrenchment').expected, 0));
test('higher-paid supervisors are not workers', () => assert.equal(item(calculate({ ...full, role_type: 'supervisor' }), 'retrenchment').status, 'none'));
test('resignation gives no notice pay or retrenchment', () => {
  const r = calculate({ ...full, exit_type: 'resigned' });
  assert.equal(item(r, 'notice').expected, 0);
  assert.equal(item(r, 'retrenchment'), undefined);
});
test('a worker gets at least 30 days notice', () => assert.equal(item(calculate({ ...full, notice_days_contract: 15 }), 'notice').expected, 42000));
test('gratuity boundary is five years', () => {
  assert.equal(item(calculate({ ...full, joined_on: '2021-12-19' }), 'gratuity').status, 'likely');
  assert.equal(item(calculate({ ...full, joined_on: '2021-12-20' }), 'gratuity').status, 'check');
  assert.equal(item(calculate({ ...full, joined_on: '2023-01-10' }), 'gratuity').status, 'none');
});
test('uncertain gratuity stays out of the total', () => {
  const r = calculate({ ...full, joined_on: '2022-01-10', offered_gratuity: undefined });
  assert.equal(item(r, 'gratuity').gap, 0);
});
test('gratuity is capped', () => assert.equal(item(calculate({ ...full, monthly_gross: 1400000, monthly_basic: 700000 }), 'gratuity').expected, 2000000));
test('service rounds up only past six months', () => {
  assert.equal(service(d('2020-01-01'), d('2026-06-30')).counted, 6);
  assert.equal(service(d('2020-01-01'), d('2026-07-01')).counted, 7);
});
test('working days skip the weekend', () => assert.equal(addWorkingDays(d('2026-12-18'), 2).toISOString().slice(0, 10), '2026-12-22'));
test('salary can span months', () => assert.deepEqual(payBetween(d('2026-11-16'), d('2026-12-31'), 30000), { total: 45000, days: 46 }));
test('bad values are refused', () => {
  assert.ok(readValue('joined_on', '2026-02-30').error);
  assert.ok(readValue('monthly_gross', 'lots').error);
  assert.ok(readValue('constructor', 'x').error);
  assert.equal(readValue('monthly_gross', '₹42,000').value, 42000);
});
test('letters may only use calculated amounts', () => {
  const r = calculate(full);
  assert.deepEqual(unknownAmounts(plainLetter(full, r), full, r), []);
  assert.deepEqual(unknownAmounts('Pay me ₹9,99,999 and Rs 2 lakh', full, r), ['₹9,99,999', 'Rs 2 lakh']);
});
