/* BALSONS Enterprise Upgrade Suite (v3.0)
 * Single-shift, single-manager-per-department architecture.
 * Adds: Server-Side Auth Bridge, Offline Sync Queue, Universal QR Router,
 *       Direct Camera -> Drive Vault Upload, Digital Sign-Off Pad,
 *       Role-Scoped Cross-Portal Bridge, Unified Expiry Radar, PWA Support.
 */
(function (root) {
  'use strict';

  var SKEY = 'balsons_session_v4';
  var CFG_KEY = 'balsons_ent_server_cfg_v1';
  var QUEUE_KEY = 'balsons_offline_queue_v1';
  var BRIDGE_KEY = 'balsons_bridge_v3';

  var VAULT_META = {
    hr: {
      label: 'HR Vault',
      url: 'https://drive.google.com/drive/folders/1DKZvEsFb7jUEyeIllbake9PQszGro4Jc',
      subfolders: [
        { key: 'root', label: 'HR Root Folder (01-05 Subfolders)' }
      ]
    },
    gate: {
      label: 'Gate Vault',
      url: 'https://drive.google.com/drive/folders/1Xy3SPCOCBI4ETTaWz6WPokow7360hoon',
      subfolders: [
        { key: 'challans', label: '01_Returnable_Challans_v4' },
        { key: 'inward', label: '02_Material_Inward_Logs' },
        { key: 'outward', label: '03_Material_Outward_Logs' },
        { key: 'eway', label: '04_EWay_Bills_and_Photos' },
        { key: 'daily', label: '05_Daily_Gate_Reports' }
      ]
    },
    store: {
      label: 'Store Vault',
      url: 'https://drive.google.com/drive/folders/1Mg-bu4jQPluQyGIuDdmogFmae_bC01Og',
      subfolders: [
        { key: 'tpi', label: '01_TPI_Certificates' },
        { key: 'calibration', label: '02_Calibration_Reports' },
        { key: 'slips', label: '03_Issue_and_Return_Slips' },
        { key: 'qr', label: '04_Tool_QR_Label_Sheets' },
        { key: 'audits', label: '05_Store_Stock_Audits' }
      ]
    },
    admin: {
      label: 'Admin Vault',
      url: 'https://drive.google.com/drive/folders/1VxoCMeoh-jGh4fPIN5rnoUGrgqfPbGiC',
      subfolders: [
        { key: 'audit', label: '01_Security_Audit_Logs' },
        { key: 'backups', label: '02_Database_Backups' },
        { key: 'policy', label: '03_Policy_and_Compliance' },
        { key: 'exec', label: '04_Executive_Summaries' }
      ]
    }
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function safeLSGet(k, fallback) {
    try {
      var raw = root.localStorage.getItem(k);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }

  function safeLSSet(k, val) {
    try { root.localStorage.setItem(k, JSON.stringify(val)); } catch (e) {}
  }

  // ---- Pure Helpers (exported for Node.js verification tests) ----
  function parseUniversalQR(rawText) {
    var txt = String(rawText || '').trim();
    if (!txt) return { type: 'unknown', raw: txt, id: '' };
    if (txt.charAt(0) === '{') {
      try {
        var obj = JSON.parse(txt);
        if (obj.empId || obj.employeeId || obj.EMP_ID) {
          return { type: 'employee', id: String(obj.empId || obj.employeeId || obj.EMP_ID), raw: txt, meta: obj };
        }
        if (obj.challanNo || obj.CHALLAN) {
          return { type: 'challan', id: String(obj.challanNo || obj.CHALLAN), raw: txt, meta: obj };
        }
        if (obj.toolCode || obj.TOOL_CODE || obj.sku) {
          return { type: 'tool', id: String(obj.toolCode || obj.TOOL_CODE || obj.sku), raw: txt, meta: obj };
        }
      } catch (e) {}
    }
    var chlM = txt.match(/(BHLS-CHL-[A-Z0-9\-]+)/i);
    if (chlM) return { type: 'challan', id: chlM[1].toUpperCase(), raw: txt };
    var empM = txt.match(/(?:EMP[\s:\-#]*|ID[\s:\-#]*)(BHLS-[A-Z0-9\-]+|[A-Z]{2,5}\-?\d{3,6})/i) ||
               txt.match(/^(BHLS-(?:M|D|C|EMP)-?\d+)/i);
    if (empM) return { type: 'employee', id: empM[1].toUpperCase(), raw: txt };
    var toolM = txt.match(/((?:TL|TOOL|STR|ST)-[A-Z0-9\-]+)/i);
    if (toolM) return { type: 'tool', id: toolM[1].toUpperCase(), raw: txt };
    return { type: 'generic', id: txt.slice(0, 64), raw: txt };
  }

  function isRoleAllowed(moduleRole, sessionRole) {
    if (!sessionRole) return false;
    if (moduleRole === 'admin') return sessionRole === 'admin';
    return sessionRole === moduleRole || sessionRole === 'admin';
  }

  function canAccessBridgeChannel(role, channel) {
    if (role === 'admin') return true;
    var map = {
      hr: ['hr_to_gate', 'store_to_hr'],
      gate: ['hr_to_gate', 'store_to_gate', 'gate_to_store'],
      store: ['store_to_gate', 'gate_to_store', 'store_to_hr']
    };
    return (map[role] || []).indexOf(channel) !== -1;
  }

  function computeExpiryRadar(todayISO, items) {
    var base = new Date(todayISO + 'T00:00:00Z').getTime();
    var out = { expired: [], d7: [], d15: [], d30: [] };
    (items || []).forEach(function (it) {
      if (!it || !it.dueDate) return;
      var t = new Date(String(it.dueDate).slice(0, 10) + 'T00:00:00Z').getTime();
      if (isNaN(t)) return;
      var days = Math.round((t - base) / 86400000);
      var rec = Object.assign({}, it, { daysLeft: days });
      if (days < 0) out.expired.push(rec);
      else if (days <= 7) out.d7.push(rec);
      else if (days <= 15) out.d15.push(rec);
      else if (days <= 30) out.d30.push(rec);
    });
    return out;
  }

  var apiObj = {
    parseUniversalQR: parseUniversalQR,
    isRoleAllowed: isRoleAllowed,
    canAccessBridgeChannel: canAccessBridgeChannel,
    computeExpiryRadar: computeExpiryRadar,
    VAULT_META: VAULT_META
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = apiObj;
    return;
  }
  root.BALSONS_ENT_API = apiObj;

  // ---- Browser Runtime ----
  var cfgEl = document.currentScript || document.querySelector('script[data-balsons-module]');
  var MODULE_KEY = (cfgEl && cfgEl.getAttribute('data-balsons-module')) || 'index';
  var MODULE_LABEL = (cfgEl && cfgEl.getAttribute('data-balsons-label')) || 'Portal';

  // Register PWA service worker safely
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }

  // Capture PWA install prompt
  var deferredInstallPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredInstallPrompt = e;
    var btn = document.getElementById('be-pwa-install-btn');
    if (btn) btn.style.display = 'inline-block';
  });

  function getServerCfg() {
    return safeLSGet(CFG_KEY, {
      adminScriptUrl: '',
      roleSyncToken: '',
      roleTokens: { hr: '', gate: '', store: '', admin: '' }
    });
  }

  function getSession() {
    return safeLSGet(SKEY, null);
  }

  function getBridge() {
    return safeLSGet(BRIDGE_KEY, {
      hr_to_gate: [],
      store_to_gate: [],
      gate_to_store: [],
      store_to_hr: [],
      updatedAt: ''
    });
  }

  function saveBridge(b) {
    b.updatedAt = new Date().toISOString();
    safeLSSet(BRIDGE_KEY, b);
  }

  function toast(msg) {
    var old = document.querySelector('.be-toast');
    if (old) old.remove();
    var el = document.createElement('div');
    el.className = 'be-toast';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.remove(); }, 2800);
  }

  function getQueue() { return safeLSGet(QUEUE_KEY, []); }
  function setQueue(q) {
    safeLSSet(QUEUE_KEY, q);
    updateDockStatus();
  }

  function enqueueRequest(req) {
    var q = getQueue();
    q.push(Object.assign({}, req, { queuedAt: new Date().toISOString() }));
    setQueue(q);
    toast('Offline: queued (' + q.length + ' pending sync)');
  }

  async function apiPost(payload, queueIfOffline) {
    var cfg = getServerCfg();
    var sess = getSession() || {};
    var body = Object.assign({}, payload, {
      token: sess.serverToken || '',
      syncToken: cfg.roleSyncToken || (cfg.roleTokens && cfg.roleTokens[sess.role || MODULE_KEY]) || '',
      device: (navigator.userAgent || 'web').slice(0, 120)
    });
    if (!cfg.adminScriptUrl) {
      return { ok: false, localOnly: true, error: 'Admin DB Web App URL not configured yet (set in Admin → Bridge / Server).' };
    }
    if (!navigator.onLine) {
      if (queueIfOffline) enqueueRequest({ url: cfg.adminScriptUrl, body: body });
      return { ok: false, offline: true, queued: !!queueIfOffline };
    }
    try {
      var res = await fetch(cfg.adminScriptUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(body)
      });
      var data = await res.json();
      return data;
    } catch (e) {
      if (queueIfOffline) enqueueRequest({ url: cfg.adminScriptUrl, body: body });
      return { ok: false, offline: true, error: String(e.message || e) };
    }
  }

  async function flushOfflineQueue() {
    if (!navigator.onLine) return;
    var q = getQueue();
    if (!q.length) return;
    var keep = [];
    var sent = 0;
    for (var i = 0; i < q.length; i++) {
      try {
        var r = await fetch(q[i].url, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(q[i].body)
        });
        var j = await r.json();
        if (j && j.ok) sent++;
        else keep.push(q[i]);
      } catch (e) {
        keep.push(q[i]);
      }
    }
    setQueue(keep);
    if (sent > 0) toast('Synced ' + sent + ' offline item(s) to Admin DB');
  }

  function updateDockStatus() {
    var dot = document.getElementById('bed-net-dot');
    var qb = document.getElementById('bed-q-badge');
    var qLen = getQueue().length;
    if (dot) dot.className = navigator.onLine ? 'bed-dot' : 'bed-dot offline';
    if (qb) {
      if (qLen > 0) { qb.style.display = 'inline-block'; qb.textContent = qLen + ' queued'; }
      else qb.style.display = 'none';
    }
  }

  window.addEventListener('online', function () { updateDockStatus(); flushOfflineQueue(); });
  window.addEventListener('offline', updateDockStatus);

  // ---- Session Guard (for hr.html, gate.html, store.html) ----
  if (MODULE_KEY !== 'index') {
    var sess = getSession();
    if (!sess || !isRoleAllowed(MODULE_KEY, sess.role)) {
      try { root.localStorage.removeItem(SKEY); } catch (e) {}
      window.location.replace('./index.html');
      return;
    }
    var idleMs = Math.max(2, Number(sess.idleMin || 15)) * 60 * 1000;
    var lastAct = Date.now();
    var bump = function () {
      lastAct = Date.now();
      sess.lastActive = lastAct;
      safeLSSet(SKEY, sess);
    };
    ['click', 'keydown', 'mousemove', 'touchstart', 'scroll'].forEach(function (ev) {
      window.addEventListener(ev, bump, { passive: true });
    });
    setInterval(function () {
      if (Date.now() - lastAct > idleMs) lockNow();
    }, 15000);
  }

  function lockNow() {
    var sess = getSession();
    if (sess && sess.serverToken) apiPost({ action: 'logout' }, false);
    try { root.localStorage.removeItem(SKEY); } catch (e) {}
    window.location.replace('./index.html');
  }

  // ---- Collect Cross-Portal Expiry Items from Local Storage ----
  function collectLocalExpiryItems() {
    var items = [];
    var hr = safeLSGet('balsons_hr_portal_v2', null);
    if (hr && Array.isArray(hr.employees)) {
      hr.employees.forEach(function (e) {
        if (e.medicalExpiry || e.medExpiry) items.push({ module: 'HR', ref: e.empId || e.name, label: (e.name || 'Employee') + ' Medical', dueDate: e.medicalExpiry || e.medExpiry });
        if (e.idExpiry || e.gatePassExpiry) items.push({ module: 'HR', ref: e.empId || e.name, label: (e.name || 'Employee') + ' Gate/ID Pass', dueDate: e.idExpiry || e.gatePassExpiry });
      });
    }
    var g = safeLSGet('balsons_gate_entry_v1', null);
    if (g && Array.isArray(g.challans)) {
      g.challans.forEach(function (c) {
        if (String(c.status || '').toLowerCase() !== 'closed' && (c.dueDate || c.returnDate)) {
          items.push({ module: 'Gate', ref: c.challanNo || c.id || 'Challan', label: 'Returnable Challan Due', dueDate: c.dueDate || c.returnDate });
        }
      });
    }
    var s = safeLSGet('balsons_store_portal_v2', null);
    if (s && Array.isArray(s.tools)) {
      s.tools.forEach(function (t) {
        if (t.tpiExpiry || t.tpiDue) items.push({ module: 'Store', ref: t.code || t.id || t.name, label: (t.name || 'Tool') + ' TPI Cert', dueDate: t.tpiExpiry || t.tpiDue });
        if (t.calExpiry || t.calDue) items.push({ module: 'Store', ref: t.code || t.id || t.name, label: (t.name || 'Tool') + ' Calibration', dueDate: t.calExpiry || t.calDue });
      });
    }
    return items;
  }

  // ---- Generic Modal Shell ----
  function openModal(title, bodyHtml, onMount) {
    closeModal();
    var bd = document.createElement('div');
    bd.className = 'be-backdrop';
    bd.id = 'be-active-modal';
    bd.innerHTML =
      '<div class="be-modal" role="dialog" aria-modal="true">' +
        '<div class="be-modal-hd"><h3>' + esc(title) + '</h3><button type="button" class="be-modal-close" id="be-m-close">&times;</button></div>' +
        '<div class="be-modal-bd" id="be-m-body">' + bodyHtml + '</div>' +
      '</div>';
    document.body.appendChild(bd);
    bd.addEventListener('click', function (e) { if (e.target === bd) closeModal(); });
    document.getElementById('be-m-close').addEventListener('click', closeModal);
    if (typeof onMount === 'function') onMount(document.getElementById('be-m-body'));
  }
  function closeModal() {
    var m = document.getElementById('be-active-modal');
    if (m) m.remove();
  }

  // ---- 1. UNIVERSAL QR COMMAND SCANNER ----
  function openQRModal() {
    openModal('Universal QR Command Scanner',
      '<div class="be-card">' +
        '<p style="margin:0 0 8px;">Scan or paste any <b>Employee ID QR</b>, <b>Tool QR</b>, or <b>Challan v4 QR</b> (`BHLS-CHL-...`).</p>' +
        '<div class="be-field"><label>QR Text / ID</label><input type="text" id="be-qr-input" placeholder="e.g. BHLS-CHL-26-27-0001 or EMP-101 or TL-004"></div>' +
        '<div class="be-btn-row">' +
          '<button type="button" class="be-btn" id="be-qr-check">Lookup QR</button>' +
          '<button type="button" class="be-btn be-btn-dark" id="be-qr-cam">Start Camera</button>' +
        '</div>' +
        '<video id="be-qr-video" style="display:none;width:100%;max-height:220px;border-radius:10px;margin-top:10px;background:#000;" playsinline muted></video>' +
      '</div>' +
      '<div id="be-qr-result"></div>',
      function () {
        var stream = null;
        var stopCam = function () {
          if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
          var v = document.getElementById('be-qr-video');
          if (v) v.style.display = 'none';
        };
        document.getElementById('be-m-close').addEventListener('click', stopCam);

        function lookup(val) {
          var parsed = parseUniversalQR(val);
          var br = getBridge();
          var resEl = document.getElementById('be-qr-result');
          var html = '<div class="be-card"><b>Detected:</b> <span class="be-pill">' + esc(parsed.type.toUpperCase()) + '</span> &nbsp;<b>' + esc(parsed.id) + '</b>';
          if (parsed.type === 'employee') {
            var emp = (br.hr_to_gate || []).find(function (r) { return String(r.empId).toUpperCase() === parsed.id; });
            var clr = (br.store_to_hr || []).find(function (r) { return String(r.empId).toUpperCase() === parsed.id; });
            if (emp) {
              var cls = emp.status === 'ACTIVE' ? 'be-pill-ok' : 'be-pill-bad';
              html += '<div style="margin-top:8px;">HR Gate Pass: <span class="be-pill ' + cls + '">' + esc(emp.status) + '</span> &bull; ' + esc(emp.name) + ' (' + esc(emp.dept || '-') + ')</div>';
            } else {
              html += '<div style="margin-top:8px;color:#64748b;">Not yet in HR→Gate bridge list (open Bridge → Publish HR Roster).</div>';
            }
            if (clr && Number(clr.openToolsCount) > 0) {
              html += '<div style="margin-top:6px;"><span class="be-pill be-pill-bad">HOLD EXIT</span> ' + esc(clr.openToolsCount) + ' unreturned tool(s) in Store custody.</div>';
            } else if (clr) {
              html += '<div style="margin-top:6px;"><span class="be-pill be-pill-ok">STORE CLEARED</span> 0 unreturned tools.</div>';
            }
          } else if (parsed.type === 'tool') {
            var gp = (br.store_to_gate || []).filter(function (p) { return String(p.toolCode).toUpperCase() === parsed.id; });
            html += '<div style="margin-top:8px;">Gate Passes found: <b>' + gp.length + '</b></div>';
            if (gp.length) {
              html += '<div style="font-size:11.5px;margin-top:4px;">Latest: ' + esc(gp[gp.length - 1].passId) + ' — <span class="be-pill">' + esc(gp[gp.length - 1].status) + '</span></div>';
            }
          } else if (parsed.type === 'challan') {
            var ret = (br.gate_to_store || []).find(function (r) { return String(r.challanNo).toUpperCase() === parsed.id; });
            html += '<div style="margin-top:8px;">Return Status: ' + (ret ? '<span class="be-pill be-pill-ok">CLOSED / RETURNED</span>' : '<span class="be-pill be-pill-warn">OPEN / NOT IN BRIDGE</span>') + '</div>';
          }
          html += '</div>';
          resEl.innerHTML = html;
        }

        document.getElementById('be-qr-check').addEventListener('click', function () {
          lookup(document.getElementById('be-qr-input').value);
        });
        document.getElementById('be-qr-cam').addEventListener('click', async function () {
          if (!('BarcodeDetector' in window) || !navigator.mediaDevices) {
            toast('Camera QR detector not supported on this browser — paste QR text above.');
            return;
          }
          try {
            stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
            var vid = document.getElementById('be-qr-video');
            vid.srcObject = stream;
            vid.style.display = 'block';
            await vid.play();
            var det = new BarcodeDetector({ formats: ['qr_code', 'code_128', 'ean_13'] });
            var scan = async function () {
              if (!stream) return;
              try {
                var hits = await det.detect(vid);
                if (hits && hits.length) {
                  var val = hits[0].rawValue;
                  document.getElementById('be-qr-input').value = val;
                  lookup(val);
                  stopCam();
                  return;
                }
              } catch (e) {}
              requestAnimationFrame(scan);
            };
            requestAnimationFrame(scan);
          } catch (e) {
            toast('Camera access blocked: ' + (e.message || 'denied'));
          }
        });
      }
    );
  }

  // ---- 2. DIRECT CAMERA -> DRIVE VAULT UPLOAD ----
  function openCameraVaultModal() {
    var sess = getSession() || { role: MODULE_KEY === 'index' ? 'admin' : MODULE_KEY };
    var role = sess.role || (MODULE_KEY === 'index' ? 'admin' : MODULE_KEY);
    var vm = VAULT_META[role] || VAULT_META.admin;
    var opts = vm.subfolders.map(function (s) {
      return '<option value="' + esc(s.key) + '">' + esc(s.label) + '</option>';
    }).join('');

    openModal('Direct Camera -> ' + vm.label + ' Upload',
      '<div class="be-card">' +
        '<p style="margin:0 0 8px;">Photos upload straight into <b>' + esc(vm.label) + '</b> via Apps Script (or queue offline until signal returns).</p>' +
        '<div class="be-field"><label>Target Subfolder (Role-Scoped)</label><select id="be-up-sub">' + opts + '</select></div>' +
        '<div class="be-field"><label>Reference ID (Challan / Emp ID / Tool Code)</label><input type="text" id="be-up-ref" placeholder="e.g. BHLS-CHL-26-27-0001"></div>' +
        '<div class="be-field"><label>Capture Photo or Pick PDF</label><input type="file" id="be-up-file" accept="image/*,application/pdf" capture="environment"></div>' +
        '<div class="be-btn-row">' +
          '<button type="button" class="be-btn" id="be-up-go">Upload to Drive Vault</button>' +
          '<a class="be-btn be-btn-soft" href="' + esc(vm.url) + '" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">Open Vault Folder &#8599;</a>' +
        '</div>' +
      '</div>' +
      '<div id="be-up-out"></div>',
      function () {
        document.getElementById('be-up-go').addEventListener('click', function () {
          var fInput = document.getElementById('be-up-file');
          var file = fInput.files && fInput.files[0];
          if (!file) { toast('Please select or capture a file first.'); return; }
          var sub = document.getElementById('be-up-sub').value;
          var refId = document.getElementById('be-up-ref').value.trim();
          var outEl = document.getElementById('be-up-out');
          outEl.innerHTML = '<div class="be-card">Processing...</div>';

          var reader = new FileReader();
          reader.onload = function () {
            var processAndSend = async function (b64, mime, fname) {
              var res = await apiPost({
                action: 'uploadVaultFile',
                role: role,
                subfolderKey: sub,
                refId: refId,
                fileName: fname,
                mimeType: mime,
                base64: b64
              }, true);
              if (res && res.ok) {
                outEl.innerHTML = '<div class="be-card"><span class="be-pill be-pill-ok">UPLOADED</span> <b>' + esc(res.fileName) + '</b><br><a href="' + esc(res.viewUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(res.viewUrl) + '</a></div>';
                toast('Saved to Google Drive Vault!');
              } else if (res && res.queued) {
                outEl.innerHTML = '<div class="be-card"><span class="be-pill be-pill-warn">QUEUED OFFLINE</span> Will auto-upload when internet returns.</div>';
              } else {
                outEl.innerHTML = '<div class="be-card"><span class="be-pill be-pill-bad">NOT SENT</span> ' + esc((res && res.error) || 'Configure Admin DB URL in Bridge → Server Config.') + '</div>';
              }
            };

            if (file.type && file.type.indexOf('image/') === 0) {
              var img = new Image();
              img.onload = function () {
                var maxW = 1400;
                var sc = img.width > maxW ? (maxW / img.width) : 1;
                var c = document.createElement('canvas');
                c.width = Math.round(img.width * sc);
                c.height = Math.round(img.height * sc);
                c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                processAndSend(c.toDataURL('image/jpeg', 0.80), 'image/jpeg', file.name.replace(/\.[^.]+$/, '') + '.jpg');
              };
              img.src = reader.result;
            } else {
              processAndSend(reader.result, file.type || 'application/pdf', file.name);
            }
          };
          reader.readAsDataURL(file);
        });
      }
    );
  }

  // ---- 3. DIGITAL SIGN-OFF PAD ----
  function openSignPadModal() {
    var sess = getSession() || { role: MODULE_KEY === 'index' ? 'admin' : MODULE_KEY };
    var role = sess.role || (MODULE_KEY === 'index' ? 'admin' : MODULE_KEY);
    openModal('Digital Sign-Off Pad (Challan / Slip)',
      '<div class="be-card">' +
        '<div class="be-field"><label>Signer Name (Driver / Worker / Supervisor)</label><input type="text" id="be-sig-name" placeholder="Full name"></div>' +
        '<div class="be-field"><label>Reference ID (Challan / Slip No)</label><input type="text" id="be-sig-ref" placeholder="e.g. BHLS-CHL-26-27-0001"></div>' +
        '<canvas id="be-sig-cv" class="be-sig-canvas" width="540" height="170"></canvas>' +
        '<div class="be-btn-row">' +
          '<button type="button" class="be-btn be-btn-soft" id="be-sig-clr">Clear</button>' +
          '<button type="button" class="be-btn be-btn-dark" id="be-sig-dl">Download PNG</button>' +
          '<button type="button" class="be-btn" id="be-sig-up">Save to Drive Vault</button>' +
        '</div>' +
      '</div>',
      function () {
        var cv = document.getElementById('be-sig-cv');
        var ctx = cv.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#003B47';
        var drawing = false;
        var pos = function (e) {
          var r = cv.getBoundingClientRect();
          var cx = e.touches ? e.touches[0].clientX : e.clientX;
          var cy = e.touches ? e.touches[0].clientY : e.clientY;
          return { x: (cx - r.left) * (cv.width / r.width), y: (cy - r.top) * (cv.height / r.height) };
        };
        var start = function (e) { drawing = true; var p = pos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); e.preventDefault(); };
        var move = function (e) { if (!drawing) return; var p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); e.preventDefault(); };
        var end = function () { drawing = false; };
        cv.addEventListener('mousedown', start); cv.addEventListener('mousemove', move); window.addEventListener('mouseup', end);
        cv.addEventListener('touchstart', start, { passive: false }); cv.addEventListener('touchmove', move, { passive: false }); cv.addEventListener('touchend', end);

        document.getElementById('be-sig-clr').addEventListener('click', function () {
          ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, cv.width, cv.height);
        });
        document.getElementById('be-sig-dl').addEventListener('click', function () {
          var name = (document.getElementById('be-sig-name').value || 'signature').replace(/[^\w\-]/g, '_');
          var ref = (document.getElementById('be-sig-ref').value || 'DOC').replace(/[^\w\-]/g, '_');
          var a = document.createElement('a');
          a.download = ref + '_' + name + '_sig.png';
          a.href = cv.toDataURL('image/png');
          a.click();
        });
        document.getElementById('be-sig-up').addEventListener('click', async function () {
          var name = (document.getElementById('be-sig-name').value || 'signer').replace(/[^\w\-]/g, '_');
          var ref = document.getElementById('be-sig-ref').value.trim() || 'SIG';
          var sub = role === 'gate' ? 'challans' : (role === 'store' ? 'slips' : 'root');
          var res = await apiPost({
            action: 'uploadVaultFile',
            role: role,
            subfolderKey: sub,
            refId: ref,
            fileName: 'SIG_' + name + '.png',
            mimeType: 'image/png',
            base64: cv.toDataURL('image/png')
          }, true);
          if (res && res.ok) toast('Signature saved to Drive Vault!');
          else if (res && res.queued) toast('Offline: signature queued for upload.');
          else toast((res && res.error) || 'Configure Admin DB URL to upload directly.');
        });
      }
    );
  }

  // ---- 4. CROSS-PORTAL BRIDGE & SERVER CONFIG MODAL ----
  function openBridgeModal() {
    var sess = getSession() || { role: MODULE_KEY === 'index' ? 'admin' : MODULE_KEY };
    var role = sess.role || (MODULE_KEY === 'index' ? 'admin' : MODULE_KEY);
    var br = getBridge();
    var cfg = getServerCfg();
    var today = new Date().toISOString().slice(0, 10);
    var radar = computeExpiryRadar(today, collectLocalExpiryItems());

    var html = '';

    if (role === 'admin' || role === 'hr') {
      var holds = (br.store_to_hr || []).filter(function (x) { return Number(x.openToolsCount) > 0; });
      html += '<div class="be-card"><b>HR &harr; Gate / Store Bridge</b><br>' +
        '<span style="color:#4b6068;font-size:11.5px;">Publishes only safe fields (<code>empId, name, dept, status</code>) — never salary or Aadhaar.</span>' +
        '<div class="be-btn-row"><button type="button" class="be-btn" id="be-br-pub-hr">Publish HR Active/Exited List &rarr; Gate</button></div>' +
        '<div style="margin-top:8px;"><b>Store Exit-Clearance Holds:</b> ' + holds.length + '</div>' +
        (holds.length ? '<table class="be-tbl"><tr><th>Emp ID</th><th>Unreturned Tools</th><th>Status</th></tr>' +
          holds.map(function (h) { return '<tr><td>' + esc(h.empId) + '</td><td>' + esc(h.openToolsCount) + '</td><td><span class="be-pill be-pill-bad">HOLD EXIT</span></td></tr>'; }).join('') +
          '</table>' : '') +
      '</div>';
    }

    if (role === 'admin' || role === 'gate') {
      var passes = (br.store_to_gate || []).slice(-10).reverse();
      html += '<div class="be-card"><b>Main Gate &harr; HR / Store Bridge</b>' +
        '<div style="margin-top:4px;font-size:11.5px;">HR Pass Records Loaded: <b>' + (br.hr_to_gate || []).length + '</b></div>' +
        '<div style="margin-top:6px;"><b>Pending Store Returnable Tool Passes:</b></div>' +
        (passes.length ? '<table class="be-tbl"><tr><th>Pass ID</th><th>Tool</th><th>Qty</th><th>Status</th><th>Action</th></tr>' +
          passes.map(function (p) {
            var btn = p.status === 'PENDING_GATE'
              ? '<button type="button" class="be-btn be-btn-soft" data-close-pass="' + esc(p.passId) + '" style="padding:3px 7px;font-size:10.5px;">Mark Returned</button>'
              : '<span class="be-pill be-pill-ok">CLOSED</span>';
            return '<tr><td>' + esc(p.passId) + '</td><td>' + esc(p.toolCode) + ' ' + esc(p.toolName || '') + '</td><td>' + esc(p.qty) + '</td><td>' + esc(p.status) + '</td><td>' + btn + '</td></tr>';
          }).join('') + '</table>' : '<div style="color:#64748b;font-size:11.5px;margin-top:4px;">No pending Store tool passes yet.</div>') +
      '</div>';
    }

    if (role === 'admin' || role === 'store') {
      var rets = (br.gate_to_store || []).slice(-8).reverse();
      html += '<div class="be-card"><b>Store &harr; Gate / HR Bridge</b>' +
        '<div class="be-btn-row">' +
          '<button type="button" class="be-btn" id="be-br-draft-gp">+ Draft Returnable Tool Gate Pass</button>' +
          '<button type="button" class="be-btn be-btn-dark" id="be-br-pub-clr">Sync Tool Clearance &rarr; HR</button>' +
        '</div>' +
        '<div style="margin-top:8px;"><b>Gate-Closed Returns (Release Stock):</b> ' + rets.length + '</div>' +
        (rets.length ? '<table class="be-tbl"><tr><th>Challan</th><th>Pass</th><th>Tool</th><th>Qty</th></tr>' +
          rets.map(function (r) { return '<tr><td>' + esc(r.challanNo) + '</td><td>' + esc(r.passId) + '</td><td>' + esc(r.toolCode) + '</td><td>' + esc(r.qty) + '</td></tr>'; }).join('') +
          '</table>' : '') +
      '</div>';
    }

    if (role === 'admin') {
      html += '<div class="be-card"><b>Unified 30 / 15 / 7-Day Expiry Radar</b><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">' +
        '<span class="be-pill be-pill-bad">Expired: ' + radar.expired.length + '</span>' +
        '<span class="be-pill be-pill-bad">&le;7d: ' + radar.d7.length + '</span>' +
        '<span class="be-pill be-pill-warn">&le;15d: ' + radar.d15.length + '</span>' +
        '<span class="be-pill">&le;30d: ' + radar.d30.length + '</span>' +
      '</div></div>';

      html += '<div class="be-card"><b>Server-Side Auth, Triggers &amp; PWA</b>' +
        '<div class="be-field"><label>BALSONS Admin DB Web App URL (v2.0)</label><input type="url" id="be-cfg-url" value="' + esc(cfg.adminScriptUrl || '') + '" placeholder="https://script.google.com/macros/s/.../exec"></div>' +
        '<div class="be-field"><label>Role Sync Token (optional override)</label><input type="text" id="be-cfg-tok" value="' + esc(cfg.roleSyncToken || '') + '" placeholder="sync_admin_..."></div>' +
        '<div class="be-btn-row">' +
          '<button type="button" class="be-btn" id="be-cfg-save">Save Server Config</button>' +
          '<button type="button" class="be-btn be-btn-soft" id="be-adm-verify">Verify Audit Chain</button>' +
          '<button type="button" class="be-btn be-btn-soft" id="be-adm-digest">Run Daily Digest</button>' +
          '<button type="button" class="be-btn be-btn-dark" id="be-adm-backup">Run Weekly Backup</button>' +
          '<button type="button" class="be-btn" id="be-pwa-install-btn" style="display:' + (deferredInstallPrompt ? 'inline-block' : 'none') + ';">Install App (PWA)</button>' +
        '</div>' +
      '</div>';
    } else {
      html += '<div class="be-card"><b>Server Sync Config (' + esc(role.toUpperCase()) + ')</b>' +
        '<div class="be-field"><label>Admin DB Web App URL</label><input type="url" id="be-cfg-url" value="' + esc(cfg.adminScriptUrl || '') + '" placeholder="https://script.google.com/macros/s/.../exec"></div>' +
        '<div class="be-field"><label>' + esc(role.toUpperCase()) + ' Role-Scoped Sync Token</label><input type="text" id="be-cfg-tok" value="' + esc(cfg.roleSyncToken || '') + '" placeholder="sync_' + esc(role) + '_..."></div>' +
        '<div class="be-btn-row"><button type="button" class="be-btn" id="be-cfg-save">Save Config</button></div>' +
      '</div>';
    }

    openModal('Cross-Portal Bridge & Controls (' + role.toUpperCase() + ')', html, function () {
      var pubHr = document.getElementById('be-br-pub-hr');
      if (pubHr) pubHr.addEventListener('click', async function () {
        var hr = safeLSGet('balsons_hr_portal_v2', {});
        var emps = Array.isArray(hr.employees) ? hr.employees : [];
        var clean = emps.map(function (e) {
          return {
            empId: e.empId || e.id || '',
            name: e.name || e.fullName || '',
            dept: e.dept || e.department || e.category || '',
            status: (String(e.status || 'ACTIVE').toUpperCase().indexOf('EXIT') !== -1 || String(e.status || '').toUpperCase().indexOf('TERM') !== -1) ? 'EXITED' : 'ACTIVE'
          };
        }).filter(function (x) { return x.empId; });
        var b = getBridge(); b.hr_to_gate = clean; saveBridge(b);
        toast('Published ' + clean.length + ' sanitized employee passes locally.');
        await apiPost({ action: 'pushBridge', channel: 'hr_to_gate', replace: true, items: clean }, true);
      });

      var draftGp = document.getElementById('be-br-draft-gp');
      if (draftGp) draftGp.addEventListener('click', async function () {
        var toolCode = prompt('Tool Code (e.g. TL-004):');
        if (!toolCode) return;
        var toolName = prompt('Tool Name:', 'Welding Machine') || 'Tool';
        var qty = Number(prompt('Quantity:', '1') || 1);
        var issuedTo = prompt('Issued To (Name / Emp ID):', '') || '';
        var pass = { passId: 'GP-' + String(Date.now()).slice(-6), toolCode: toolCode.trim().toUpperCase(), toolName: toolName.trim(), qty: qty, issuedTo: issuedTo.trim(), status: 'PENDING_GATE', challanNo: '' };
        var b = getBridge(); b.store_to_gate = b.store_to_gate || []; b.store_to_gate.push(pass); saveBridge(b);
        toast('Drafted Gate Pass ' + pass.passId);
        await apiPost({ action: 'pushBridge', channel: 'store_to_gate', items: [pass] }, true);
        openBridgeModal();
      });

      var pubClr = document.getElementById('be-br-pub-clr');
      if (pubClr) pubClr.addEventListener('click', async function () {
        var s = safeLSGet('balsons_store_portal_v2', {});
        var loans = Array.isArray(s.loans) ? s.loans : (Array.isArray(s.custodyLoans) ? s.custodyLoans : []);
        var counts = {};
        loans.forEach(function (l) {
          if (String(l.status || '').toLowerCase() === 'returned') return;
          var eid = String(l.empId || l.employeeId || '').trim().toUpperCase();
          if (eid) counts[eid] = (counts[eid] || 0) + 1;
        });
        var rows = Object.keys(counts).map(function (eid) { return { empId: eid, openToolsCount: counts[eid], status: 'HOLD_EXIT' }; });
        var b = getBridge(); b.store_to_hr = rows; saveBridge(b);
        toast('Synced ' + rows.length + ' exit-clearance hold(s) to HR.');
        await apiPost({ action: 'pushBridge', channel: 'store_to_hr', replace: true, items: rows }, true);
      });

      document.querySelectorAll('[data-close-pass]').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var pid = btn.getAttribute('data-close-pass');
          var chl = prompt('Returnable Challan No (e.g. BHLS-CHL-26-27-0001):', 'BHLS-CHL-26-27-0001') || '';
          var b = getBridge();
          var rec = null;
          (b.store_to_gate || []).forEach(function (p) {
            if (p.passId === pid) { p.status = 'CLOSED'; p.challanNo = chl; rec = p; }
          });
          if (rec) {
            b.gate_to_store = b.gate_to_store || [];
            var retItem = { challanNo: chl, passId: pid, toolCode: rec.toolCode, qty: rec.qty, closedAt: new Date().toISOString() };
            b.gate_to_store.push(retItem);
            saveBridge(b);
            toast('Marked ' + pid + ' returned -> Store stock notified.');
            await apiPost({ action: 'pushBridge', channel: 'gate_to_store', items: [retItem] }, true);
          }
          openBridgeModal();
        });
      });

      var saveBtn = document.getElementById('be-cfg-save');
      if (saveBtn) saveBtn.addEventListener('click', function () {
        var c = getServerCfg();
        c.adminScriptUrl = document.getElementById('be-cfg-url').value.trim();
        c.roleSyncToken = document.getElementById('be-cfg-tok').value.trim();
        safeLSSet(CFG_KEY, c);
        toast('Server sync config saved.');
        flushOfflineQueue();
      });

      var vBtn = document.getElementById('be-adm-verify');
      if (vBtn) vBtn.addEventListener('click', async function () {
        var c = getServerCfg();
        if (!c.adminScriptUrl) { toast('Set Admin DB Web App URL first.'); return; }
        var s = getSession() || {};
        var r = await fetch(c.adminScriptUrl + '?action=verifyAuditChain&token=' + encodeURIComponent(s.serverToken || '') + '&syncToken=' + encodeURIComponent(c.roleSyncToken || '')).then(function (x) { return x.json(); }).catch(function () { return null; });
        toast(r && r.ok ? (r.intact ? 'Audit chain INTACT (' + r.rows + ' rows)' : 'ALERT: chain broken at #' + r.brokenAtSeq) : 'Could not verify chain');
      });

      var dBtn = document.getElementById('be-adm-digest');
      if (dBtn) dBtn.addEventListener('click', async function () {
        var r = await apiPost({ action: 'runDigest' }, false);
        toast(r && r.ok ? (r.emailed ? 'Daily digest emailed!' : 'Digest generated (set ADMIN_ALERT_EMAIL).') : ((r && r.error) || 'Failed'));
      });

      var bkBtn = document.getElementById('be-adm-backup');
      if (bkBtn) bkBtn.addEventListener('click', async function () {
        var r = await apiPost({ action: 'runBackup' }, false);
        toast(r && r.ok ? 'Backup saved to Admin Vault!' : ((r && r.error) || 'Failed'));
      });

      var pwaBtn = document.getElementById('be-pwa-install-btn');
      if (pwaBtn) pwaBtn.addEventListener('click', async function () {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        pwaBtn.style.display = 'none';
      });
    });
  }

  // ---- Mount Floating Control Dock ----
  function mountDock() {
    if (document.getElementById('balsons-ent-dock')) return;
    var sess = getSession();
    // On index.html login screen, don't clutter with lock/vault dock until logged in
    if (MODULE_KEY === 'index' && !sess) return;
    var role = (sess && sess.role) || (MODULE_KEY === 'index' ? 'admin' : MODULE_KEY);
    var vm = VAULT_META[role] || VAULT_META.admin;
    var roleText = (sess && sess.role === 'admin' && MODULE_KEY !== 'index') ? ('Admin -> ' + MODULE_LABEL) : MODULE_LABEL;

    var dock = document.createElement('div');
    dock.id = 'balsons-ent-dock';
    dock.setAttribute('aria-label', 'BALSONS Enterprise Controls');
    dock.innerHTML =
      '<span class="bed-dot' + (navigator.onLine ? '' : ' offline') + '" id="bed-net-dot" title="Online/Offline status"></span>' +
      '<span class="bed-role bed-hide-sm">' + esc(roleText) + '</span>' +
      '<span class="bed-qbadge" id="bed-q-badge"></span>' +
      (sess && sess.role === 'admin' && MODULE_KEY !== 'index' ? '<a class="bed-admin" href="./index.html#admin">&larr; Admin</a>' : '') +
      '<button type="button" id="bed-btn-qr" title="Universal QR Scanner">QR</button>' +
      '<button type="button" id="bed-btn-cam" title="Camera -> Drive Vault Upload">Cam</button>' +
      '<button type="button" id="bed-btn-sig" title="Digital Sign-Off Pad">Sign</button>' +
      '<button type="button" id="bed-btn-bridge" title="Cross-Portal Bridge & Controls">Bridge</button>' +
      '<a class="bed-hide-sm" href="' + esc(vm.url) + '" target="_blank" rel="noopener noreferrer">' + esc(vm.label) + ' &#8599;</a>' +
      '<button type="button" id="bed-btn-lock" class="bed-lock">Lock</button>';
    document.body.appendChild(dock);

    document.getElementById('bed-btn-qr').addEventListener('click', openQRModal);
    document.getElementById('bed-btn-cam').addEventListener('click', openCameraVaultModal);
    document.getElementById('bed-btn-sig').addEventListener('click', openSignPadModal);
    document.getElementById('bed-btn-bridge').addEventListener('click', openBridgeModal);
    document.getElementById('bed-btn-lock').addEventListener('click', lockNow);
    updateDockStatus();
  }

  root.__balsonsOpenBridge = openBridgeModal;
  root.__balsonsOpenQR = openQRModal;
  root.__balsonsOpenCam = openCameraVaultModal;
  root.__balsonsOpenSign = openSignPadModal;
  root.__balsonsMountDock = mountDock;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountDock);
  } else {
    mountDock();
  }
})(typeof window !== 'undefined' ? window : globalThis);
