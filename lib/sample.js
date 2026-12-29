// An invented person, company and paperwork, for the demo and the tests.
export const SAMPLE_DOCS = [
  { name: 'Offer letter', text: `NIMBUSKART SERVICES PRIVATE LIMITED (sample company)
Offer of employment

Dear Priya Nair,
We are pleased to appoint you as Senior Customer Support Associate, Bengaluru.
Your date of joining is 3 August 2020. This is a permanent position.
Notice: either party may end this employment by giving 60 days' written notice, or gross salary in lieu of notice.
Leave: unused earned leave will be encashed on exit at basic pay divided by 26 for each day.` },
  { name: 'Payslip, November 2026', text: `NIMBUSKART SERVICES PRIVATE LIMITED (sample company)
Payslip for November 2026
Employee: Priya Nair
Basic pay            16,800
House rent allowance  8,400
Special allowance    16,800
Gross earnings       42,000
Earned leave balance: 11 days` },
  { name: 'Email from HR, 18 December 2026', text: `Subject: Your role at NimbusKart
Dear Priya,
Following a restructuring, your position has been made redundant. Your last working day is today, 18 December 2026. Your system access will end this evening.
Regards, HR` },
  { name: 'Settlement statement', text: `Full and final settlement: Priya Nair
Reason for leaving: Resignation
Salary, 1 to 18 December 2026      24,387
Gratuity (basic pay, 6 years)       58,154
Leave encashment                         0
Less: notice period shortfall      -42,000
Net payable                         40,541` },
];

const f = (field, value, document, quote) => ({ field, value, document, quote });
export const SAMPLE_FACTS = [
  f('employee_name', 'Priya Nair', 0, 'Dear Priya Nair'),
  f('employer_name', 'NimbusKart Services Private Limited', 0, 'NIMBUSKART SERVICES PRIVATE LIMITED'),
  f('job_title', 'Senior Customer Support Associate', 0, 'Senior Customer Support Associate'),
  f('joined_on', '2020-08-03', 0, 'Your date of joining is 3 August 2020'),
  f('employment_type', 'permanent', 0, 'This is a permanent position'),
  f('notice_days_contract', '60', 0, "giving 60 days' written notice"),
  f('notice_pay_basis', 'gross', 0, 'or gross salary in lieu of notice'),
  f('monthly_basic', '16800', 1, 'Basic pay            16,800'),
  f('monthly_gross', '42000', 1, 'Gross earnings       42,000'),
  f('leave_balance_days', '11', 1, 'Earned leave balance: 11 days'),
  f('exit_type', 'employer_ended', 2, 'your position has been made redundant'),
  f('last_working_day', '2026-12-18', 2, 'Your last working day is today, 18 December 2026'),
  f('notice_days_given', '0', 2, 'Your last working day is today'),
  f('unpaid_from', '2026-12-01', 3, 'Salary, 1 to 18 December 2026'),
  f('offered_salary', '24387', 3, 'Salary, 1 to 18 December 2026      24,387'),
  f('offered_gratuity', '58154', 3, 'Gratuity (basic pay, 6 years)       58,154'),
  f('offered_leave', '0', 3, 'Leave encashment                         0'),
  f('deducted_notice', '42000', 3, 'notice period shortfall      -42,000'),
];
export const SAMPLE_CONFLICT = {
  field: 'exit_type',
  first: { document: 2, quote: 'your position has been made redundant' },
  second: { document: 3, quote: 'Reason for leaving: Resignation' },
  en: 'HR’s email says your job was made redundant, but the settlement says you resigned. That change is what lets them deduct notice pay.',
  hi: 'HR के ईमेल में लिखा है कि आपका पद हटाया गया, लेकिन सेटलमेंट में लिखा है कि आपने इस्तीफ़ा दिया। इसी बदलाव से वे नोटिस का पैसा काट रहे हैं।',
};
