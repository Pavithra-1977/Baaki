// Every fact the rules can use. The agent may only record these fields.
const money = { type: 'number', min: 0, max: 1e8 };
const days = { type: 'number', min: 0, max: 400 };
const date = { type: 'date' };
const text = { type: 'text' };
const pick = (...options) => ({ type: 'enum', options });

export const FIELDS = {
  employee_name: { ...text, about: "The person's name" },
  employer_name: { ...text, about: "The employer's name" },
  job_title: { ...text, about: 'Job title' },
  role_type: { ...pick('worker', 'supervisor', 'manager'), about: 'worker = does the work without mainly managing; supervisor = mainly supervises others; manager = mainly managerial or administrative. Never infer this from a job title alone.' },
  employment_type: { ...pick('permanent', 'fixed_term'), about: 'Whether the contract had a fixed end date' },
  exit_type: { ...pick('employer_ended', 'resigned', 'contract_ended', 'misconduct'), about: 'How the job really ended. A layoff or redundancy is employer_ended.' },
  joined_on: { ...date, about: 'Joining date' },
  last_working_day: { ...date, about: 'Last working day' },
  unpaid_from: { ...date, about: 'First day for which salary is still unpaid' },
  monthly_gross: { ...money, about: 'Total monthly pay before deductions, in rupees' },
  monthly_basic: { ...money, about: 'Monthly basic pay plus dearness allowance, in rupees' },
  notice_days_contract: { ...days, about: 'Notice the employer must give under the contract, in days' },
  notice_days_given: { ...days, about: 'Notice the employer actually gave, in days' },
  notice_pay_basis: { ...pick('gross', 'basic'), about: 'Pay used for notice under the contract' },
  leave_balance_days: { ...days, about: 'Unused earned leave that can be encashed, in days' },
  offered_salary: { ...money, about: 'Final-month salary in the settlement statement' },
  offered_notice_pay: { ...money, about: 'Notice pay the employer is paying' },
  offered_gratuity: { ...money, about: 'Gratuity the employer is paying' },
  offered_leave: { ...money, about: 'Leave encashment the employer is paying' },
  offered_retrenchment: { ...money, about: 'Retrenchment compensation the employer is paying' },
  deducted_notice: { ...money, about: 'Notice shortfall the employer is deducting' },
  deducted_bond: { ...money, about: 'Training bond or joining bonus the employer is deducting' },
};

export function parseDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? d : null;
}

/** Returns { value } or { error }. */
export function readValue(field, raw) {
  const spec = Object.hasOwn(FIELDS, field) ? FIELDS[field] : null;
  if (!spec) return { error: `Unknown field "${field}"` };
  const value = String(raw ?? '').trim();
  if (!value) return { error: `${field} is empty` };
  if (spec.type === 'text') return { value: value.slice(0, 120) };
  if (spec.type === 'enum') {
    return spec.options.includes(value) ? { value } : { error: `${field} must be one of: ${spec.options.join(', ')}` };
  }
  if (spec.type === 'date') {
    return parseDate(value) ? { value } : { error: `${field} must be a real date written YYYY-MM-DD` };
  }
  const number = Number(value.replace(/[₹,\s]/g, ''));
  if (!Number.isFinite(number) || number < spec.min || number > spec.max) return { error: `${field} is not a sensible number` };
  return { value: number };
}
