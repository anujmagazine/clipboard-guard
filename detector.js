/* Clipboard Guard: masking engine. Pure functions, no network, no DOM.
   Depends on detectNames() from names.js. */
(function (root) {
  'use strict';

  const TYPES = {
    EMAIL:   { label: 'Email',     prio: 1 },
    GSTIN:   { label: 'GSTIN',     prio: 2 },
    BANK:    { label: 'Bank a/c',  prio: 3 },
    CARD:    { label: 'Card no.',  prio: 4 },
    PAN:     { label: 'PAN',       prio: 5 },
    AADHAAR: { label: 'Aadhaar',   prio: 6 },
    IFSC:    { label: 'IFSC',      prio: 7 },
    PHONE:   { label: 'Phone',     prio: 8 },
    CLIENT:  { label: 'Client',    prio: 9 },
    PERSON:  { label: 'Name',      prio: 10 },
  };

  const DEFAULT_SETTINGS = {
    enabled: true,
    mode: 'auto',               // 'auto' = mask silently + toast, 'review' = show preview first
    detectors: { PERSON: true, PHONE: true, PAN: true, AADHAAR: true, EMAIL: true, CLIENT: true, CARD: true, GSTIN: true, IFSC: true, BANK: true },
    clientTerms: [],            // client names, project codenames, anything sensitive
    allowTerms: [],             // never mask these
    sites: { 'chatgpt.com': true, 'chat.openai.com': true, 'claude.ai': true, 'gemini.google.com': true, 'copilot.microsoft.com': true, 'copilot.cloud.microsoft': true, 'm365.cloud.microsoft': true, 'www.microsoft365.com': true, 'www.office.com': true, 'www.perplexity.ai': true },
  };

  /* ---------- validators ---------- */
  const VD = [[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]];
  const VP = [[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]];
  function verhoeff(num) {
    let c = 0; const d = num.split('').reverse().map(Number);
    for (let i = 0; i < d.length; i++) c = VD[c][VP[i % 8][d[i]]];
    return c === 0;
  }
  function luhn(num) {
    let sum = 0, alt = false;
    for (let i = num.length - 1; i >= 0; i--) {
      let n = +num[i]; if (alt) { n *= 2; if (n > 9) n -= 9; } sum += n; alt = !alt;
    }
    return sum % 10 === 0;
  }
  const digits = s => s.replace(/\D/g, '');
  const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  /* ---------- pattern detectors ---------- */
  function collect(re, text, type, accept, group) {
    const out = []; let m; re.lastIndex = 0;
    while ((m = re.exec(text)) !== null) {
      let value = m[0], start = m.index;
      if (group) { value = m[group]; start = m.index + m[0].lastIndexOf(value); }
      if (!accept || accept(value, start, text)) out.push({ start, end: start + value.length, type, value });
      if (m[0].length === 0) re.lastIndex++;
    }
    return out;
  }

  const DETECTORS = {
    EMAIL: t => collect(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, t, 'EMAIL'),
    GSTIN: t => collect(/\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/gi, t, 'GSTIN'),
    PAN:   t => collect(/\b[A-Z]{3}[ABCFGHLJPTK][A-Z]\d{4}[A-Z]\b/gi, t, 'PAN'),
    CARD:  t => collect(/\b\d(?:[ -]?\d){12,18}\b/g, t, 'CARD', v => { const d = digits(v); return d.length >= 13 && d.length <= 19 && /^[3-6]/.test(d) && luhn(d); }),
    AADHAAR: t => collect(/\b[2-9]\d{3}([ -]?)\d{4}\1\d{4}\b/g, t, 'AADHAAR', (v, s, txt) => {
      if (/[ -]/.test(v)) return true;                                       // 4-4-4 grouping is a strong signal
      if (verhoeff(v)) return true;                                          // checksum valid
      return /(aadhaa?r|uid|uidai)/i.test(txt.slice(Math.max(0, s - 40), s)); // labelled
    }),
    BANK:  t => collect(/\b(?:a\/c|acct|account|bank\s+account)\s*(?:no\.?|number|num|#)?\s*[:\-]?\s*(\d{9,18})\b/gi, t, 'BANK', null, 1),
    IFSC:  t => collect(/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, t, 'IFSC'),
    PHONE: t => [
      ...collect(/(?<![\d+])(?:(?:\+|00)?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g, t, 'PHONE'),
      ...collect(/(?<![\d\w])\+\d{1,3}[\s.-]?\(?\d{1,4}\)?(?:[\s.-]?\d{2,5}){2,4}(?!\d)/g, t, 'PHONE', v => { const n = digits(v).length; return n >= 9 && n <= 15; }),
      ...collect(/\b0\d{2,4}[\s-]\d{6,8}\b/g, t, 'PHONE'),               // Indian landline with STD code
    ],
  };

  function termMatches(text, terms, type) {
    const out = [];
    terms.filter(Boolean).sort((a, b) => b.length - a.length).forEach(term => {
      const re = new RegExp('(?<![A-Za-z0-9])' + escRe(term.trim()).replace(/\s+/g, '\\s+') + '(?![A-Za-z0-9])', 'gi');
      out.push(...collect(re, text, type));
    });
    return out;
  }

  function personMatches(text, allowSet) {
    if (typeof detectNames !== 'function') return [];
    const names = detectNames(text).filter(n => !allowSet.has(n.toLowerCase()));
    const out = [];
    const fullNames = names.slice().sort((a, b) => b.length - a.length);
    fullNames.forEach(n => {
      const re = new RegExp('(?<![A-Za-z])' + escRe(n).replace(/\s+/g, '\\s+') + '(?![A-Za-z])', 'gi');
      collect(re, text, 'PERSON').forEach(m => { m.canon = n; out.push(m); });
    });
    // Standalone first/last names of people already found ("Priya Sharma ... Priya said")
    fullNames.forEach(n => {
      const parts = n.split(/\s+/).filter(p => p.length >= 3 && !/\./.test(p) && !allowSet.has(p.toLowerCase()));
      if (parts.length < 2) return;
      parts.forEach(p => {
        const re = new RegExp('(?<![A-Za-z])' + escRe(p) + '(?![A-Za-z])', 'g');            // case-sensitive: "Will" not "will"
        const reUp = new RegExp('(?<![A-Za-z])' + escRe(p.toUpperCase()) + '(?![A-Za-z])', 'g');
        [...collect(re, text, 'PERSON'), ...collect(reUp, text, 'PERSON')].forEach(m => { m.canon = n; out.push(m); });
      });
    });
    return out;
  }

  /* ---------- scan + resolve overlaps ---------- */
  function scan(text, settings) {
    const s = Object.assign({}, DEFAULT_SETTINGS, settings || {});
    const on = Object.assign({}, DEFAULT_SETTINGS.detectors, s.detectors || {});
    const allowSet = new Set((s.allowTerms || []).map(x => x.trim().toLowerCase()).filter(Boolean));
    let cands = [];
    Object.keys(DETECTORS).forEach(k => { if (on[k]) cands.push(...DETECTORS[k](text)); });
    if (on.CLIENT) cands.push(...termMatches(text, s.clientTerms || [], 'CLIENT'));
    if (on.PERSON) cands.push(...personMatches(text, allowSet));
    cands = cands.filter(c => !allowSet.has(c.value.trim().toLowerCase()));
    cands.sort((a, b) => TYPES[a.type].prio - TYPES[b.type].prio || (b.end - b.start) - (a.end - a.start) || a.start - b.start);
    const taken = [];
    cands.forEach(c => { if (!taken.some(t => c.start < t.end && t.start < c.end)) taken.push(c); });
    return taken.sort((a, b) => a.start - b.start);
  }

  /* ---------- mapping (keeps tokens stable across pastes) ---------- */
  function newMapping() { return { byKey: {}, byToken: {}, counters: {} }; }
  function keyFor(f) {
    const v = f.canon || f.value;
    if (['PAN', 'GSTIN', 'IFSC'].includes(f.type)) return f.type + '|' + v.toUpperCase();
    if (['AADHAAR', 'CARD', 'BANK'].includes(f.type)) return f.type + '|' + digits(v);
    if (f.type === 'PHONE') return f.type + '|' + digits(v).slice(-10);
    return f.type + '|' + v.toLowerCase().replace(/\s+/g, ' ').trim();
  }

  function mask(text, settings, mapping) {
    mapping = mapping || newMapping();
    const findings = scan(text, settings);
    let out = '', last = 0; const items = [];
    findings.forEach(f => {
      const key = keyFor(f);
      let token = mapping.byKey[key];
      if (!token) {
        mapping.counters[f.type] = (mapping.counters[f.type] || 0) + 1;
        token = '[' + f.type + '_' + mapping.counters[f.type] + ']';
        mapping.byKey[key] = token;
        mapping.byToken[token] = f.canon || f.value;
      }
      out += text.slice(last, f.start) + token; last = f.end;
      items.push({ type: f.type, value: f.value, token });
    });
    out += text.slice(last);
    return { masked: out, items, mapping };
  }

  function unmask(text, mapping) {
    if (!mapping || !mapping.byToken) return text;
    return text.replace(/\[([A-Z]+)_(\d+)\]/g, (m) => (m in mapping.byToken ? mapping.byToken[m] : m));
  }

  function summarize(items) {
    const counts = {};
    items.forEach(i => { counts[i.type] = (counts[i.type] || 0) + 1; });
    return counts;
  }

  root.CG = { TYPES, DEFAULT_SETTINGS, scan, mask, unmask, summarize, newMapping, verhoeff, luhn };
})(typeof globalThis !== 'undefined' ? globalThis : this);
