import { TEXT, LAWS } from './text.js';

const app = document.getElementById('app');
const MAX_FILES = 3_000_000;
const SLOTS = ['contract', 'payslip', 'exit', 'settlement'];
let lang = 'en';
try { lang = localStorage.getItem('baaki-lang') === 'hi' ? 'hi' : 'en'; } catch { /* private mode */ }
const fresh = () => ({ view: 'home', papers: {}, sample: false, replay: false, facts: new Map(), answers: [], conflicts: [], question: null, result: null, letter: '', error: null, busy: false, run: 0 });
let s = fresh();
const t = () => TEXT[lang];

/** Builds elements. Text always goes in as text, never as HTML. */
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k === 'cls' ? 'class' : k, v === true ? '' : v);
  }
  el.append(...kids.flat(3).filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}
const money = (n) => (n < 0 ? '−₹' : '₹') + Math.abs(n).toLocaleString('en-IN');
const day = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const btn = (label, onclick, cls = '') => h('button', { type: 'button', cls: `btn ${cls}`, onclick }, label);

function show(field, value) {
  if (/_on$|_day$|_from$/.test(field)) return day(value);
  if (/^notice_days|_days$/.test(field)) return t().days(value);
  if (typeof value === 'number') return money(value);
  return t().values[value] ?? value;
}

/* Home */
function home() {
  const slip = (cls, label, amount) => h('div', { cls: `slip ${cls}` }, h('p', {}, label), h('p', { cls: 'big num' }, money(amount)));
  return [
    h('section', { cls: 'hero' },
      h('div', {}, h('h1', {}, t().title), h('p', { cls: 'lead' }, t().lead),
        h('div', { cls: 'row' }, btn(t().start, () => { const p = document.getElementById('papers'); p.scrollIntoView({ block: 'start' }); p.querySelector('button').focus({ preventScroll: true }); }), btn(t().sample, () => begin(true), 'plain'))),
      h('div', {}, h('div', { cls: 'stack' }, slip('pink', t().company, 40541), slip('yellow', t().owed, 251187)), h('p', { cls: 'cap soft' }, t().sample_cap))),
    h('section', { cls: 'papers', id: 'papers' },
      h('div', {}, h('h2', {}, t().papers), h('p', { cls: 'soft' }, t().papers_sub)),
      s.error && errorBox(),
      h('div', {}, SLOTS.map(paper)),
      h('p', { cls: 'privacy soft' }, t().privacy),
      h('div', {}, h('button', { type: 'button', cls: 'btn', id: 'check', disabled: !ready(), onclick: () => begin(false) }, t().check))),
  ];
}
const ready = () => SLOTS.some((k) => s.papers[k]?.data || s.papers[k]?.text?.trim());

function paper(key) {
  const [name, about] = t().slots[key];
  const p = s.papers[key];
  const input = h('input', { type: 'file', cls: 'sr', tabindex: -1, 'aria-label': name, accept: 'application/pdf,image/jpeg,image/png,image/webp,text/plain', onchange: (e) => addFile(key, e.target.files[0]) });
  const row = h('div', { cls: `paper ${p?.data || p?.text?.trim() ? 'done' : ''}` },
    h('div', {}, h('h3', {}, name), h('p', { cls: 'soft' }, p?.file ?? about)),
    h('div', { cls: 'row' }, input, p
      ? h('button', { type: 'button', cls: 'btn plain small', 'aria-label': `${t().remove}: ${name}`, onclick: () => { delete s.papers[key]; render(); } }, t().remove)
      : [h('button', { type: 'button', cls: 'btn plain small', 'aria-label': `${t().upload}: ${name}`, onclick: () => input.click() }, t().upload),
        h('button', { type: 'button', cls: 'btn plain small', 'aria-label': `${t().paste}: ${name}`, onclick: () => { s.papers[key] = { text: '' }; render(); document.getElementById(`t-${key}`).focus(); } }, t().paste)]));
  if (p && !p.file) row.append(h('textarea', { id: `t-${key}`, 'aria-label': `${t().paste_label}: ${name}`, placeholder: t().paste_label, value: p.text, oninput: (e) => { p.text = e.target.value; row.classList.toggle('done', Boolean(p.text.trim())); document.getElementById('check').disabled = !ready(); } }));
  return row;
}

async function addFile(key, file) {
  if (!file) return;
  s.error = null;
  if (file.type === 'text/plain') s.papers[key] = { file: file.name, text: await file.text() };
  else if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)) s.error = 'bad_docs';
  else {
    let blob = file;
    if (file.type !== 'application/pdf') blob = await shrink(file).catch(() => null);
    const others = SLOTS.reduce((n, k) => n + (k === key ? 0 : s.papers[k]?.size ?? 0), 0);
    if (!blob) s.error = 'bad_docs';
    else if (others + blob.size > MAX_FILES) s.error = 'too_large';
    else {
      const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
      s.papers[key] = { file: file.name, size: blob.size, media_type: blob.type, data: url.slice(url.indexOf(',') + 1) };
    }
  }
  render();
}

/** Phone photos are far bigger than needed to read a page. */
async function shrink(file) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1800 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('image'))), 'image/jpeg', 0.85));
}

/* Talking to the agent */
function begin(sample, replay = false) {
  const { papers } = s;
  s = { ...fresh(), papers, sample, replay, view: 'work', run: s.run + 1 };
  render(true);
  ask();
}

async function ask() {
  const run = s.run;
  Object.assign(s, { busy: true, question: null, error: null });
  render();
  const docs = SLOTS.filter((k) => s.papers[k]?.data || s.papers[k]?.text?.trim()).map((k) => {
    const p = s.papers[k];
    return { name: TEXT.en.slots[k][0], ...(p.data ? { media_type: p.media_type, data: p.data } : { text: p.text }) };
  });
  try {
    const res = await fetch('/api/agent', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sample: s.sample, replay: s.replay, docs: s.sample ? undefined : docs, facts: [...s.facts.values()], answers: s.answers, lang }) });
    if (!res.ok) throw Object.assign(new Error(), { code: (await res.json().catch(() => ({}))).code ?? (res.status === 413 ? 'too_large' : 'failed') });
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let rest = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (run !== s.run) return reader.cancel();
      rest += value ?? '';
      const lines = rest.split('\n');
      rest = lines.pop();
      for (const line of lines.filter(Boolean)) {
        take(JSON.parse(line));
        if (s.replay && !s.answers.length && s.busy) await new Promise((r) => setTimeout(r, 180));
        if (run !== s.run) return reader.cancel();
      }
      if (done) break;
    }
    if (s.busy) throw Object.assign(new Error(), { code: 'failed' });
  } catch (e) {
    if (run !== s.run) return;
    s.busy = false; s.error = e.code && TEXT.en.errors[e.code] ? e.code : 'failed';
    render();
  }
}

function take(e) {
  if (e.type === 'mode') s.replay = e.replay;
  if (e.type === 'fact') s.facts.set(e.field, e);
  if (e.type === 'conflict' && !s.conflicts.some((c) => c.field === e.field)) s.conflicts.push(e);
  if (e.type === 'question') { s.busy = false; s.question = e; }
  if (e.type === 'result') { Object.assign(s, { busy: false, result: e.result, letter: e.letter, view: 'result' }); e.facts.forEach((f) => s.facts.set(f.field, f)); }
  if (e.type === 'error') {
    s.busy = false;
    if (e.field) s.answers = s.answers.filter((a) => a.field !== e.field);
    s.error = e.field ? 'value' : TEXT.en.errors[e.code] ? e.code : 'failed';
  }
  render(e.type === 'question' || e.type === 'result');
}

function answer(field, value) {
  s.answers = [...s.answers.filter((a) => a.field !== field), { field, value: String(value) }];
  ask();
}

const errorBox = () => h('div', { cls: 'error', role: 'alert' }, h('p', {}, t().errors[s.error]));

/* Reading and questions */
function work() {
  let left;
  if (s.question) {
    const q = s.question;
    left = h('div', { cls: 'ask' }, h('p', { cls: 'soft' }, t().one_more), h('h1', { style: 'font-size:1.9rem;line-height:1.2' }, q.question), h('p', { cls: 'why' }, q.why),
      q.options ? h('div', { cls: 'choices' }, q.options.map((o) => h('button', { type: 'button', cls: 'choice', onclick: () => answer(q.field, o.value) }, o.label)))
        : h('form', { onsubmit: (e) => { e.preventDefault(); answer(q.field, new FormData(e.target).get('v')); } },
          h('input', { name: 'v', type: q.input, required: true, min: q.input === 'number' ? 0 : null, step: q.input === 'number' ? 'any' : null, 'aria-label': q.question }), h('button', { cls: 'btn' }, t().next)));
  } else if (s.error) {
    left = h('div', {}, errorBox(), h('div', { cls: 'row', style: 'margin-top:20px' }, s.error !== 'no_agent' && btn(t().retry, ask), s.sample || s.error === 'no_agent' ? btn(t().use_replay, () => begin(true, true), 'plain') : null, btn(t().back, () => { s.run += 1; s.view = 'home'; s.error = null; render(true); }, 'plain')));
  } else {
    const later = s.answers.length > 0;
    left = h('div', {}, h('h1', { style: 'font-size:2.3rem' }, later ? t().checking : t().reading), h('p', { cls: 'lead soft' }, t().reading_sub), h('div', { cls: 'pulse' }));
  }
  const facts = [...s.facts.values()].reverse();
  return [s.replay && h('p', { cls: 'replay' }, t().replay),
    h('div', { cls: 'work' }, left, h('div', {}, s.conflicts.map(conflict), facts.length ? [h('h2', { cls: 'sr' }, t().found), h('ul', { cls: 'found' }, facts.map(factRow))] : null))];
}
const conflict = (c) => h('div', { cls: 'conflict' }, h('h2', {}, t().conflict), h('p', {}, c.explanation), h('dl', {}, [c.first, c.second].map((x) => h('div', {}, h('dt', {}, x.source), h('dd', {}, `“${x.quote}”`)))));
const proof = (f) => (f.source === 'you' ? t().you_said : `“${f.quote}”, ${f.source}${f.checked ? '' : ` (${t().photo})`}`);
const factRow = (f) => h('li', {}, h('div', { cls: 'top' }, h('span', {}, t().fields[f.field]), h('b', {}, show(f.field, f.value))), h('p', { cls: 'quote' }, proof(f)));

/* Result */
function result() {
  const r = s.result;
  const { totals } = r;
  const clear = totals.gap === 0;
  const order = { firm: 0, likely: 1, check: 2, none: 3 };
  const items = [...r.items].sort((a, b) => b.gap - a.gap || order[a.status] - order[b.status]);
  const letterBox = h('textarea', { 'aria-label': t().letter, lang: 'en', spellcheck: 'false', value: s.letter, oninput: (e) => { s.letter = e.target.value; printed.textContent = s.letter; } });
  const printed = h('div', { cls: 'print-letter' }, s.letter);
  return [
    s.replay && h('p', { cls: 'replay no-print' }, t().replay),
    h('section', { cls: 'verdict' },
      h('div', {}, h('h1', {}, clear ? t().none : t().gap), !clear && h('p', { cls: 'gap num' }, money(totals.gap)), h('p', {}, clear ? t().none_sub : t().split(money(totals.firm), money(totals.likely)))),
      h('div', { cls: 'pair' }, h('div', { cls: 'slip pink' }, h('p', {}, t().company), h('p', { cls: 'big num' }, money(totals.offered))), h('div', { cls: 'slip yellow' }, h('p', {}, t().owed), h('p', { cls: 'big num' }, money(totals.expected))))),
    s.conflicts.length ? h('section', { cls: 'no-print', style: 'margin:0 0 40px' }, s.conflicts.map(conflict)) : null,
    h('section', { cls: 'no-print', style: 'margin-top:0' }, h('h2', {}, t().items), h('p', { cls: 'soft' }, t().items_sub), h('div', { cls: 'items' }, items.map(itemRow))),
    !clear && h('section', {}, h('div', { cls: 'no-print' }, h('h2', {}, t().letter), h('p', { cls: 'soft' }, t().letter_sub)),
      h('div', { cls: 'letter' }, h('div', {}, letterBox, printed), h('div', {},
        h('div', { cls: 'actions' }, btn(t().copy, copyLetter), btn(t().email, emailLetter, 'plain'), btn(t().print, () => window.print(), 'plain')),
        h('div', { cls: 'dates' }, h('h3', {}, t().dates), h('ul', {},
          dateRow(t().d_wages, r.deadlines.wages, t().d_wages_sub), r.items.some((i) => i.id === 'gratuity' && i.expected) && dateRow(t().d_grat, r.deadlines.gratuity, t().d_grat_sub), dateRow(t().d_claim, r.deadlines.claim, t().d_claim_sub)))))),
    h('section', { cls: 'no-print' }, btn(t().again, restart, 'plain')),
  ];
}
const dateRow = (label, iso, sub) => h('li', {}, h('span', { cls: 'soft' }, label), h('b', {}, day(iso)), h('span', { cls: 'soft' }, sub));

function itemRow(i) {
  const [law, url] = i.law === 'contract' ? [t().contract, null] : LAWS[i.law];
  const facts = i.facts.map((k) => s.facts.get(k)).filter(Boolean);
  const amount = i.status === 'check' ? i.expected : i.gap;
  const sub = i.gap === 0 && (i.status === 'firm' || i.status === 'likely') ? t().settled : t().status[i.status];
  return h('details', { cls: 'item' },
    h('summary', {}, h('span', {}, h('h3', {}, t().names[i.id])), h('span', { cls: 'amt num' }, money(amount)), h('span', { cls: 'sub' }, sub)),
    h('div', { cls: 'detail' },
      h('dl', { cls: 'compare' }, i.offered < 0 ? h('div', {}, h('dt', {}, t().taken), h('dd', { cls: 'num' }, money(-i.offered)))
        : [h('div', {}, h('dt', {}, t().due), h('dd', { cls: 'num' }, money(i.expected))), h('div', {}, h('dt', {}, t().paid), h('dd', { cls: 'num' }, money(i.offered)))]),
      h('p', { lang: 'en' }, `${t().working}: ${i.working}`),
      i.note && h('p', {}, t().notes[i.note]),
      h('p', {}, `${t().law}: `, url ? h('a', { href: url, target: '_blank', rel: 'noopener' }, law) : law),
      facts.length ? h('ul', { cls: 'evidence' }, facts.map((f) => h('li', {}, h('span', {}, `${t().fields[f.field]}: ${show(f.field, f.value)}`), h('p', { cls: 'quote' }, proof(f))))) : null));
}

async function copyLetter(e) {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText(s.letter); } catch { const x = document.querySelector('.letter textarea'); x.focus(); x.select(); document.execCommand('copy'); }
  b.textContent = t().copied;
  document.getElementById('live').textContent = t().copied;
  setTimeout(() => { b.textContent = t().copy; }, 2000);
}
function emailLetter() {
  const m = /^Subject:\s*(.+)\n+([\s\S]*)$/i.exec(s.letter);
  location.href = `mailto:?subject=${encodeURIComponent(m?.[1] ?? 'Unpaid dues')}&body=${encodeURIComponent(m?.[2] ?? s.letter)}`;
}
function restart() { s = { ...fresh(), run: s.run + 1 }; render(true); }

function render(focus = false) {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === lang));
  document.getElementById('foot').replaceChildren(h('p', {}, t().foot));
  app.replaceChildren(...{ home, work, result }[s.view]().filter(Boolean));
  if (focus) { window.scrollTo(0, 0); app.focus({ preventScroll: true }); }
  document.getElementById('live').textContent = s.view === 'work' ? (s.question?.question ?? (s.busy ? t().reading : '')) : '';
}
document.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => {
  lang = b.dataset.lang;
  try { localStorage.setItem('baaki-lang', lang); } catch { /* private mode */ }
  render();
}));
document.getElementById('home').addEventListener('click', restart);
render();
