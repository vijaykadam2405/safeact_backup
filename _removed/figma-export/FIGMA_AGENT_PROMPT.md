# Prompt for the Figma agent

Copy everything between the lines into the Figma agent. Before that, drag the 50 PNGs from `docs/figma/screens/dark` into a new Figma file so they are on the canvas.

---

I have 50 dark-theme screenshots of a web app (SafeAct Vision) placed on this Figma page. Each is 1440 px wide. Turn them into a clickable prototype. Do not redesign, redraw or change any image. Work only with frames, invisible hotspots and prototype links.

## 1. Frames
- Put each image in its own frame at the same size as the image, with the image filling it.
- Name each frame exactly after its image filename without ".png", for example `02-plant-overview`.
- Arrange the frames in a grid, left to right, in number order, with about 100 px between them. Start a new row at 00, 06, 11, 21 and 44.

## 2. Hotspots
A hotspot is a rectangle with its fill set to 0% opacity and no stroke, placed on top of a clickable item. Name each hotspot after what it does, for example `Rail > Command deck`. Never leave a visible fill on a hotspot.

### 2a. Left menu (the same position on every Admin frame, 01 to 43)
Make one component named `Rail hotspots` containing these rectangles. X is 0 and width is 236 and height is 36 unless stated. Place one instance of the component at X 0, Y 0 on every frame numbered 01 to 43 (never on 00 or 44 to 49).

| Hotspot | Y | On click, navigate to |
|---|---|---|
| Brand (X 0, Y 0, W 236, H 60) | 0 | `01-home` |
| Plant overview | 100 | `02-plant-overview` |
| Command deck | 137 | `03-command-deck` |
| Control room | 175 | `06-control-room-live` |
| Evidence | 212 | `11-evidence` |
| Access & ANPR | 284 | `21-anpr-dashboard` |
| PPE & Personnel | 321 | `14-module-ppe` |
| Industrial Vehicles | 359 | `15-module-vehicles` |
| Discovery review | 543 | `12-discovery-review` |
| Model registry | 615 | `13-model-registry` |
| Shared access | 652 | `16-sharing-shares` |
| Sign out button (X 1313, Y 12, W 67, H 38) | 12 | `00-sign-in` |

Do not make hotspots for "Surface & Weld Defects", "Instrument Reading" or "Metrology"; there are no screens for them.

### 2b. Page-specific hotspots
Find each item by its visible text in the screenshot, draw a hotspot over exactly that text or button, and link it:

| On frame | Visible item | Navigate to |
|---|---|---|
| `00-sign-in` | the "Sign in" button | `01-home` |
| `01-home` | a plant on the map or list (choose Chakan) | `02-plant-overview` |
| `02-plant-overview` | "Command deck" button in the Plant workspace panel | `03-command-deck` |
| `02-plant-overview` | "Control room" button | `06-control-room-live` |
| `02-plant-overview` | "Evidence room" button | `11-evidence` |
| `02-plant-overview` | "Manage shared access" button | `16-sharing-shares` |
| `02-plant-overview` | "ANPR analytics" button | `21-anpr-dashboard` |
| `02-plant-overview` | "ANPR reports" button | `39-anpr-reports` |
| `03-command-deck` | "Add model" button | `05-add-model` |
| `03-command-deck` | the first model card in the Model catalogue | `04-model-detail` |
| `03-command-deck` | "PPE & Personnel" module card | `14-module-ppe` |
| `04-model-detail` | "Back to command deck" | `03-command-deck` |
| `05-add-model` | "Cancel" | `03-command-deck` |
| `05-add-model` | "Next" | `04-model-detail` |
| `06`, `07`, `08`, `09` | the four tabs: "Live wall", "Cameras", "Model assignment", "Health" | `06-control-room-live`, `07-control-room-cameras`, `08-control-room-assignment`, `09-control-room-health` (on all four frames) |
| `07-control-room-cameras` | "Add camera" button | `10-add-camera` |
| `10-add-camera` | "Cancel" and "Add camera" buttons | `07-control-room-cameras` |
| `16` to `20` | the five tabs: "Shares", "Requests", "Groups", "Audit", "Direct grants" | `16-sharing-shares`, `17-sharing-requests`, `18-sharing-groups`, `19-sharing-audit`, `20-sharing-direct-grants` (on all five frames) |
| `21-anpr-dashboard` | the tab or button for inbound / new entry | `22-anpr-inbound-capture` |
| `21-anpr-dashboard` | the tab or button for outbound / exit | `26-anpr-outbound-capture` |
| `21-anpr-dashboard` | "Vehicles", "Drivers", "Gate cameras", "Security", "Reports", "Audit", "Users", "Settings" tabs | `32`, `35`, `31`, `38`, `39`, `40`, `41`, `43` |
| `22` to `25` (inbound) | the "Continue" / "Next" / "Confirm" button on each | `23`, `24`, `25`, then `21-anpr-dashboard` |
| `26` to `30` (outbound) | the "Continue" / "Next" / "Confirm" button on each | `27`, `28`, `29`, `30`, then `21-anpr-dashboard` |
| `32-anpr-vehicles` | "Add vehicle" button; a vehicle row | `33-anpr-vehicle-new`; `34-anpr-vehicle-detail` |
| `35-anpr-drivers` | "Add driver" button; a driver row | `36-anpr-driver-new`; `37-anpr-driver-detail` |
| `33`, `36` | "Cancel" | `32`, `35` |
| `44-user-home` | the shared plant (Chakan) | `45-user-plant-overview-shared` |
| `45-user-plant-overview-shared` | "ANPR analytics" | `46-user-anpr-dashboard-shared` |
| `45-user-plant-overview-shared` | "ANPR reports" | `47-user-anpr-reports-shared` |
| `46`, `47` | the left-menu items "Plant overview" | `45-user-plant-overview-shared` |
| `49-user-request-access` | "Send request" | `44-user-home` |
| `48-user-access-denied` | "Return home" | `44-user-home` |

If an item named above is not visible on its screenshot, skip it and list it in your report.

## 3. Prototype settings
- For every link: trigger "On click", action "Navigate to", animation "Instant".
- Add a flow starting point named `Admin flow` on `00-sign-in`.
- Add a flow starting point named `User flow` on `44-user-home`.

## 4. Report back
When done, tell me: how many frames you made, how many hotspots and links you created, anything in the lists above you could not do (and why), and anything the tools you have cannot do (for example if you cannot create prototype links, say so and stop; do not pretend).

---
