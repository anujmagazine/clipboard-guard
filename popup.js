const $ = id => document.getElementById(id);
let settings = JSON.parse(JSON.stringify(CG.DEFAULT_SETTINGS));
let mapping = null;

function save() { chrome.storage.sync.set({ settings }); }

function render() {
  $('enabled').checked = settings.enabled;
  $('mode').value = settings.mode;
  $('state').textContent = settings.enabled ? 'Protecting your pastes' : 'Paused: pastes are not checked';
  document.body.classList.toggle('off', !settings.enabled);
  const n = mapping ? Object.keys(mapping.byToken).length : 0;
  $('mapcount').textContent = n ? `${n} token${n > 1 ? 's' : ''} remembered this session` : 'No tokens yet this session';
}

chrome.storage.sync.get('settings', r => {
  settings = Object.assign({}, settings, r.settings || {});
  chrome.storage.session.get('mapping', s => { mapping = s.mapping || null; render(); });
});
chrome.storage.local.get('stats', r => {
  const st = r.stats || { total: 0, pastes: 0, byType: {} };
  $('total').textContent = st.total.toLocaleString();
  $('pastes').textContent = st.pastes.toLocaleString();
  $('bytype').innerHTML = Object.entries(st.byType).sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `<span class="chip">${v} ${CG.TYPES[k] ? CG.TYPES[k].label : k}</span>`).join('');
});

$('enabled').onchange = e => { settings.enabled = e.target.checked; save(); render(); };
$('mode').onchange = e => { settings.mode = e.target.value; save(); };
$('opts').onclick = () => chrome.runtime.openOptionsPage();
$('forget').onclick = () => {
  chrome.storage.session.remove('mapping', () => { mapping = null; render(); $('forget').textContent = 'Forgotten ✓'; });
};
$('restore').onclick = async () => {
  const out = CG.unmask($('reply').value, mapping);
  $('reply').value = out;
  try { await navigator.clipboard.writeText(out); $('restore').textContent = 'Copied ✓'; }
  catch { $('restore').textContent = 'Restored'; }
  setTimeout(() => { $('restore').textContent = 'Restore & copy'; }, 1800);
};
