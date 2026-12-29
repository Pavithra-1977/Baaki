// Plain questions used when the agent does not word its own.
const o = (value, en, hi) => ({ value, en, hi });
export const QUESTIONS = {
  exit_type: { en: 'How did the job end?', hi: 'नौकरी कैसे ख़त्म हुई?', why_en: 'Notice pay and compensation depend on this.', why_hi: 'नोटिस का पैसा और मुआवज़ा इसी पर निर्भर है।',
    options: [o('employer_ended', 'The company ended it', 'कंपनी ने निकाला'), o('resigned', 'I chose to resign', 'मैंने ख़ुद इस्तीफ़ा दिया'), o('contract_ended', 'My fixed contract finished', 'तय अनुबंध पूरा हुआ'), o('misconduct', 'I was dismissed for misconduct', 'अनुशासन के आधार पर निकाला गया')] },
  role_type: { en: 'What was most of your work?', hi: 'आपका ज़्यादातर काम क्या था?', why_en: 'The retrenchment law protects workers, but not managers. Your job title alone doesn’t settle it.', why_hi: 'छंटनी का क़ानून कर्मचारियों की रक्षा करता है, प्रबंधकों की नहीं। सिर्फ़ पदनाम से यह तय नहीं होता।',
    options: [o('worker', 'Doing the work myself', 'ख़ुद काम करना'), o('supervisor', 'Supervising other people', 'दूसरों के काम की निगरानी'), o('manager', 'Managing, with power to hire or approve', 'प्रबंधन, भर्ती या मंज़ूरी का अधिकार')] },
  joined_on: { en: 'When did you join?', hi: 'आपने कब जॉइन किया?', why_en: 'Gratuity and compensation grow with each year.', why_hi: 'ग्रेच्युटी और मुआवज़ा हर साल के साथ बढ़ते हैं।', input: 'date' },
  last_working_day: { en: 'What was your last working day?', hi: 'आपका आख़िरी कार्य दिवस कौन सा था?', why_en: 'Your payment deadlines start here.', why_hi: 'भुगतान की समय-सीमा यहीं से शुरू होती है।', input: 'date' },
  monthly_gross: { en: 'What was your total monthly pay before deductions?', hi: 'कटौती से पहले आपकी कुल मासिक तनख़्वाह कितनी थी?', why_en: 'Look for “gross” on a payslip.', why_hi: 'पेस्लिप में “Gross” देखें।', input: 'number' },
  monthly_basic: { en: 'What was your monthly basic pay?', hi: 'आपका मासिक बेसिक वेतन कितना था?', why_en: 'Gratuity and leave are worked out from it.', why_hi: 'ग्रेच्युटी और छुट्टी का हिसाब इसी से होता है।', input: 'number' },
  notice_days_contract: { en: 'How many days’ notice did your contract promise?', hi: 'अनुबंध में कितने दिन का नोटिस लिखा था?', why_en: 'Look for “notice” in your offer letter.', why_hi: 'ऑफ़र लेटर में “Notice” देखें।', input: 'number' },
  notice_days_given: { en: 'How many days’ notice did you actually get?', hi: 'आपको असल में कितने दिन का नोटिस मिला?', why_en: 'Enter 0 if you were told on your last day.', why_hi: 'अगर आख़िरी दिन ही बताया गया तो 0 लिखें।', input: 'number' },
  leave_balance_days: { en: 'How many unused earned leave days did you have?', hi: 'आपकी कितनी अर्जित छुट्टियाँ बची थीं?', why_en: 'Enter 0 if none were left.', why_hi: 'अगर कुछ नहीं बची थी तो 0 लिखें।', input: 'number' },
};
export function questionFor(field, lang, wording = {}) {
  const q = QUESTIONS[field];
  const l = lang === 'hi' ? 'hi' : 'en';
  return {
    field, question: wording.question || q[l], why: wording.why || q[`why_${l}`], input: q.input ?? null,
    options: q.options?.map((x) => ({ value: x.value, label: x[l] })) ?? null,
  };
}
