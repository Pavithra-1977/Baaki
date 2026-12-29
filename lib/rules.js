// The money rules. No AI in this file: the same facts always give the same amounts.
import { parseDate } from './facts.js';

const DAY = 86400000;
const GRATUITY_CAP = 2000000;
const SUPERVISOR_LIMIT = 18000;

export const LAWS = {
  wages: { label: 'Code on Wages, 2019, section 17(2)', url: 'https://www.indiacode.nic.in/bitstream/123456789/15793/1/aA2019-29.pdf' },
  deductions: { label: 'Code on Wages, 2019, section 18', url: 'https://www.indiacode.nic.in/bitstream/123456789/15793/1/aA2019-29.pdf' },
  gratuity: { label: 'Code on Social Security, 2020, section 53', url: 'https://casaurabhkhatri.com/analysis/gratuity-new-labour-codes-calculation-fixed-term-employees/' },
  retrenchment: { label: 'Industrial Relations Code, 2020, section 70', url: 'https://www.taxmann.com/post/blog/lay-off-retrenchment-closure-industrial-relations-code' },
  contract: { label: 'Your employment contract', url: null },
};

const iso = (d) => d.toISOString().slice(0, 10);
export const rupees = (n) => (n < 0 ? '−₹' : '₹') + Math.abs(Math.round(n)).toLocaleString('en-IN');

export function service(joined, last) {
  const end = new Date(last.getTime() + DAY); // the last day worked counts
  let years = end.getUTCFullYear() - joined.getUTCFullYear();
  let months = end.getUTCMonth() - joined.getUTCMonth();
  let days = end.getUTCDate() - joined.getUTCDate();
  if (days < 0) {
    months -= 1;
    days += new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 0)).getUTCDate();
  }
  if (months < 0) { years -= 1; months += 12; }
  // More than six months of a part-year counts as a full year.
  const counted = years + (months > 6 || (months === 6 && days > 0) ? 1 : 0);
  return { years, months, days, counted };
}

/** Counts Monday to Friday. Public holidays can move the result. */
export function addWorkingDays(from, count) {
  let d = from;
  while (count > 0) {
    d = new Date(d.getTime() + DAY);
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) count -= 1;
  }
  return d;
}

/** Pay between two dates, month by month, using each month's real length. */
export function payBetween(from, to, monthly) {
  let total = 0;
  let days = 0;
  let cursor = from;
  while (cursor <= to) {
    const y = cursor.getUTCFullYear();
    const m = cursor.getUTCMonth();
    const monthEnd = new Date(Date.UTC(y, m + 1, 0));
    const stop = monthEnd < to ? monthEnd : to;
    const n = Math.round((stop - cursor) / DAY) + 1;
    total += (monthly * n) / monthEnd.getUTCDate();
    days += n;
    cursor = new Date(Date.UTC(y, m + 1, 1));
  }
  return { total: Math.round(total), days };
}

/**
 * status: firm   = follows directly from the documents
 *         likely = the rule applies, but part of it can be argued
 *         check  = may be owed; left out of the total
 *         none   = not owed on these facts
 */
export function calculate(f) {
  const missing = [];
  const need = (field) => {
    if (f[field] === undefined && !missing.includes(field)) missing.push(field);
    return f[field] !== undefined;
  };
  for (const field of ['exit_type', 'joined_on', 'last_working_day', 'monthly_gross', 'monthly_basic']) need(field);
  if (missing.length) return { ready: false, missing, items: [] };

  const joined = parseDate(f.joined_on);
  const last = parseDate(f.last_working_day);
  if (last < joined) return { ready: false, missing: [], problem: 'The last working day is before the joining date.', items: [] };
  if (f.monthly_basic > f.monthly_gross) return { ready: false, missing: [], problem: 'Basic pay is higher than total pay.', items: [] };

  const items = [];
  const add = (item) => items.push({ offered: 0, ...item, expected: Math.round(item.expected) });
  const time = service(joined, last);
  const ended = f.exit_type === 'employer_ended';
  // Allowances above half of total pay count as wages, so wages are never below half.
  const wages = Math.max(f.monthly_basic, f.monthly_gross / 2);
  const lifted = wages > f.monthly_basic;

  // Unpaid salary
  const monthStart = new Date(Date.UTC(last.getUTCFullYear(), last.getUTCMonth(), 1));
  let from = parseDate(f.unpaid_from) ?? (monthStart < joined ? joined : monthStart);
  if (from < joined) from = joined;
  const pay = payBetween(from, last, f.monthly_gross);
  add({
    id: 'salary', status: 'firm', law: 'wages', expected: pay.total, offered: f.offered_salary ?? 0,
    working: `${pay.days} days from ${iso(from)} to ${iso(last)}, at ${rupees(f.monthly_gross)} a month`,
    facts: ['monthly_gross', 'last_working_day', 'unpaid_from'],
    note: f.unpaid_from ? null : 'assumed_month_start',
  });

  // Who counts as a "worker" for retrenchment
  let worker = null;
  if (ended && time.years >= 1 && need('role_type')) {
    worker = f.role_type === 'worker' || (f.role_type === 'supervisor' && wages <= SUPERVISOR_LIMIT);
  }

  // Notice pay
  if (ended) {
    const known = need('notice_days_contract') & need('notice_days_given');
    if (known) {
      const statutory = worker ? 30 : 0;
      const required = Math.max(f.notice_days_contract, statutory);
      const short = Math.max(0, required - f.notice_days_given);
      const base = f.notice_pay_basis === 'basic' ? f.monthly_basic : f.monthly_gross;
      add({
        id: 'notice', status: short ? 'firm' : 'none', law: f.notice_days_contract >= statutory ? 'contract' : 'retrenchment',
        expected: (base / 30) * short, offered: f.offered_notice_pay ?? 0,
        working: `${required} days due, ${f.notice_days_given} given, so ${short} days at ${rupees(base)} a month`,
        facts: ['notice_days_contract', 'notice_days_given', 'notice_pay_basis'],
      });
    }
  } else {
    add({ id: 'notice', status: 'none', law: 'contract', expected: 0, offered: f.offered_notice_pay ?? 0, working: 'The employer owes notice pay only when it ends the job', facts: ['exit_type'] });
  }

  // Gratuity
  const amount = Math.min(GRATUITY_CAP, (wages / 26) * 15 * time.counted);
  const gratuity = {
    id: 'gratuity', law: 'gratuity', offered: f.offered_gratuity ?? 0,
    working: `${rupees(wages)} ÷ 26 × 15 days × ${time.counted} years`,
    facts: ['joined_on', 'last_working_day', 'monthly_basic', 'monthly_gross'],
    note: lifted ? 'half_rule' : null,
  };
  if (time.years >= 5) add({ ...gratuity, status: lifted || f.exit_type === 'misconduct' ? 'likely' : 'firm', expected: amount });
  else if (f.employment_type === 'fixed_term' && time.years >= 1) add({ ...gratuity, status: 'check', expected: amount, note: 'fixed_term' });
  else if (time.years === 4 && time.months >= 8) add({ ...gratuity, status: 'check', expected: amount, note: 'near_five' });
  else add({ ...gratuity, status: 'none', expected: 0, working: `${time.years} years and ${time.months} months of service; the usual minimum is 5 years`, note: null });

  // Retrenchment compensation
  if (worker !== null) {
    add({
      id: 'retrenchment', law: 'retrenchment', status: worker ? 'likely' : 'none', offered: f.offered_retrenchment ?? 0,
      expected: worker ? (wages / 30) * 15 * time.counted : 0,
      working: worker ? `${rupees(wages)} ÷ 30 × 15 days × ${time.counted} years` : 'This law protects workers, not managers or higher-paid supervisors',
      facts: ['role_type', 'exit_type', 'joined_on'],
      note: worker ? 'average_pay' : null,
    });
  }

  // Unused leave
  if (need('leave_balance_days')) {
    add({
      id: 'leave', law: 'contract', status: f.leave_balance_days ? 'likely' : 'none', offered: f.offered_leave ?? 0,
      expected: (f.monthly_basic / 26) * f.leave_balance_days,
      working: `${f.leave_balance_days} days at ${rupees(f.monthly_basic)} ÷ 26`,
      facts: ['leave_balance_days', 'monthly_basic'], note: f.leave_balance_days ? 'leave_policy' : null,
    });
  }

  // Money taken out
  if (f.deducted_notice) {
    add({
      id: 'deducted_notice', law: 'deductions', status: ended ? 'firm' : 'likely', expected: 0, offered: -f.deducted_notice,
      working: `${rupees(f.deducted_notice)} was taken out`, facts: ['deducted_notice', 'exit_type'], note: ended ? 'not_resigned' : 'not_listed',
    });
  }
  if (f.deducted_bond) {
    add({ id: 'deducted_bond', law: 'deductions', status: 'likely', expected: 0, offered: -f.deducted_bond, working: `${rupees(f.deducted_bond)} was taken out`, facts: ['deducted_bond'], note: 'not_listed' });
  }

  for (const item of items) item.gap = item.status === 'check' ? 0 : Math.max(0, item.expected - item.offered);
  const counted = items.filter((i) => i.status !== 'check');
  const sum = (list, key) => list.reduce((n, i) => n + i[key], 0);
  return {
    ready: missing.length === 0,
    missing,
    items,
    service: time,
    totals: {
      expected: sum(counted, 'expected'),
      offered: sum(items, 'offered'),
      gap: sum(items, 'gap'),
      firm: sum(items.filter((i) => i.status === 'firm'), 'gap'),
      likely: sum(items.filter((i) => i.status === 'likely'), 'gap'),
    },
    deadlines: {
      wages: iso(addWorkingDays(last, 2)),
      gratuity: iso(new Date(last.getTime() + 30 * DAY)),
      claim: iso(new Date(Date.UTC(last.getUTCFullYear() + 3, last.getUTCMonth(), last.getUTCDate()))),
    },
  };
}
