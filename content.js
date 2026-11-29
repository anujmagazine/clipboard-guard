/* Clipboard Guard: content script.
   Intercepts paste on AI chat sites, masks sensitive data, inserts the masked text.
   Nothing is sent anywhere: detection runs in this page, the token map stays in session memory. */
(function () {
  'use strict';
  if (window.__clipboardGuard) return;
  window.__clipboardGuard = true;

  const hasChrome = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync;
  let settings = JSON.parse(JSON.stringify(CG.DEFAULT_SETTINGS));
  let mapping = CG.newMapping();
  const ours = new WeakSet();

  /* ---------- state ---------- */
  function mergeSettings(s) {
    const d = CG.DEFAULT_SETTINGS;
    settings = Object.assign({}, d, s || {});
    settings.detectors = Object.assign({}, d.detectors, (s || {}).detectors || {});
    settings.sites = Object.assign({}, d.sites, (s || {}).sites || {});
  }
  if (hasChrome) {
    chrome.storage.sync.get('settings', r => mergeSettings(r.settings));
    chrome.storage.session.get('mapping', r => { if (r && r.mapping) mapping = r.mapping; });
    chrome.storage.onChanged.addListener((ch, area) => {
      if (area === 'sync' && ch.settings) mergeSettings(ch.settings.newValue);
      if (area === 'session' && ch.mapping) mapping = ch.mapping.newValue || CG.newMapping();
    });
  } else if (window.__cgDemoSettings) {
    mergeSettings(window.__cgDemoSettings);
    window.addEventListener('cg-demo-settings', () => mergeSettings(window.__cgDemoSettings));
  }

  function siteEnabled() {
    if (!settings.enabled) return false;
    const h = location.hostname;
    return !(h in settings.sites) || settings.sites[h] !== false;
  }

  function persist(items) {
    if (!hasChrome) return;
    chrome.storage.session.set({ mapping });
    chrome.storage.local.get('stats', r => {
      const st = r.stats || { total: 0, pastes: 0, byType: {} };
      st.total += items.length; st.pastes += 1;
      items.forEach(i => { st.byType[i.type] = (st.byType[i.type] || 0) + 1; });
      st.last = Date.now();
      chrome.storage.local.set({ stats: st });
    });
  }

  /* ---------- insertion ---------- */
  function editableFrom(node) {
    const el = node && node.nodeType === 1 ? node : node && node.parentElement;
    if (!el) return null;
    if (el.closest('textarea, input')) return el.closest('textarea, input');
    return el.closest('[contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]');
  }

  function insertText(target, text) {
    // 1) Re-dispatch a paste event carrying the masked text. Rich editors
    //    (ProseMirror on ChatGPT/Claude, Quill on Gemini) handle it like a real paste.
    const dt = new DataTransfer();
    dt.setData('text/plain', text);
    const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true, composed: true });
    ours.add(ev);
    target.dispatchEvent(ev);
    if (ev.defaultPrevented) return;
    // 2) Plain textareas/inputs and editors that ignore synthetic paste.
    if (!document.execCommand('insertText', false, text) && 'value' in target) {
      const s = target.selectionStart, e = target.selectionEnd;
      target.value = target.value.slice(0, s) + text + target.value.slice(e);
      target.selectionStart = target.selectionEnd = s + text.length;
      target.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
    }
  }

  function saveSelection(target) {
    if ('selectionStart' in target && target.selectionStart != null) return { s: target.selectionStart, e: target.selectionEnd };
    const sel = getSelection();
    return sel && sel.rangeCount ? { range: sel.getRangeAt(0).cloneRange() } : null;
  }
  function restoreSelection(target, saved) {
    target.focus();
    if (!saved) return;
    if (saved.range) { const sel = getSelection(); sel.removeAllRanges(); sel.addRange(saved.range); }
    else { target.selectionStart = saved.s; target.selectionEnd = saved.e; }
  }

  /* ---------- paste handler ---------- */
  function onPaste(e) {
    if (ours.has(e) || !siteEnabled()) return;
    const cd = e.clipboardData;
    if (!cd) return;
    const text = cd.getData('text/plain');
    if (!text || !text.trim()) return;
    const target = editableFrom(e.target) || editableFrom(document.activeElement);
    if (!target) return;

    const result = CG.mask(text, settings, mapping);
    if (!result.items.length) return;              // nothing sensitive: let the paste through untouched

    e.preventDefault();
    e.stopImmediatePropagation();

    if (settings.mode === 'review') {
      const saved = saveSelection(target);
      showReview(text, result, choice => {
        if (choice === 'cancel') { restoreSelection(target, saved); return; }
        restoreSelection(target, saved);
        if (choice === 'masked') { mapping = result.mapping; persist(result.items); insertText(target, result.masked); toast(result.items); }
        else insertText(target, text);
      });
    } else {
      mapping = result.mapping;
      persist(result.items);
      insertText(target, result.masked);
      toast(result.items);
    }
  }
  window.addEventListener('paste', onPaste, true);

  /* ---------- UI (shadow DOM so the host page's CSS can't touch it) ---------- */
  let host, root;
  function ui() {
    if (root) return root;
    host = document.createElement('clipboard-guard-ui');
    host.style.cssText = 'all:initial;position:fixed;z-index:2147483647;inset:auto 0 0 auto;';
    root = host.attachShadow({ mode: 'closed' });
    root.innerHTML = `<style>
      :host{all:initial}
      *{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
      .toast{position:fixed;right:20px;bottom:20px;width:340px;max-width:calc(100vw - 32px);background:#0f1f17;color:#e8f5ee;border:1px solid #2c6b4c;border-radius:14px;padding:14px 16px;box-shadow:0 12px 32px rgba(0,0,0,.35);font-size:13px;line-height:1.45;opacity:0;transform:translateY(12px);transition:opacity .2s,transform .2s}
      .toast.on{opacity:1;transform:none}
      .hd{display:flex;align-items:center;gap:8px;font-weight:650;font-size:14px}
      .shield{width:20px;height:20px;flex:none}
      .chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
      .chip{background:#1d3a2b;border:1px solid #2c6b4c;border-radius:999px;padding:2px 9px;font-size:12px}
      .row{display:flex;justify-content:space-between;align-items:center;margin-top:10px}
      button{font:inherit;cursor:pointer;border-radius:8px;border:1px solid #2c6b4c;background:transparent;color:#bfe6d0;padding:4px 10px;font-size:12px}
      button.primary{background:#2fa36b;border-color:#2fa36b;color:#04140c;font-weight:650}
      button:focus-visible{outline:2px solid #8fe0b5;outline-offset:2px}
      .list{margin-top:8px;max-height:160px;overflow:auto;font-size:12px;display:none}
      .list.on{display:block}
      .list div{display:flex;justify-content:space-between;gap:10px;padding:3px 0;border-top:1px solid #1d3a2b}
      .list .v{color:#f5c6c6;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .list .t{color:#8fe0b5;font-family:ui-monospace,Consolas,monospace;flex:none}
      .back{position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px}
      .modal{background:#fff;color:#14201a;border-radius:16px;width:720px;max-width:100%;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 60px rgba(0,0,0,.4)}
      .modal .top{padding:16px 20px;border-bottom:1px solid #e3ebe6}
      .modal .top .hd{color:#14201a}
      .modal .sub{color:#5b6b62;font-size:13px;margin-top:4px}
      .modal pre{margin:0;padding:16px 20px;overflow:auto;white-space:pre-wrap;word-break:break-word;font:13px/1.55 ui-monospace,Consolas,monospace;flex:1}
      mark{background:#d6f5e3;color:#0d5a34;border-radius:4px;padding:0 3px}
      .modal .foot{display:flex;gap:8px;justify-content:flex-end;padding:12px 20px;border-top:1px solid #e3ebe6;flex-wrap:wrap}
      .modal button{color:#14201a;border-color:#c9d6ce}
      .modal button.primary{color:#fff;background:#1f8a57;border-color:#1f8a57}
      .modal button.risky{color:#a3291f;border-color:#e8c4c0}
    </style><div id="slot"></div>`;
    (document.body || document.documentElement).appendChild(host);
    return root;
  }
  const SHIELD = '<svg class="shield" viewBox="0 0 24 24" fill="none"><path d="M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5l8-3z" fill="#2fa36b"/><path d="M8 12l3 3 5-6" stroke="#04140c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function chips(items) {
    const c = CG.summarize(items);
    return Object.keys(c).map(k => `<span class="chip">${c[k]} ${esc(CG.TYPES[k].label)}${c[k] > 1 && k !== 'PAN' && k !== 'GSTIN' && k !== 'IFSC' ? 's' : ''}</span>`).join('');
  }

  let toastTimer;
  function toast(items) {
    const r = ui();
    const slot = r.getElementById('slot');
    const uniq = []; const seen = new Set();
    items.forEach(i => { if (!seen.has(i.token)) { seen.add(i.token); uniq.push(i); } });
    slot.innerHTML = `<div class="toast" role="status" aria-live="polite">
      <div class="hd">${SHIELD}Clipboard Guard masked ${items.length} item${items.length > 1 ? 's' : ''}</div>
      <div class="chips">${chips(items)}</div>
      <div class="list">${uniq.map(i => `<div><span class="v">${esc(i.value)}</span><span class="t">${esc(i.token)}</span></div>`).join('')}</div>
      <div class="row"><button class="details">Show what was masked</button><button class="close">Dismiss</button></div>
    </div>`;
    const t = slot.firstElementChild;
    requestAnimationFrame(() => t.classList.add('on'));
    const hide = () => { t.classList.remove('on'); setTimeout(() => { if (slot.firstElementChild === t) slot.innerHTML = ''; }, 250); };
    const arm = () => { clearTimeout(toastTimer); toastTimer = setTimeout(hide, 6000); };
    t.querySelector('.close').onclick = hide;
    t.querySelector('.details').onclick = () => { const l = t.querySelector('.list'); l.classList.toggle('on'); clearTimeout(toastTimer); };
    t.onmouseenter = () => clearTimeout(toastTimer);
    t.onmouseleave = () => { if (!t.querySelector('.list.on')) arm(); };
    arm();
  }

  function showReview(original, result, done) {
    const r = ui();
    const slot = r.getElementById('slot');
    const highlighted = esc(result.masked).replace(/\[[A-Z]+_\d+\]/g, m => `<mark>${m}</mark>`);
    slot.innerHTML = `<div class="back"><div class="modal" role="dialog" aria-modal="true" aria-label="Clipboard Guard review">
      <div class="top"><div class="hd">${SHIELD}Sensitive data found in your paste</div>
      <div class="sub">This is what the AI tool will see. <span class="chips" style="display:inline-flex;margin:0 0 0 4px">${chips(result.items).replace(/class="chip"/g, 'class="chip" style="background:#eef7f1;border-color:#cfe6d8;color:#14201a"')}</span></div></div>
      <pre>${highlighted}</pre>
      <div class="foot"><button class="cancel">Cancel</button><button class="risky orig">Paste original</button><button class="primary masked">Paste masked</button></div>
    </div></div>`;
    const close = choice => { slot.innerHTML = ''; document.removeEventListener('keydown', key, true); done(choice); };
    const key = ev => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); close('cancel'); } };
    document.addEventListener('keydown', key, true);
    slot.querySelector('.cancel').onclick = () => close('cancel');
    slot.querySelector('.orig').onclick = () => close('original');
    slot.querySelector('.masked').onclick = () => close('masked');
    slot.querySelector('.back').onclick = ev => { if (ev.target.classList.contains('back')) close('cancel'); };
    slot.querySelector('.masked').focus();
  }
})();
