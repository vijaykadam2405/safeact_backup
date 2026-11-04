# SafeAct page flow map (for the Figma prototype)

Screens are in `screens/dark`, `screens/light` (1440 wide) and `screens/mobile` (390 wide). Filenames start with the number used below. `manifest.json` lists every page with its URL and role. Data on the screens is demo data.

## How to build the prototype in Figma
1. Create one Figma page per group below. Place the PNGs as frames of 1440 x height.
2. Rebuild the shared shell once (top bar, left rail, tabs) as components; the screens only differ in the content area.
3. Wire the links in the table: each row is "from screen, clickable thing, to screen". Use "Navigate to" with an instant or dissolve transition.
4. Make dark and light two variable modes using `tokens.json`, not two copies of each screen.

## Flow (Admin)
```mermaid
flowchart TD
  S00[00 Sign in] --> S01[01 Home fleet map]
  S01 --> S02[02 Plant overview]
  S02 --> S03[03 Command deck]
  S02 --> S06[06 Control room]
  S02 --> S11[11 Evidence]
  S02 --> S16[16 Shared access]
  S02 --> S21[21 ANPR dashboard]
  S03 --> S04[04 Model detail] --> S03
  S03 --> S05[05 Add model] --> S04
  S03 --> S14[14 PPE module]
  S06 --> S07[07 Cameras] --> S10[10 Add camera] --> S07
  S06 --> S08[08 Model assignment]
  S06 --> S09[09 Health]
  S16 --> S17[17 Requests]
  S16 --> S18[18 Groups]
  S16 --> S19[19 Audit]
  S16 --> S20[20 Direct grants]
  S21 --> S22[22 Inbound capture] --> S23[23 Verify] --> S24[24 Material] --> S25[25 Review]
  S21 --> S26[26 Outbound capture] --> S27[27 Documents] --> S28[28 Weight] --> S29[29 Match] --> S30[30 Review]
  S21 --> S31[31 Gate cameras]
  S21 --> S32[32 Vehicles] --> S33[33 Add vehicle]
  S32 --> S34[34 Vehicle detail]
  S21 --> S35[35 Drivers] --> S36[36 Add driver]
  S35 --> S37[37 Driver detail]
  S21 --> S38[38 Security]
  S21 --> S39[39 Reports]
  S21 --> S40[40 Audit logs]
  S21 --> S41[41 Users]
  S21 --> S43[43 Settings]
```

## Flow (User, shared read-only)
```mermaid
flowchart TD
  U00[00 Sign in] --> U44[44 Home]
  U44 --> U45[45 Shared plant overview]
  U45 --> U46[46 ANPR analytics]
  U45 --> U47[47 ANPR reports]
  U44 --> U49[49 Request access]
  U45 -. no permission .-> U48[48 Access denied]
```

## Screen index
| # | Screen | URL | Notes |
|---|---|---|---|
| 00 | Sign in | /login | |
| 01 | Home | / | fleet map, totals |
| 02 | Plant overview | /site/chakan | analytics widgets, 24h / 7d / 30d filter |
| 03-05 | Command deck, model detail, add model | /command ... | model catalogue, schema-driven form, 4-step wizard |
| 06-10 | Control room | /live | tabs: Live wall, Cameras, Model assignment, Health; add camera form |
| 11-13 | Evidence, discovery review, model registry | | |
| 14-15 | Detection modules | /module/ppe, /module/vehicles | capability toggles, camera chips |
| 16-20 | Shared access | /access | tabs: Shares, Requests, Groups, Audit, Direct grants |
| 21-43 | Access & ANPR | /module/access/... | dashboard, inbound (4 steps), outbound (5 steps), cameras, vehicles, drivers, security, reports, audit, users, transaction, settings |
| 44-49 | User views | | shared overview, shared ANPR, denied, request access |

## Known visual issues worth designing first
- Shared access > Requests: the request card has no padding and the Approve/Deny buttons are full width.
- Time-range buttons on the overview wrap their text onto two lines.
- Detection charts leave empty space beside shorter cards.
- Forms (Add camera, Add model) use plain default controls; they need the same field style as the rest of the app.
