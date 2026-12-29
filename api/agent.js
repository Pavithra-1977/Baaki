import Anthropic from '@anthropic-ai/sdk';
import { runAgent, replaySample } from '../lib/agent.js';
import { SAMPLE_DOCS } from '../lib/sample.js';

const MAX_BYTES = 4 * 1024 * 1024;
const MEDIA = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const WINDOW = 10 * 60 * 1000;
const LIMIT = 20;
const visits = new Map();

// Slows casual abuse. Each server instance counts separately, so also set a spend limit on the API key.
function tooMany(ip) {
  const now = Date.now();
  if (visits.size > 5000) visits.clear();
  const recent = (visits.get(ip) ?? []).filter((t) => now - t < WINDOW);
  recent.push(now);
  visits.set(ip, recent);
  return recent.length > LIMIT;
}

async function readBody(req) {
  if (req.body !== undefined) return typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BYTES) throw Object.assign(new Error('too large'), { code: 'too_large' });
    chunks.push(c);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function cleanDocs(list) {
  if (!Array.isArray(list) || !list.length || list.length > 6) return null;
  const docs = list.map((d, i) => {
    const name = `${String(d?.name || 'Document').slice(0, 80)}`;
    const unique = list.findIndex((x) => x?.name === d?.name) === i ? name : `${name} (${i + 1})`;
    if (typeof d?.text === 'string' && d.text.trim()) return { name: unique, text: d.text.slice(0, 40000) };
    if (MEDIA.includes(d?.media_type) && typeof d.data === 'string' && /^[A-Za-z0-9+/]+=*$/.test(d.data)) return { name: unique, media_type: d.media_type, data: d.data };
    return null;
  });
  return docs.every(Boolean) ? docs : null;
}

export default async function handler(req, res) {
  const fail = (status, code) => { res.statusCode = status; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ code })); };
  if (req.method !== 'POST') return fail(405, 'method');
  const ip = String(req.headers['x-forwarded-for'] ?? req.socket?.remoteAddress ?? '').split(',')[0].trim();
  if (tooMany(ip)) return fail(429, 'busy');

  let body;
  try { body = await readBody(req); } catch (e) { return fail(e.code === 'too_large' ? 413 : 400, e.code ?? 'bad_request'); }
  if (!body || typeof body !== 'object') return fail(400, 'bad_request');
  const live = Boolean(process.env.ANTHROPIC_API_KEY);
  const docs = body.sample ? SAMPLE_DOCS : cleanDocs(body.docs);
  if (!docs) return fail(400, 'bad_docs');
  if (!live && !body.sample) return fail(503, 'no_agent');
  const list = (x) => (Array.isArray(x) ? x.slice(0, 40).filter((i) => i && typeof i === 'object') : []);
  const input = { docs, facts: list(body.facts), answers: list(body.answers), lang: body.lang };
  const replay = body.sample && (!live || body.replay === true);

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  const emit = (event) => { res.write(`${JSON.stringify(event)}\n`); };
  emit({ type: 'mode', replay });
  try {
    if (replay) replaySample(input, emit); else await runAgent(input, emit);
  } catch (e) {
    // Log the kind of failure only. The documents are private.
    console.error('agent failed:', e?.name, e?.status ?? '');
    const busy = e instanceof Anthropic.RateLimitError || e instanceof Anthropic.APIConnectionError;
    emit({ type: 'error', code: busy ? 'busy' : 'failed' });
  }
  res.end();
}
