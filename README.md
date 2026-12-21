# BALSONS Enterprise Command Portal v3.0 — Full Upgrade Suite (JTRWF Project)

Single-shift, single-manager-per-department architecture (**Admin**, **HR Manager**, **Main Gate Manager**, **Store Manager**) with exact original portal views, PWA offline support, server-side PIN verification, cross-portal automation, Drive Vault camera uploads, universal QR scanner, and digital sign-off pad.

## Files Included
- `index.html` — 4-Digit PIN Login + Admin Executive Command Center + Upgrade Hub
- `hr.html` — Exact original **HR Manager & Employee Registration Portal**
- `gate.html` — Exact original **Main Gate Material & Equipment Entry Portal**
- `store.html` — Exact original **Store Manager Enterprise Portal v2.0**
- `balsons-ent-suite.js` & `balsons-ent-suite.css` — Shared Enterprise Upgrade Suite (dock, QR scanner, Camera→Drive Vault, Digital Sign-Off Pad, Bridge, Expiry Radar, Offline Queue)
- `manifest.json`, `sw.js`, `icons/icon-192.png`, `icons/icon-512.png` — Installable PWA & Offline Support
- `.nojekyll` — Clean GitHub Pages static serving

## Default 4-Digit PINs (Change immediately)
- **Admin**: `1111`
- **HR Manager**: `2222`
- **Main Gate Manager**: `3333`
- **Store Manager**: `4444`

## Server-Side Backend (`BALSONS_Admin_DB_Code.gs` v2.0)
1. Open your **NEW** `BALSONS_Admin_Master_DB` Google Sheet → **Extensions → Apps Script**.
2. Paste `BALSONS_Admin_DB_Code.gs` and Save.
3. Run `setupAdminDatabase()` once, then optionally run `setupEnterpriseTriggers()` (daily 08:00 AM IST digest + Sunday 23:00 weekly backup into Drive).
4. Optional Script Properties: `ADMIN_ALERT_EMAIL` (for lockout/after-hours alerts & daily digest), `ADMIN_SECRET`.
5. Deploy as Web App (**Execute as: Me**, **Who has access: Anyone**), copy the URL, and paste it into **Bridge → Server Config** inside the portal.

## Live Google Drive Document Vaults
- **HR Vault**: https://drive.google.com/drive/folders/1DKZvEsFb7jUEyeIllbake9PQszGro4Jc
- **Main Gate Vault**: https://drive.google.com/drive/folders/1Xy3SPCOCBI4ETTaWz6WPokow7360hoon
- **Store Vault**: https://drive.google.com/drive/folders/1Mg-bu4jQPluQyGIuDdmogFmae_bC01Og
- **Admin Master Vault**: https://drive.google.com/drive/folders/1VxoCMeoh-jGh4fPIN5rnoUGrgqfPbGiC
