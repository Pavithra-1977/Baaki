# Baaki

**Baaki (बाकी, "what is still due") is an AI agent that finds the money your last job still owes you.**

## The problem

When someone loses a job in India, the company works out the final settlement and the person has to trust it. Checking it means comparing a contract, a payslip, an email and a settlement sheet against several labour laws, in the worst week of their year. Free settlement calculators exist, but the ones we looked at expect people to type in figures they may not know are wrong.

## What Baaki does

1. Reads the offer letter, payslip, exit message and settlement statement (PDF, photo or text).
2. Records each fact with the exact words it came from.
3. Spots papers that contradict each other, such as a redundancy email against a settlement that says "resignation".
4. Asks only for a fact that is missing and would change the result.
5. Works out what is due, what was paid and what is missing.
6. Writes an editable letter to HR and lists the dates that matter.

It works in English and Hindi. The letter is in English.

## Why it is an agent

The model chooses its next step from five tools: `record_facts`, `flag_conflict`, `run_rules`, `ask_person` and `write_letter`. It loops until it needs an answer from the person or the letter is ready.

The model is not trusted with money or evidence:

- **Amounts come from code.** `lib/rules.js` has no AI in it.
- **Quotes are checked.** For text papers, a fact is refused if its quote is not in the document. Facts read from photos and PDFs are marked for the person to check.
- **Letters are checked.** A letter with a rupee amount the rules did not produce is sent back.
- **There is always an ending.** If the model stops early, the rules still give the next question or the result.

## The rules

| Item | Rule used | Source |
| --- | --- | --- |
| Final wages | Due within two working days | [Code on Wages, 2019, s. 17(2)](https://www.indiacode.nic.in/bitstream/123456789/15793/1/aA2019-29.pdf) |
| Deductions | Only listed kinds are allowed | Code on Wages, 2019, s. 18 |
| Meaning of wages | Allowances above half of total pay count as wages | Code on Wages, 2019, s. 2(y) |
| Gratuity | 15 days' wages ÷ 26 for each year, normally after five years | [Analysis of the Code on Social Security, 2020, s. 53](https://casaurabhkhatri.com/analysis/gratuity-new-labour-codes-calculation-fixed-term-employees/) |
| Retrenchment | 15 days' average pay for each year, for workers with a year of service | [Summary of the Industrial Relations Code, 2020, s. 70](https://www.taxmann.com/post/blog/lay-off-retrenchment-closure-industrial-relations-code) |
| Notice and leave | The person's own contract | Uploaded papers |

Results are marked clear, likely, needs advice or not owed. Items that need advice stay out of the total.

**Limits.** State rules can differ. Working days are counted Monday to Friday without public holidays. Average pay is taken from one payslip. Provident fund, bonus and tax are not covered. Baaki gives information, not legal advice.

## Run it

Needs Node 20 or later.

```bash
npm install
ANTHROPIC_API_KEY=your-key npm start   # http://localhost:3000
npm test
```

Without a key, only the prepared sample works, and the screen says so.

## Deploy on Vercel

1. Import the GitHub repository. Leave the framework as "Other".
2. Add `ANTHROPIC_API_KEY` under Environment Variables.
3. Deploy, then run the sample case while signed out.

Set a spend limit on the API key. The built-in limit of 20 requests per visitor every 10 minutes is only a light guard.

## Privacy

Baaki has no database and does not log document contents. Papers are sent to the Claude API for reading, where the provider's retention terms apply. The sample person and company are invented.

## Layout

```
api/agent.js     request checks and streaming
lib/agent.js     agent loop, tools and checks
lib/rules.js     the money rules
lib/letter.js    fallback letter and amount check
public/          the interface
test/            tests for rules and agent
```

Built with Claude.
