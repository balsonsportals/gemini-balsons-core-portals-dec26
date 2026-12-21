# BALSONS Enterprise Command Portal — Exact-View Multi-Portal Suite (JTRWF Project)

This GitHub Pages bundle combines **Admin Command Center + all 3 exact original portals** behind a unified 4-digit PIN login with strict role isolation, idle auto-lock, and role-scoped Google Drive Document Vault links.

## Files Included
- `index.html` — 4-Digit PIN Login Screen + Admin Executive Command Center + DBs & Security + All-in-One Document Vault (all 8 live Drive folders)
- `hr.html` — Exact original **HR Manager & Employee Registration Portal** (uses existing `balsons_hr_portal_v2` storage & existing HR Google Sheet)
- `gate.html` — Exact original **Main Gate Material & Equipment Entry Portal** (uses existing `balsons_gate_entry_v1` storage & existing Main Gate Google Sheet)
- `store.html` — Exact original **Store Manager Enterprise Portal v2.0** (uses existing `balsons_store_portal_v2` storage & existing Store Google Sheet)
- `.nojekyll` — Ensures clean static hosting on GitHub Pages

## Default 4-Digit PINs (Change immediately in Admin -> DBs & Security)
- **Admin**: `1111` (Full Command Center + 1-click access to HR, Main Gate, Store + all 4 Vault folders)
- **HR Manager**: `2222` (Routes directly to `hr.html` + HR Vault only)
- **Main Gate Manager**: `3333` (Routes directly to `gate.html` + Gate Vault only)
- **Store Manager**: `4444` (Routes directly to `store.html` + Store Vault only)

## Security Features
- Same-origin session guard (`balsons_session_v4`) blocks direct access to `hr.html`, `gate.html`, or `store.html` without a valid login.
- 5 failed PIN attempts trigger a 30-second lockout per role.
- Configurable idle auto-lock (default 15 minutes) automatically locks any open portal.
- Compact floating dock (`Vault`, `Lock`, and `← Admin` for Admin only) never shifts original portal headers and hides automatically when printing.

## Live Google Drive Document Vaults
- **HR Vault (Root)**: https://drive.google.com/drive/folders/1DKZvEsFb7jUEyeIllbake9PQszGro4Jc
- **Main Gate Vault**: https://drive.google.com/drive/folders/1Xy3SPCOCBI4ETTaWz6WPokow7360hoon
- **Store Vault**: https://drive.google.com/drive/folders/1Mg-bu4jQPluQyGIuDdmogFmae_bC01Og
- **Admin Master Vault**: https://drive.google.com/drive/folders/1VxoCMeoh-jGh4fPIN5rnoUGrgqfPbGiC

## Deployment (GitHub Pages)
1. Upload all files from this ZIP to the root of your GitHub repository.
2. Open **Settings → Pages → Build and deployment → Source: Deploy from a branch (`main` / `/root`)**.
3. Open your published URL — each user logs in with their 4-digit PIN and sees their exact original portal view.
