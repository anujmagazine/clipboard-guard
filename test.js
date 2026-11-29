// Run: node test.js
const fs = require('fs');
const vm = require('vm');
const ctx = { console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + '/names.js', 'utf8') + '\n;globalThis.detectNames=detectNames;', ctx);
vm.runInContext(fs.readFileSync(__dirname + '/detector.js', 'utf8'), ctx);
const CG = ctx.CG;

let pass = 0, fail = 0;
function check(name, cond, extra) { if (cond) pass++; else { fail++; console.log('FAIL:', name, extra || ''); } }
const settings = { clientTerms: ['Tata Motors', 'Project Falcon', 'HDFC Bank'] };

// Build a valid Aadhaar-like number (Verhoeff) for testing
function makeVerhoeff(base11) {
  for (let d = 0; d <= 9; d++) if (CG.verhoeff(base11 + d)) return base11 + d;
}
const aadhaarPlain = makeVerhoeff('23456789012');

const doc = `Hi Rahul,

Please review the Q3 renewal for Tata Motors before Friday. Contact Priya Sharma on +91 98765 43210 or priya.sharma@example.com.
Her PAN is ABCPS1234K and Aadhaar 2345 6789 0123. Also on file: ${aadhaarPlain}.
GSTIN 27ABCPS1234K1Z5, IFSC HDFC0001234, account no: 50100123456789.
Card used: 4111 1111 1111 1111. Landline 022-24567890. Office mobile 9123456780.
Priya said Project Falcon is on track. The Sales, Marketing and Finance teams will join the Monday meeting.

Regards,
Anuj Magazine`;

const r = CG.mask(doc, settings);
const leaks = ['Rahul', 'Priya', 'Sharma', 'Tata Motors', '98765 43210', 'priya.sharma@example.com', 'ABCPS1234K', '2345 6789 0123', aadhaarPlain,
  '27ABCPS1234K1Z5', 'HDFC0001234', '50100123456789', '4111 1111 1111 1111', '022-24567890', '9123456780', 'Project Falcon', 'Anuj', 'Magazine'];
leaks.forEach(l => check('masks ' + l, !r.masked.includes(l), '\n' + r.masked));
['Sales', 'Marketing', 'Finance', 'Monday', 'Q3', 'Friday', 'Regards'].forEach(w => check('keeps ' + w, r.masked.includes(w), '\n' + r.masked));

// Same person -> same token
const priyaTokens = new Set(r.items.filter(i => i.type === 'PERSON' && /priya/i.test(i.value)).map(i => i.token));
check('Priya maps to one token', priyaTokens.size === 1, [...priyaTokens].join(','));

// Stable across pastes with shared mapping
const r2 = CG.mask('Ask Priya Sharma about Tata Motors', settings, r.mapping);
check('stable tokens across pastes', r2.masked.includes([...priyaTokens][0]), r2.masked);

// Unmask round-trip
check('unmask restores', CG.unmask(r.masked, r.mapping).includes('Priya Sharma'));

// False positives
const clean = 'Our revenue grew 12% in FY24. Order ID 202412345678 shipped. Call the helpdesk at extension 4521. Version 10.2.3 released on 2024-05-01.';
const rc = CG.mask(clean, {});
check('no false positives on clean text', rc.items.length === 0, JSON.stringify(rc.items));

// Allow-list
const ra = CG.mask('Meeting with Priya Sharma', { allowTerms: ['Priya Sharma'] });
check('allow-list respected', ra.items.length === 0, JSON.stringify(ra.items));

// Detector toggle
const rt = CG.mask('PAN ABCPS1234K', { detectors: { PAN: false } });
check('detector toggle off', rt.items.length === 0, JSON.stringify(rt.items));

console.log('\n--- masked sample ---\n' + r.masked + '\n');
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
