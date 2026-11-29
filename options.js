const $ = id => document.getElementById(id);
const D = CG.DEFAULT_SETTINGS;
let settings;

const DETECTOR_INFO = {
  PERSON: 'People\'s names', PHONE: 'Phone numbers', PAN: 'PAN', AADHAAR: 'Aadhaar', EMAIL: 'Email addresses',
  CLIENT: 'Client names & terms (list above)', CARD: 'Credit/debit card numbers', GSTIN: 'GSTIN', IFSC: 'IFSC codes', BANK: 'Bank account numbers',
};
const SITE_INFO = {
  'chatgpt.com': 'ChatGPT', 'chat.openai.com': 'ChatGPT (old domain)', 'claude.ai': 'Claude', 'gemini.google.com': 'Gemini',
  'copilot.microsoft.com': 'Microsoft Copilot (consumer)', 'copilot.cloud.microsoft': 'Microsoft 365 Copilot',
  'm365.cloud.microsoft': 'Microsoft 365 app (Copilot Chat)', 'www.microsoft365.com': 'microsoft365.com (Copilot Chat)',
  'www.office.com': 'office.com (Copilot Chat)', 'www.perplexity.ai': 'Perplexity',
};

const lines = v => v.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
let t;
function save() {
  chrome.storage.sync.set({ settings }, () => {
    $('saved').textContent = 'Saved ✓'; clearTimeout(t); t = setTimeout(() => { $('saved').textContent = ''; }, 1500);
  });
}

function checkboxes(container, info, obj) {
  container.innerHTML = '';
  Object.keys(info).forEach(k => {
    const l = document.createElement('label'); l.className = 'check';
    const i = document.createElement('input'); i.type = 'checkbox'; i.checked = obj[k] !== false;
    i.onchange = () => { obj[k] = i.checked; save(); };
    l.append(i, document.createTextNode(' ' + info[k]));
    container.append(l);
  });
}

chrome.storage.sync.get('settings', r => {
  const s = r.settings || {};
  settings = Object.assign({}, D, s);
  settings.detectors = Object.assign({}, D.detectors, s.detectors || {});
  settings.sites = Object.assign({}, D.sites, s.sites || {});
  $('clients').value = (settings.clientTerms || []).join('\n');
  $('allow').value = (settings.allowTerms || []).join('\n');
  checkboxes($('detectors'), DETECTOR_INFO, settings.detectors);
  checkboxes($('sites'), SITE_INFO, settings.sites);
});

$('clients').oninput = e => { settings.clientTerms = lines(e.target.value); save(); };
$('allow').oninput = e => { settings.allowTerms = lines(e.target.value); save(); };
$('resetStats').onclick = () => chrome.storage.local.remove('stats', () => { $('saved').textContent = 'Counters reset ✓'; });
