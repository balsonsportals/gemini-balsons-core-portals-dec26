# BALSONS Enterprise Command Portal (JTRWF Project) — v2 Security & Isolated DBs

Unified portal combining **Admin** and **3 strictly isolated Portal Managers** with 4-digit PIN login.

## Database Architecture (Same Existing DBs + NEW Admin DB)
| Role | Database Linked | Sync Protocol | Default PIN |
|---|---|---|---|
| **Admin** | **NEW Admin Master DB** (`BALSONS_Admin_DB_Code.gs`) | `syncAdmin` / `getAdmin` | `1111` |
| **HR Manager** | Existing HR Google Sheet | `syncAll` / `getAll` | `2222` |
| **Main Gate Manager** | Existing Main Gate Google Sheet (`BALSONS_MainGate_Code.gs`) | `syncAll` / `getAll` | `3333` |
| **Store Manager** | Existing Store Google Sheet (`15deSi77gih7C749HtdD3ODhVoNDJ2DSJV5KyvvdX1RY`) | `push` (compatible with existing `Code.gs`) | `4444` |

> Change all 4 default PINs immediately in **Admin → DBs & Security**.

## Data Security Between Portals
- Separate browser storage namespaces per DB (`balsons_admin_db_v3`, `balsons_hr_db_v3`, `balsons_gate_db_v3`, `balsons_store_db_v3`).
- Least-privilege integration bridge (`balsons_bridge_v3`):
  - **HR → Store**: strictly `{ id, name, dept }` (zero salaries, Aadhaar, bank accounts, or medical/police records).
  - **Store → Main Gate**: strictly `{ code, name, cat, unit, qty, tpiDue }` (zero issuance ledger).
  - **Main Gate → Store**: atomic `IN/OUT` stock delta queue applied cleanly in Store.
- SHA-256 PIN hashing, 5-attempt 30s brute-force lockout, configurable idle auto-lock (default 15 min), runtime `requireRole()` guards, and optional shared secret keys per DB endpoint.

## All-in-One Document Vault
Uses the same Google Drive root folder (`https://drive.google.com/drive/folders/1DKZvEsFb7jUEyeIllbake9PQszGro4Jc`) split into 4 role-scoped folders:
- **Admin**: sees all 4 folders (`HR`, `Main Gate`, `Store`, `Admin`).
- **HR Manager**: `HR` folder only.
- **Main Gate Manager**: `Main Gate` folder only.
- **Store Manager**: `Store` folder only.

## Deployment
1. Upload `index.html`, `.nojekyll`, and `README.md` to your GitHub repo and enable **Settings → Pages → main / root**.
2. Create a **new** blank Google Sheet for Admin → **Extensions → Apps Script**, paste `BALSONS_Admin_DB_Code.gs`, and deploy as Web app (`Execute as: Me`, `Who has access: Anyone`).
3. Log in as **Admin** (`1111`) → **DBs & Security**, paste the **new Admin DB URL** plus your **existing HR, Main Gate, and Store Web App URLs**, and click **Save Database Settings**.
