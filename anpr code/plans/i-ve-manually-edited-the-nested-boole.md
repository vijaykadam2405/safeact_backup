# Plan: PDF Design Changes + Admin / Security POV System

## Context

55 design PDFs have been uploaded showing the intended UI for all pages. Two main things need to happen:
1. **Role-based POV system** — two login roles (Admin, Security Guard) each get a different sidebar, top-bar identity, and access scope.
2. **Minor UI updates** — specific pages need content/layout changes to match the new designs.

---

## 1. Role System (New Feature)

### Storage
- Store role in `localStorage` key `"gt_role"` (`"admin"` | `"security"`).
- Create a tiny `src/lib/role.ts` with `getRole()` / `setRole()` helpers.

### Login page (`src/pages/Login.tsx`)
- Add two role-selector buttons below the operator ID field:
  - **"Admin"** — sets role `admin`, pre-fills Operator ID with `"Admin"`
  - **"Security Guard"** — sets role `security`, pre-fills Operator ID with `"SECURITY"`
- On submit, call `setRole()` then navigate to `/dashboard`.

### AppLayout (`src/layouts/AppLayout.tsx`)
- Read role via `getRole()` on mount.
- **Admin sidebar** (full — current behaviour): Dashboard, Gate Operations, Live Feed, Vehicles, Drivers, Security, Reports, Audit Logs, Users, Settings.
- **Security sidebar** (minimal): Gate Operations (Inbound/Outbound) + Live Feed only — no other items.
- **Top-bar user identity:**
  - Admin: name `"A. K. Sharma"`, badge `"ADMIN"`, initials avatar `"AK"` (blue)
  - Security: name `"Security Officer R. Prasad"`, badge `"DUTY GUARD"`, initials `"RP"` (slate)

---

## 2. Dashboard — Remove "Vehicles Inside" KPI Card

**File:** `src/pages/Dashboard.tsx`

- Change `grid-cols-5` to `grid-cols-4` in Row 1.
- Remove the "Vehicles Inside" tile (47/100 with progress bar).
- Keep: Entries Today, Exits Today, Blocked Today, Verification Reqd.

---

## 3. Security Page — Red Add Button & Modal

**File:** `src/pages/Security.tsx`

- "Add Blacklisted Vehicle" button: change `bg-blue-600` → `bg-red-600 hover:bg-red-700`.
- Modal submit button "Add to Blacklist": same red colour change.
- Modal title: add red shield icon (already uses `Shield` from lucide — change its className to `text-red-600`).

---

## 4. Outbound Step 3 — Weighbridge (Full Form Redesign)

**File:** `src/pages/gate/exit/WeightComparison.tsx`  
*(This page is currently step index 2, labelled "Weighbridge" in the step bar — correct position, wrong content.)*

Replace the current verification-checklist UI with the detailed weighbridge entry form matching the PDF `Outbound_Weightbridge`. Sections:

**Left/main form (5 sections using existing `SectionCard` pattern):**
- **Weight Details** — Gross Weight (live badge), Tare Weight, Net Weight (auto-calculated read-only), Declared Weight, Weight Unit, Tolerance, Net Payable Weight, WB Slip No., RFID Tag, WB Operator, WB ID, "Enable Manual Weight Entry" checkbox.
- **Material Details** — Material Name, Item Code, Quantity, Unit Count, Material Description/Spec.
- **Trip / Dispatch Details** — Destination, Dispatch Type, Authorized By.
- **Commercial Reference** — Invoice/Contract No., Company Name, Invoice Number.
- **Party Details** — Party Name, Consignee GSTIN.

**Right panel — Transaction Summary card** (read-only):
- Sections: Vehicle, Weight (Gross/Tare/Net highlighted), Material, Destination.
- Green "Ready for Verification" badge at top.

**Bottom bar:** Back → Flag Issue (amber) → "PROCEED TO MATCH TRANSACTION →" (orange).

---

## 5. Outbound Step 4 — Match Transaction (Weight Comparison Analytics)

**File:** `src/pages/gate/exit/ExitReview.tsx`  
*(Currently step index 3, labelled "Match Transaction" — correct position, needs content update.)*

Replace current review layout with:

**Left/center:**
- **Exit Weighbridge Reading card** — WB ID badge, large live sensor display showing tare weight `8,510 kg`, last reading timestamp.
- **Weight Comparison Analytics card** — Three metric boxes: Entry Weight (8,450 kg), Exit Weight (8,510 kg), Variance (+60 kg green). Horizontal tolerance bar visualization (−200 kg to +200 kg range with blue "Current" marker). Green "WEIGHT VERIFIED" success banner.

**Right panel — Transaction Summary card** (read-only):
- Transaction ID, Vehicle No., Material, Declared Qty, Destination, Company.
- "This transaction is read-only" info note.

**Bottom bar:** Back → Flag Discrepancy (amber) → "WEIGHT VERIFIED — PROCEED TO FINAL REVIEW →" (orange).

---

## 6. Exit Success Popup — Update Button Label & Colour

**File:** `src/pages/gate/exit/ExitSuccess.tsx`

- Update "Confirm Dispatch" / final button label → `"CONFIRM EXIT & OPEN GATE"`.
- The post-confirm success modal data summary (Transaction ID, Vehicle, Driver, Material, Entry/Exit time, Time in Yard, Decision `AUTHORIZED EXIT`) is currently partially implemented — verify it matches PDF `Outbound_Exit_Popup` and update the "Start New" button: label → `"START NEW VEHICLE EXIT"`, colour → orange (`bg-orange-600`).

---

## 7. Reports — Export Button + Entry Rate Column

**File:** `src/pages/Reports.tsx`

- Add `"Export"` button (with download icon) beside the Daily/Monthly/Yearly tab switcher.
- Add "Entry Rate" column to the breakdown table with an inline progress bar (`w-full h-1.5 bg-slate-100 rounded-full` with a blue fill) beside the percentage value.

---

## 8. Inbound Success Popup — Verify Against Design

**File:** `src/pages/gate/entry/ReviewConfirm.tsx`

- Popup title: `"Vehicle Entry Authorized"`.
- Subtitle: `"Gate pass issued. Transaction logged successfully."` in green.
- Data block: Transaction ID, Vehicle Plate, Driver, Entry Time, Material, Net Weight, Decision (`AUTHORIZED` in green bold).
- Buttons: `"START NEW VEHICLE ENTRY"` (blue full-width), `"View Transaction"` + `"Dashboard"` (outlined, side by side).
- Verify these match the current implementation; patch any gaps.

---

## 9. Add User Modal — RBAC Permission Grids

**File:** `src/pages/Users.tsx`

The existing "Add User" modal (`showAdd` state) needs two new sections appended after "Role & Assignment":

**Section: PAGE ACCESS PERMISSIONS** (3×3 checkbox grid)
- Dashboard, Inbound, Outbound, Vehicle Mgmt, Driver Mgmt, Security, Reports, Audit, User Mgmt

**Section: ACTION PERMISSIONS** (3×3 checkbox grid)
- View, Add, Edit, Delete, Approve, Reject, Export, Verify Documents, Generate Gate Pass

Use `useState<Record<string, boolean>>` for each grid. No backend wiring needed for now.

---

## 10. Vehicle List — Add Capacity Column

**File:** `src/pages/vehicles/VehiclesList.tsx`

- Add `"Cap."` column header after "Transporter".
- Add hardcoded capacity values (e.g., `25T`, `18T`) to existing mock rows matching the PDF table data.

---

## Files to Modify (Summary)

| File | Change |
|---|---|
| `src/lib/role.ts` | **NEW** — `getRole` / `setRole` helpers |
| `src/pages/Login.tsx` | Role selector buttons, `setRole` on submit |
| `src/layouts/AppLayout.tsx` | Role-aware sidebar + top-bar user identity |
| `src/pages/Dashboard.tsx` | 4 KPI cards (remove Vehicles Inside) |
| `src/pages/Security.tsx` | Red add/submit buttons |
| `src/pages/gate/exit/WeightComparison.tsx` | Full form redesign (Weighbridge) |
| `src/pages/gate/exit/ExitReview.tsx` | Weight comparison analytics layout |
| `src/pages/gate/exit/ExitSuccess.tsx` | Button labels/colours, modal data |
| `src/pages/gate/entry/ReviewConfirm.tsx` | Verify/patch entry success popup |
| `src/pages/Reports.tsx` | Export button + Entry Rate column |
| `src/pages/Users.tsx` | RBAC permission grids in add-user modal |
| `src/pages/vehicles/VehiclesList.tsx` | Add Capacity column |

---

## Verification

1. Log in as **Admin** → full sidebar with all items visible, top bar shows "A. K. Sharma / ADMIN".
2. Log out, log in as **Security Guard** → sidebar shows only Gate Operations (Inbound/Outbound) + Live Feed.
3. Navigate Outbound flow: Step 3 shows detailed weighbridge form; Step 4 shows weight comparison analytics.
4. Confirm exit → popup shows "CONFIRM EXIT & OPEN GATE", post-confirm modal has orange "START NEW VEHICLE EXIT".
5. Dashboard shows 4 KPI cards.
6. Security page add button and modal submit button are red.
7. Reports page has Export button and Entry Rate column.
8. Add User modal has permission grids.
9. Vehicle list has Cap. column.
