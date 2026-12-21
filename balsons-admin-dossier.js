/* BALSONS Admin Refined Compressed Dropdown Nav + Itemised 360° Dossier */
(function (root) {
  'use strict';

  var VAULT_ITEMS = [
    { id: 'VLT-HR', name: 'HR Vault (Employee Docs)', url: 'https://drive.google.com/drive/folders/1DKZvEsFb7jUEyeIllbake9PQszGro4Jc', desc: '01_Monthly · 02_Daily · 03_Contract · 04_Pending · 05_Compliance', role: 'HR' },
    { id: 'VLT-GATE', name: 'Main Gate Documents Vault', url: 'https://drive.google.com/drive/folders/1Xy3SPCOCBI4ETTaWz6WPokow7360hoon', desc: '01_Returnable_Challans · 02_Inward · 03_Outward · 04_EWay_Bills · 05_Daily_Reports', role: 'Gate' },
    { id: 'VLT-STORE', name: 'Store Documents Vault', url: 'https://drive.google.com/drive/folders/1Mg-bu4jQPluQyGIuDdmogFmae_bC01Og', desc: '01_TPI · 02_Calibration · 03_Issue_Return_Slips · 04_QR_Labels · 05_Audits', role: 'Store' },
    { id: 'VLT-ADMIN', name: 'Admin Master Vault', url: 'https://drive.google.com/drive/folders/1VxoCMeoh-jGh4fPIN5rnoUGrgqfPbGiC', desc: '01_Security_Audit_Logs · 02_Database_Backups · 03_Policy · 04_Executive_Summaries', role: 'Admin' }
  ];

  var state = { filterType: 'all', filterStatus: 'all', query: '', records: [] };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function lsJson(k, fb) {
    try { var r = localStorage.getItem(k); return r ? JSON.parse(r) : fb; } catch (e) { return fb; }
  }
  function daysUntil(dateStr) {
    if (!dateStr) return null;
    var t = new Date(String(dateStr).slice(0, 10) + 'T00:00:00Z').getTime();
    if (isNaN(t)) return null;
    var today = new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00Z').getTime();
    return Math.round((t - today) / 86400000);
  }

  function buildUnifiedDossierRecords() {
    var recs = [];
    var br = lsJson('balsons_bridge_v3', { hr_to_gate: [], store_to_gate: [], gate_to_store: [], store_to_hr: [] });

    // 1. Employees (authentic balsons_hr_portal_v2 OR fallback balsons_hr_db_v3)
    var hrLive = lsJson('balsons_hr_portal_v2', null);
    var hrFallback = lsJson('balsons_hr_db_v3', null);
    var empSrc = (hrLive && Array.isArray(hrLive.employees) && hrLive.employees.length) ? hrLive.employees
               : (hrFallback && Array.isArray(hrFallback.employees) ? hrFallback.employees : []);
    var empSourceLabel = (hrLive && Array.isArray(hrLive.employees) && hrLive.employees.length) ? 'HR Live DB' : 'HR Snapshot DB';

    var storeClrMap = {};
    (br.store_to_hr || []).forEach(function (x) {
      if (x && x.empId) storeClrMap[String(x.empId).toUpperCase()] = Number(x.openToolsCount || 0);
    });
    var hrGateMap = {};
    (br.hr_to_gate || []).forEach(function (x) {
      if (x && x.empId) hrGateMap[String(x.empId).toUpperCase()] = x;
    });

    empSrc.forEach(function (e, i) {
      var id = String(e.empId || e.id || ('EMP-' + (i + 1))).trim();
      var name = String(e.name || e.fullName || 'Unnamed Employee').trim();
      var dept = String(e.dept || e.department || e.category || e.type || '-').trim();
      var statusRaw = String(e.status || 'ACTIVE').toUpperCase();
      var isExited = statusRaw.indexOf('EXIT') !== -1 || statusRaw.indexOf('TERM') !== -1;
      var openTools = storeClrMap[id.toUpperCase()] || 0;
      var medExp = e.medicalExpiry || e.medExpiry || '';
      var idExp = e.idExpiry || e.gatePassExpiry || '';
      var dMed = daysUntil(medExp);
      var dId = daysUntil(idExp);
      var alerts = [];
      if (openTools > 0) alerts.push(openTools + ' unreturned tool(s)');
      if (isExited) alerts.push('Gate pass blocked');
      if (dMed !== null && dMed <= 30) alerts.push('Medical ' + (dMed < 0 ? 'EXPIRED' : 'due in ' + dMed + 'd'));
      if (dId !== null && dId <= 30) alerts.push('ID Pass ' + (dId < 0 ? 'EXPIRED' : 'due in ' + dId + 'd'));

      var severity = (openTools > 0 || (dMed !== null && dMed < 0) || (dId !== null && dId < 0)) ? 'action'
                   : (isExited || (dMed !== null && dMed <= 30) || (dId !== null && dId <= 30)) ? 'warn' : 'ok';

      recs.push({
        uid: 'emp:' + id,
        type: 'employee',
        typeLabel: 'Employee',
        id: id,
        title: name,
        sub: dept + (e.designation || e.role ? ' · ' + (e.designation || e.role) : ''),
        statusText: openTools > 0 ? 'HOLD EXIT' : (isExited ? 'EXITED' : 'ACTIVE'),
        severity: severity,
        alerts: alerts,
        isExpiring: (dMed !== null && dMed <= 30) || (dId !== null && dId <= 30),
        portalUrl: './hr.html',
        portalLabel: 'Open HR Portal',
        vaultUrl: VAULT_ITEMS[0].url,
        vaultLabel: 'HR Vault',
        kpis: [
          { lbl: 'Department / Basis', val: dept || '-' },
          { lbl: 'Gate Pass Status', val: hrGateMap[id.toUpperCase()] ? hrGateMap[id.toUpperCase()].status : (isExited ? 'EXITED' : 'ACTIVE') },
          { lbl: 'Store Tool Holds', val: openTools > 0 ? openTools + ' UNRETURNED' : 'CLEARED (0)' },
          { lbl: 'Source', val: empSourceLabel }
        ],
        sections: [
          {
            title: 'HR Core Profile',
            kv: {
              'Employee ID': id,
              'Full Name': name,
              'Category / Dept': dept,
              'Designation': e.designation || e.trade || e.role || '-',
              'Phone / Contact': e.phone || e.mobile || '-',
              'Date of Joining': e.doj || e.joinDate || '-',
              'Status': statusRaw
            }
          },
          {
            title: 'Cross-Portal Clearance & Compliance',
            kv: {
              'Gate Pass Bridge': hrGateMap[id.toUpperCase()] ? hrGateMap[id.toUpperCase()].status : 'Not pushed yet (open Bridge → Publish HR)',
              'Store Custody Loans': openTools > 0 ? openTools + ' active loan(s) — HOLD final settlement' : '0 active loans (Cleared)',
              'Medical Expiry': medExp || '-',
              'ID / Gate Pass Expiry': idExp || '-'
            }
          }
        ],
        searchText: [id, name, dept, e.designation, e.phone, statusRaw, alerts.join(' ')].join(' ').toLowerCase()
      });
    });

    // 2. Tools & Equipment (authentic balsons_store_portal_v2 OR fallback balsons_store_db_v3)
    var stLive = lsJson('balsons_store_portal_v2', null);
    var stFallback = lsJson('balsons_store_db_v3', null);
    var toolSrc = (stLive && Array.isArray(stLive.tools) && stLive.tools.length) ? stLive.tools
                : (stFallback && Array.isArray(stFallback.tools) ? stFallback.tools : []);
    var loans = (stLive && Array.isArray(stLive.loans)) ? stLive.loans
              : (stLive && Array.isArray(stLive.custodyLoans) ? stLive.custodyLoans : []);

    toolSrc.forEach(function (t, i) {
      var id = String(t.code || t.toolCode || t.sku || t.id || ('TL-' + (i + 1))).trim();
      var name = String(t.name || t.toolName || t.description || 'Unnamed Tool').trim();
      var cat = String(t.category || t.cat || 'General').trim();
      var qty = Number(t.qty != null ? t.qty : (t.availableQty != null ? t.availableQty : (t.stock || 0)));
      var tpiExp = t.tpiExpiry || t.tpiDue || '';
      var calExp = t.calExpiry || t.calDue || '';
      var dTpi = daysUntil(tpiExp);
      var dCal = daysUntil(calExp);
      var linkedPasses = (br.store_to_gate || []).filter(function (p) { return String(p.toolCode).toUpperCase() === id.toUpperCase(); });
      var activeLoans = loans.filter(function (l) { return String(l.toolCode || l.code || '').toUpperCase() === id.toUpperCase() && String(l.status || '').toLowerCase() !== 'returned'; });

      var alerts = [];
      if (qty <= 0) alerts.push('Out of stock');
      if (linkedPasses.some(function (p) { return p.status === 'PENDING_GATE'; })) alerts.push('Pending Gate Pass');
      if (dTpi !== null && dTpi <= 30) alerts.push('TPI ' + (dTpi < 0 ? 'EXPIRED' : 'due in ' + dTpi + 'd'));
      if (dCal !== null && dCal <= 30) alerts.push('Cal ' + (dCal < 0 ? 'EXPIRED' : 'due in ' + dCal + 'd'));
      var sev = (qty <= 0 || (dTpi !== null && dTpi < 0) || (dCal !== null && dCal < 0)) ? 'action'
              : (alerts.length > 0) ? 'warn' : 'ok';

      recs.push({
        uid: 'tool:' + id,
        type: 'tool',
        typeLabel: 'Tool / SKU',
        id: id,
        title: name,
        sub: cat + ' · Qty: ' + qty,
        statusText: qty <= 0 ? 'OUT OF STOCK' : (linkedPasses.some(function (p) { return p.status === 'PENDING_GATE'; }) ? 'PASS PENDING' : 'IN STOCK'),
        severity: sev,
        alerts: alerts,
        isExpiring: (dTpi !== null && dTpi <= 30) || (dCal !== null && dCal <= 30),
        portalUrl: './store.html',
        portalLabel: 'Open Store v2.0',
        vaultUrl: VAULT_ITEMS[2].url,
        vaultLabel: 'Store Vault',
        kpis: [
          { lbl: 'Available Qty', val: String(qty) },
          { lbl: 'Category', val: cat },
          { lbl: 'Active Loans', val: String(activeLoans.length) },
          { lbl: 'Gate Passes', val: String(linkedPasses.length) }
        ],
        sections: [
          {
            title: 'Store Inventory Details',
            kv: {
              'Tool / SKU Code': id,
              'Description': name,
              'Category': cat,
              'Location / Rack': t.location || t.bin || '-',
              'Condition / Status': t.condition || t.status || 'Good',
              'TPI Certificate Expiry': tpiExp || '-',
              'Calibration Due Date': calExp || '-'
            }
          },
          {
            title: 'Cross-Portal Gate Passes & Custody',
            kv: {
              'Pending Gate Passes': linkedPasses.filter(function (p) { return p.status === 'PENDING_GATE'; }).map(function (p) { return p.passId + ' (Qty ' + p.qty + ')'; }).join(', ') || 'None',
              'Latest Closed Pass': linkedPasses.filter(function (p) { return p.status !== 'PENDING_GATE'; }).slice(-1).map(function (p) { return p.passId + ' / ' + (p.challanNo || '-'); }).join('') || 'None',
              'Active Loan Holders': activeLoans.map(function (l) { return (l.empId || l.issuedTo || l.holder || 'Worker'); }).join(', ') || 'None'
            }
          }
        ],
        searchText: [id, name, cat, t.location, alerts.join(' ')].join(' ').toLowerCase()
      });
    });

    // 3. Challans (authentic balsons_gate_entry_v1 OR fallback balsons_gate_db_v3)
    var gLive = lsJson('balsons_gate_entry_v1', null);
    var gFallback = lsJson('balsons_gate_db_v3', null);
    var chlSrc = (gLive && Array.isArray(gLive.challans) && gLive.challans.length) ? gLive.challans
               : (gFallback && Array.isArray(gFallback.challans) ? gFallback.challans : []);

    chlSrc.forEach(function (c, i) {
      var id = String(c.challanNo || c.no || c.id || ('CHL-' + (i + 1))).trim();
      var party = String(c.party || c.toName || c.vendor || c.receiver || 'JTRWFPL / Party').trim();
      var veh = String(c.vehicle || c.vehicleNo || '-').trim();
      var st = String(c.status || 'OPEN').toUpperCase();
      var closed = st === 'CLOSED' || st === 'RETURNED';
      var due = c.dueDate || c.returnDate || '';
      var dDue = closed ? null : daysUntil(due);
      var linkedRet = (br.gate_to_store || []).find(function (r) { return String(r.challanNo).toUpperCase() === id.toUpperCase(); });
      var alerts = [];
      if (!closed && dDue !== null && dDue < 0) alerts.push('Overdue ' + Math.abs(dDue) + 'd');
      else if (!closed && dDue !== null && dDue <= 7) alerts.push('Due in ' + dDue + 'd');
      if (!closed) alerts.push('Open Returnable');

      recs.push({
        uid: 'chl:' + id,
        type: 'challan',
        typeLabel: 'Challan v4',
        id: id,
        title: party,
        sub: 'Vehicle: ' + veh + (c.date ? ' · ' + c.date : ''),
        statusText: closed ? 'CLOSED' : (dDue !== null && dDue < 0 ? 'OVERDUE' : 'OPEN'),
        severity: (!closed && dDue !== null && dDue < 0) ? 'action' : (!closed ? 'warn' : 'ok'),
        alerts: alerts,
        isExpiring: !closed && dDue !== null && dDue <= 30,
        portalUrl: './gate.html',
        portalLabel: 'Open Main Gate',
        vaultUrl: VAULT_ITEMS[1].url,
        vaultLabel: 'Gate Vault',
        kpis: [
          { lbl: 'Vehicle No', val: veh },
          { lbl: 'Status', val: st },
          { lbl: 'Store Return Sync', val: linkedRet ? 'SYNCED' : (closed ? 'MANUAL' : 'PENDING') },
          { lbl: 'Due Date', val: due || '-' }
        ],
        sections: [
          {
            title: 'Challan v4 Movement Summary',
            kv: {
              'Challan No': id,
              'Party / Receiver': party,
              'Vehicle Number': veh,
              'Challan Date': c.date || '-',
              'Return Due Date': due || '-',
              'Item Count': Array.isArray(c.items) ? c.items.length + ' line item(s)' : (c.itemSummary || '-'),
              'Remarks': c.remarks || '-'
            }
          }
        ],
        searchText: [id, party, veh, st, alerts.join(' ')].join(' ').toLowerCase()
      });
    });

    // 4. All 4 Top-Level Live Document Vault Folders (Always present)
    VAULT_ITEMS.forEach(function (v) {
      recs.push({
        uid: 'vault:' + v.id,
        type: 'vault',
        typeLabel: 'Drive Vault',
        id: v.id,
        title: v.name,
        sub: v.role + ' · Live Google Drive Folder',
        statusText: 'LIVE',
        severity: 'ok',
        alerts: [],
        isExpiring: false,
        portalUrl: v.url,
        portalLabel: 'Open Drive Folder ↗',
        vaultUrl: v.url,
        vaultLabel: 'Open Folder',
        kpis: [
          { lbl: 'Access Role', val: v.role + ' + Admin' },
          { lbl: 'Storage', val: 'Google Drive' },
          { lbl: 'Status', val: 'LIVE & VERIFIED' },
          { lbl: 'Direct Upload', val: 'Cam Button Ready' }
        ],
        sections: [
          {
            title: 'Vault Structure & Subfolders',
            kv: {
              'Folder ID': v.id,
              'Subfolders': v.desc,
              'Security Scope': 'Strictly isolated to ' + v.role + ' Manager & Admin',
              'Live URL': v.url
            }
          }
        ],
        searchText: [v.id, v.name, v.desc, v.role, 'vault drive folder'].join(' ').toLowerCase()
      });
    });

    state.records = recs;
    return recs;
  }

  function badgeClassForType(type) {
    return type === 'employee' ? 'dos-b-emp' : type === 'tool' ? 'dos-b-tool' : type === 'challan' ? 'dos-b-chl' : 'dos-b-vault';
  }
  function badgeClassForSev(sev) {
    return sev === 'action' ? 'dos-b-bad' : sev === 'warn' ? 'dos-b-warn' : 'dos-b-ok';
  }

  function getFiltered() {
    var q = state.query.trim().toLowerCase();
    return state.records.filter(function (r) {
      if (state.filterType === 'alerts') {
        if (r.severity === 'ok' && !r.isExpiring) return false;
      } else if (state.filterType !== 'all' && r.type !== state.filterType) {
        return false;
      }
      if (state.filterStatus === 'action' && r.severity !== 'action') return false;
      if (state.filterStatus === 'warn' && r.severity === 'ok') return false;
      if (state.filterStatus === 'ok' && r.severity !== 'ok') return false;
      if (q && r.searchText.indexOf(q) === -1) return false;
      return true;
    });
  }

  function openDossierDrawer(uid) {
    var r = state.records.find(function (x) { return x.uid === uid; });
    if (!r) return;
    var bg = document.getElementById('dos-drawer-bg');
    var kpiHtml = r.kpis.map(function (k) {
      return '<div class="dos-kpi"><div class="lbl">' + esc(k.lbl) + '</div><div class="val">' + esc(k.val) + '</div></div>';
    }).join('');
    var secHtml = r.sections.map(function (sec) {
      var rows = Object.keys(sec.kv).map(function (k) {
        var val = String(sec.kv[k]);
        var disp = val.indexOf('https://') === 0 ? '<a href="' + esc(val) + '" target="_blank" rel="noopener noreferrer">Open Link &#8599;</a>' : esc(val);
        return '<div class="k">' + esc(k) + '</div><div class="v">' + disp + '</div>';
      }).join('');
      return '<div class="dos-sec"><h4>' + esc(sec.title) + '</h4><div class="dos-kv">' + rows + '</div></div>';
    }).join('');
    var alertHtml = r.alerts.length
      ? '<div class="dos-sec" style="border-color:#fca5a5;background:#fef2f2;"><h4 style="color:#991b1b;">Active Alerts &amp; Cross-Portal Flags</h4>' +
        r.alerts.map(function (a) { return '<span class="dos-badge dos-b-bad" style="margin:2px 4px 2px 0;">' + esc(a) + '</span>'; }).join('') +
        '</div>'
      : '';

    bg.innerHTML =
      '<div class="dos-drawer" role="dialog" aria-modal="true">' +
        '<div class="dos-dr-hd">' +
          '<div>' +
            '<span class="dos-badge ' + badgeClassForType(r.type) + '">' + esc(r.typeLabel) + '</span> ' +
            '<span class="dos-badge ' + badgeClassForSev(r.severity) + '">' + esc(r.statusText) + '</span>' +
            '<h3>' + esc(r.title) + '</h3>' +
            '<p>' + esc(r.id) + ' &bull; ' + esc(r.sub) + '</p>' +
          '</div>' +
          '<button type="button" class="dos-dr-close dos-noprint" id="dos-dr-x">&times;</button>' +
        '</div>' +
        '<div class="dos-dr-bd">' +
          '<div class="dos-noprint" style="display:flex;flex-wrap:wrap;gap:7px;margin-bottom:12px;">' +
            '<a class="adm-cbtn dossier-accent" style="text-decoration:none;" href="' + esc(r.portalUrl) + '" ' + (r.type === 'vault' ? 'target="_blank" rel="noopener noreferrer"' : '') + '>' + esc(r.portalLabel) + '</a>' +
            '<a class="adm-cbtn" style="text-decoration:none;" href="' + esc(r.vaultUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(r.vaultLabel) + ' &#8599;</a>' +
            '<button type="button" class="adm-cbtn" id="dos-dr-print">&#128424; Print 360&deg; Dossier</button>' +
          '</div>' +
          '<div class="dos-kpis">' + kpiHtml + '</div>' +
          alertHtml +
          secHtml +
        '</div>' +
      '</div>';
    bg.classList.add('open');
    document.getElementById('dos-dr-x').addEventListener('click', closeDrawer);
    document.getElementById('dos-dr-print').addEventListener('click', function () {
      document.body.classList.add('dos-printing');
      window.print();
      setTimeout(function () { document.body.classList.remove('dos-printing'); }, 300);
    });
  }

  function closeDrawer() {
    var bg = document.getElementById('dos-drawer-bg');
    if (bg) bg.classList.remove('open');
  }

  function renderDossierPanel() {
    var host = document.getElementById('p-admin-dossier');
    if (!host) return;
    buildUnifiedDossierRecords();
    var all = state.records;
    var counts = {
      all: all.length,
      employee: all.filter(function (x) { return x.type === 'employee'; }).length,
      tool: all.filter(function (x) { return x.type === 'tool'; }).length,
      challan: all.filter(function (x) { return x.type === 'challan'; }).length,
      vault: all.filter(function (x) { return x.type === 'vault'; }).length,
      alerts: all.filter(function (x) { return x.severity !== 'ok' || x.isExpiring; }).length
    };
    var rows = getFiltered();

    var chips = [
      ['all', 'All Items'],
      ['employee', 'Employees'],
      ['tool', 'Tools / SKUs'],
      ['challan', 'Challans'],
      ['vault', 'Drive Vaults'],
      ['alerts', 'Alerts / Expiring']
    ].map(function (c) {
      return '<button type="button" class="dos-chip' + (state.filterType === c[0] ? ' active' : '') + '" data-df="' + c[0] + '">' + c[1] + ' <span class="cnt">' + counts[c[0]] + '</span></button>';
    }).join('');

    var trs = rows.length ? rows.map(function (r) {
      var al = r.alerts.length ? r.alerts.slice(0, 2).map(function (a) { return '<span class="dos-badge dos-b-warn" style="margin-right:3px;">' + esc(a) + '</span>'; }).join('') : '<span style="color:#6b838c;">—</span>';
      return '<tr class="dos-row" data-uid="' + esc(r.uid) + '">' +
        '<td><span class="dos-badge ' + badgeClassForType(r.type) + '">' + esc(r.typeLabel) + '</span></td>' +
        '<td><b>' + esc(r.id) + '</b></td>' +
        '<td><div style="font-weight:700;color:#003B47;">' + esc(r.title) + '</div><div style="font-size:11px;color:#5a737c;">' + esc(r.sub) + '</div></td>' +
        '<td><span class="dos-badge ' + badgeClassForSev(r.severity) + '">' + esc(r.statusText) + '</span></td>' +
        '<td>' + al + '</td>' +
        '<td><button type="button" class="adm-cbtn" style="padding:4px 9px;font-size:11px;">Open 360&deg;</button></td>' +
      '</tr>';
    }).join('') : '<tr><td colspan="6" style="text-align:center;padding:24px;color:#627b84;">No matching items. Try clearing your filter or open HR/Gate/Store once to populate live local data.</td></tr>';

    host.innerHTML =
      '<div class="page-head">' +
        '<div><h2>Itemised 360&deg; Dossier</h2><p>One-click complete view linking <b>HR</b>, <b>Main Gate</b>, <b>Store v2.0</b>, and all <b>Google Drive Vaults</b>.</p></div>' +
        '<div class="btn-row">' +
          '<button type="button" class="btn btn-primary" id="dos-btn-refresh">Refresh Index</button>' +
          '<button type="button" class="btn btn-dark" id="dos-btn-csv">Export CSV</button>' +
        '</div>' +
      '</div>' +
      '<div class="dos-chips">' + chips + '</div>' +
      '<div class="dos-toolbar">' +
        '<input type="text" id="dos-search-inp" placeholder="Filter by Emp ID, Name, Tool Code, Challan, Vehicle..." value="' + esc(state.query) + '" style="flex:1;min-width:220px;">' +
        '<select id="dos-status-sel">' +
          '<option value="all"' + (state.filterStatus === 'all' ? ' selected' : '') + '>All Status</option>' +
          '<option value="action"' + (state.filterStatus === 'action' ? ' selected' : '') + '>Action Needed / Expired / Hold</option>' +
          '<option value="warn"' + (state.filterStatus === 'warn' ? ' selected' : '') + '>Warnings + Holds</option>' +
          '<option value="ok"' + (state.filterStatus === 'ok' ? ' selected' : '') + '>Healthy / Active / Live</option>' +
        '</select>' +
      '</div>' +
      '<div class="dos-tbl-wrap"><table class="dos-tbl">' +
        '<thead><tr><th>Type</th><th>ID / Ref</th><th>Item / Name</th><th>Status</th><th>Cross-Module Flags</th><th>Dossier</th></tr></thead>' +
        '<tbody>' + trs + '</tbody>' +
      '</table></div>';

    host.querySelectorAll('.dos-chip').forEach(function (b) {
      b.addEventListener('click', function () { state.filterType = b.getAttribute('data-df'); renderDossierPanel(); });
    });
    host.querySelectorAll('.dos-row').forEach(function (tr) {
      tr.addEventListener('click', function () { openDossierDrawer(tr.getAttribute('data-uid')); });
    });
    document.getElementById('dos-search-inp').addEventListener('input', function (e) {
      state.query = e.target.value;
      var pos = e.target.selectionStart;
      renderDossierPanel();
      var ni = document.getElementById('dos-search-inp');
      if (ni) { ni.focus(); try { ni.setSelectionRange(pos, pos); } catch (err) {} }
    });
    document.getElementById('dos-status-sel').addEventListener('change', function (e) { state.filterStatus = e.target.value; renderDossierPanel(); });
    document.getElementById('dos-btn-refresh').addEventListener('click', renderDossierPanel);
    document.getElementById('dos-btn-csv').addEventListener('click', function () {
      var csv = ['Type,ID,Title,Detail,Status,Alerts'].concat(getFiltered().map(function (r) {
        return [r.typeLabel, r.id, r.title, r.sub, r.statusText, r.alerts.join(' | ')].map(function (v) {
          return '"' + String(v || '').replace(/"/g, '""') + '"';
        }).join(',');
      })).join('\n');
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
      a.download = 'BALSONS_360_Dossier_' + new Date().toISOString().slice(0, 10) + '.csv';
      a.click();
    });
  }

  function closeAllDropdowns() {
    document.querySelectorAll('.adm-dd.open').forEach(function (d) { d.classList.remove('open'); });
    var gs = document.getElementById('adm-gsearch-res');
    if (gs) gs.classList.remove('open');
  }

  function buildRefinedAdminNav() {
    var nav = document.getElementById('nav-bar');
    if (!nav) return;
    nav.className = 'adm-cnav';
    nav.innerHTML =
      '<div class="adm-cnav-left">' +
        '<button type="button" class="adm-cbtn active" data-sw="p-admin-dash">&#9881; Command</button>' +
        '<button type="button" class="adm-cbtn dossier-accent" data-sw="p-admin-dossier">&#128269; 360&deg; Dossier</button>' +
        '<div class="adm-dd">' +
          '<button type="button" class="adm-dd-btn">Portals &#9662;</button>' +
          '<div class="adm-dd-menu">' +
            '<div class="adm-dd-hdr">Exact Original Manager Views</div>' +
            '<a class="adm-dd-item" href="./hr.html"><span>&#128101; HR Manager Portal</span><span class="adm-dd-tag">LIVE &#8599;</span></a>' +
            '<a class="adm-dd-item" href="./gate.html"><span>&#128682; Main Gate Portal</span><span class="adm-dd-tag">LIVE &#8599;</span></a>' +
            '<a class="adm-dd-item" href="./store.html"><span>&#128230; Store Portal v2.0</span><span class="adm-dd-tag">LIVE &#8599;</span></a>' +
            '<div class="adm-dd-sep"></div>' +
            '<div class="adm-dd-hdr">Quick Inline Previews</div>' +
            '<button type="button" class="adm-dd-item" data-sw="p-hr">HR Summary View</button>' +
            '<button type="button" class="adm-dd-item" data-sw="p-gate-dash">Main Gate Summary</button>' +
            '<button type="button" class="adm-dd-item" data-sw="p-gate-chl">Challan v4 View</button>' +
            '<button type="button" class="adm-dd-item" data-sw="p-store">Store Summary</button>' +
          '</div>' +
        '</div>' +
        '<div class="adm-dd">' +
          '<button type="button" class="adm-dd-btn">Vault &amp; Security &#9662;</button>' +
          '<div class="adm-dd-menu">' +
            '<button type="button" class="adm-dd-item" data-sw="p-vault"><span>&#128193; All-in-One Vault</span><span class="adm-dd-tag">4</span></button>' +
            '<button type="button" class="adm-dd-item" data-sw="p-admin-sec">&#128274; DBs, PINs &amp; Audit</button>' +
            '<button type="button" class="adm-dd-item" id="adm-dd-bridge">&#128279; Bridge &amp; Server Auth</button>' +
            '<button type="button" class="adm-dd-item" id="adm-dd-alerts">&#9888; Expiry &amp; Alert Radar</button>' +
          '</div>' +
        '</div>' +
        '<div class="adm-dd">' +
          '<button type="button" class="adm-dd-btn">Tools &#9662;</button>' +
          '<div class="adm-dd-menu">' +
            '<button type="button" class="adm-dd-item" id="adm-dd-qr">&#128247; Universal QR Scanner</button>' +
            '<button type="button" class="adm-dd-item" id="adm-dd-cam">&#128248; Camera &rarr; Drive Vault</button>' +
            '<button type="button" class="adm-dd-item" id="adm-dd-sig">&#9997; Digital Sign-Off Pad</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="adm-gsearch-wrap">' +
        '<span class="adm-gsearch-ico">&#128269;</span>' +
        '<input type="text" class="adm-gsearch" id="adm-gsearch" placeholder="One-click 360° search (Emp, Tool, Challan)...">' +
        '<div class="adm-gsearch-res" id="adm-gsearch-res"></div>' +
      '</div>';

    // Sync mobile bottom nav cleanly for Admin (adm-mob-sync)
    var bn = document.getElementById('bottom-nav-inner');
    if (bn) {
      bn.innerHTML =
        '<button type="button" class="bnav-btn active" data-mob-sw="p-admin-dash"><span>&#9881;</span><span>Command</span></button>' +
        '<button type="button" class="bnav-btn" data-mob-sw="p-admin-dossier"><span>&#128269;</span><span>360&deg;</span></button>' +
        '<a class="bnav-btn" href="./hr.html" style="text-decoration:none;"><span>&#128101;</span><span>HR</span></a>' +
        '<a class="bnav-btn" href="./gate.html" style="text-decoration:none;"><span>&#128682;</span><span>Gate</span></a>' +
        '<a class="bnav-btn" href="./store.html" style="text-decoration:none;"><span>&#128230;</span><span>Store</span></a>';
      bn.querySelectorAll('[data-mob-sw]').forEach(function(b) {
        b.addEventListener('click', function() {
          var t = b.getAttribute('data-mob-sw');
          if (t === 'p-admin-dossier') renderDossierPanel();
          if (typeof root.__balsonsSwitchPanel === 'function') root.__balsonsSwitchPanel(t);
          bn.querySelectorAll('.bnav-btn').forEach(function(x){ x.classList.remove('active'); });
          b.classList.add('active');
        });
      });
    }

    // Dropdown toggles
    nav.querySelectorAll('.adm-dd-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var dd = btn.parentElement;
        var wasOpen = dd.classList.contains('open');
        closeAllDropdowns();
        if (!wasOpen) dd.classList.add('open');
      });
    });

    // Switch panel buttons
    nav.querySelectorAll('[data-sw]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = btn.getAttribute('data-sw');
        closeAllDropdowns();
        if (target === 'p-admin-dossier') renderDossierPanel();
        if (typeof root.__balsonsSwitchPanel === 'function') root.__balsonsSwitchPanel(target);
        nav.querySelectorAll('.adm-cbtn[data-sw]').forEach(function (b) {
          b.classList.toggle('active', b.getAttribute('data-sw') === target && target !== 'p-admin-dossier');
        });
      });
    });

    // Quick tools hooks
    var bind = function (id, fn) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('click', function () { closeAllDropdowns(); fn(); });
    };
    bind('adm-dd-bridge', function () { if (root.__balsonsOpenBridge) root.__balsonsOpenBridge(); });
    bind('adm-dd-qr', function () { if (root.__balsonsOpenQR) root.__balsonsOpenQR(); });
    bind('adm-dd-cam', function () { if (root.__balsonsOpenCam) root.__balsonsOpenCam(); });
    bind('adm-dd-sig', function () { if (root.__balsonsOpenSign) root.__balsonsOpenSign(); });
    bind('adm-dd-alerts', function () {
      state.filterType = 'alerts';
      state.filterStatus = 'all';
      renderDossierPanel();
      if (typeof root.__balsonsSwitchPanel === 'function') root.__balsonsSwitchPanel('p-admin-dossier');
    });

    // Global instant 360° search
    var gs = document.getElementById('adm-gsearch');
    var gsRes = document.getElementById('adm-gsearch-res');
    gs.addEventListener('input', function () {
      var q = gs.value.trim().toLowerCase();
      if (!q) { gsRes.classList.remove('open'); return; }
      buildUnifiedDossierRecords();
      var hits = state.records.filter(function (r) { return r.searchText.indexOf(q) !== -1; }).slice(0, 10);
      gsRes.innerHTML = hits.length
        ? hits.map(function (r) {
            return '<button type="button" class="adm-gs-item" data-uid="' + esc(r.uid) + '">' +
              '<span><b>' + esc(r.title) + '</b> <span style="color:#627b84;font-size:11px;">(' + esc(r.id) + ')</span></span>' +
              '<span class="dos-badge ' + badgeClassForType(r.type) + '">' + esc(r.typeLabel) + '</span>' +
            '</button>';
          }).join('')
        : '<div style="padding:10px;font-size:11.5px;color:#647d86;">No matching record found.</div>';
      gsRes.classList.add('open');
      gsRes.querySelectorAll('.adm-gs-item').forEach(function (it) {
        it.addEventListener('click', function () {
          gsRes.classList.remove('open');
          gs.value = '';
          openDossierDrawer(it.getAttribute('data-uid'));
        });
      });
    });
  }

  // Ensure panel & drawer DOM exist
  function ensureDom() {
    var main = document.querySelector('main.main');
    if (main && !document.getElementById('p-admin-dossier')) {
      var sec = document.createElement('section');
      sec.className = 'panel';
      sec.id = 'p-admin-dossier';
      main.insertBefore(sec, main.firstChild);
    }
    if (!document.getElementById('dos-drawer-bg')) {
      var bg = document.createElement('div');
      bg.className = 'dos-drawer-bg';
      bg.id = 'dos-drawer-bg';
      bg.addEventListener('click', function (e) { if (e.target === bg) closeDrawer(); });
      document.body.appendChild(bg);
    }
  }

  document.addEventListener('click', function (e) {
    if (!e.target.closest('.adm-dd') && !e.target.closest('.adm-gsearch-wrap')) closeAllDropdowns();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeAllDropdowns(); closeDrawer(); }
  });

  root.__balsonsBuildRefinedAdminNav = function () {
    ensureDom();
    buildRefinedAdminNav();
    buildUnifiedDossierRecords();
  };
  root.__balsonsOpen360Dossier = function (filterType) {
    ensureDom();
    if (filterType) state.filterType = filterType;
    renderDossierPanel();
    if (typeof root.__balsonsSwitchPanel === 'function') root.__balsonsSwitchPanel('p-admin-dossier');
  };
  root.__balsonsDossierAPI = {
    buildUnifiedDossierRecords: buildUnifiedDossierRecords,
    daysUntil: daysUntil
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = root.__balsonsDossierAPI;
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ensureDom);
  } else {
    ensureDom();
  }
})(typeof window !== 'undefined' ? window : globalThis);
