import { rupees, LAWS } from './rules.js';

const NAMES = {
  salary: 'Unpaid salary', notice: 'Notice pay', gratuity: 'Gratuity', retrenchment: 'Retrenchment compensation',
  leave: 'Unused leave', deducted_notice: 'Refund of the notice deduction', deducted_bond: 'Refund of the bond or bonus deduction',
};

const longDate = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** The letter used when the agent has not written one. */
export function plainLetter(facts, result) {
  const lines = result.items.filter((i) => i.gap > 0).map((i, n) => `${n + 1}. ${NAMES[i.id]}: ${rupees(i.gap)}\n   Basis: ${LAWS[i.law].label === 'Your employment contract' ? 'my employment contract' : LAWS[i.law].label}. ${i.working}.`);
  return `Subject: Unpaid dues in my full and final settlement

To the HR team${facts.employer_name ? `, ${facts.employer_name}` : ''},

My last working day was ${longDate(facts.last_working_day)}. I have checked my settlement against my contract, payslip and the labour codes. ${rupees(result.totals.gap)} appears to be unpaid:

${lines.join('\n\n')}

Wages were due within two working days of my last working day. Gratuity is due within 30 days.

Please pay the amount above, or reply in writing with your calculation for each item. If this is not settled, I may file a claim with the labour authority.

Regards,
${facts.employee_name ?? ''}`.trim();
}

/** Every rupee amount in a letter must be one the rules or the documents produced. */
export function unknownAmounts(text, facts, result) {
  const allowed = new Set();
  const allow = (n) => typeof n === 'number' && allowed.add(Math.abs(Math.round(n)));
  Object.values(facts).forEach(allow);
  Object.values(result.totals).forEach(allow);
  for (const i of result.items) {
    [i.expected, i.offered, i.gap].forEach(allow);
    for (const m of i.working.matchAll(/₹\s?([\d,]+)/g)) allow(Number(m[1].replaceAll(',', '')));
  }
  const found = [...text.matchAll(/(?:₹|\bRs\.?|\bINR)\s*([\d,]+(?:\.\d+)?)\s*(lakhs?|crores?|k\b)?/gi)];
  return found
    .filter((m) => m[2] || !allowed.has(Math.round(Number(m[1].replaceAll(',', '')))))
    .map((m) => m[0].trim());
}
