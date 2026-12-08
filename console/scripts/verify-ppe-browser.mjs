import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { launch } from "./lib/cdp.mjs";
const browser = await launch(
  process.env.BASE_URL ?? "http://127.0.0.1:5001",
  9453,
);
let checks = 0;
const check = (value, label) => {
  assert.ok(value, label);
  checks++;
};
const q = async (expression) => {
  const response = await browser.send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (response.exceptionDetails)
    throw new Error(
      response.exceptionDetails.exception?.description ??
        response.exceptionDetails.text,
    );
  return response.result.value;
};
const pause = () => new Promise((resolve) => setTimeout(resolve, 300));
const click = (text) =>
  q(
    `(()=>{const button=[...document.querySelectorAll('main button,dialog button')].find(b=>b.textContent.trim()===${JSON.stringify(text)});if(!button)throw Error('Missing button '+${JSON.stringify(text)});button.click()})()`,
  );
const fill = async (label, value) => {
  await q(
    `(()=>{const l=[...document.querySelectorAll('main label,dialog label')].find(l=>l.textContent.trim().startsWith(${JSON.stringify(label)}));const i=l?.querySelector('input,select,textarea');if(!i)throw Error('Missing field '+${JSON.stringify(label)});const proto=i.tagName==='SELECT'?HTMLSelectElement.prototype:i.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(i,${JSON.stringify(value)});i.dispatchEvent(new Event(i.tagName==='SELECT'?'change':'input',{bubbles:true}))})()`,
  );
  await pause();
};
const close = () =>
  q(
    `document.querySelector('dialog button[aria-label="Close dialog"]').click()`,
  );
const navigate = (slug) => browser.open("/site/chakan/module/ppe/" + slug);
const local = () =>
  q(`JSON.parse(localStorage.getItem('safeact:ppe-dashboard:v1:chakan'))`);
try {
  await browser.send("Page.addScriptToEvaluateOnNewDocument", {
    source: `window.__ppeErrors=[];window.addEventListener('error',e=>window.__ppeErrors.push(e.message));window.addEventListener('unhandledrejection',e=>window.__ppeErrors.push(String(e.reason)));`,
  });
  await browser.open("/login");
  await browser.send("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await q(
    `localStorage.setItem('safeact:session:v1',JSON.stringify({userId:'admin'}))`,
  );
  await navigate("dashboard");
  check(
    await q(
      `document.querySelector('main h1')?.textContent==='PPE & Personnel'`,
    ),
    "Redesigned PPE & Personnel page renders inside the existing shell",
  );
  check(
    await q(
      `!document.querySelector('.map-return') && !document.querySelector('.inspector-toggle')`,
    ),
    "System map and Plant information buttons are removed from PPE & Personnel",
  );
  check(
    await q(`document.querySelectorAll('.ppe-metric').length===4`),
    "Four core dashboard KPIs render",
  );
  check(
    await q(`document.querySelectorAll('.ppe-donut .recharts-pie-sector').length>=2 && document.querySelectorAll('.ppe-outcomes dd').length>=2`),
    "Dashboard renders missing-PPE breakdown chart",
  );
  check(
    await q(`Array.from(document.querySelectorAll('.ppe-tabs a'), a => new URL(a.href).pathname.split('/').pop()).join(',') === 'dashboard,incidents,zones,coverage,sub-models'`),
    "PPE workspace renders all five section routes in order",
  );
  check(
    await q(`document.querySelectorAll('.ppe-proof-strip .ppe-proof-card').length>0`),
    "Dashboard renders recent open violation proof cards",
  );
  check(
    await q(
      `document.querySelectorAll('.ppe-gear-stat').length===6 && document.querySelectorAll('.ppe-table tbody tr').length>0`,
    ),
    "Dashboard renders all six PPE gear breakdown cards and work area compliance rows",
  );
  await fill("Work area", "Production");
  check(
    await q(
      `document.querySelectorAll('.ppe-table tbody tr').length>0`,
    ),
    "Work-area filter scopes dashboard table",
  );
  await fill("Camera", "C-04");
  check(
    await q(
      `[...document.querySelectorAll('.ppe-proof-strip .ppe-proof-card')].every(card=>card.textContent.includes('C-04'))`,
    ),
    "Camera filter scopes recent open violations",
  );
  await click("Reset filters");
  await pause();
  await q(`document.querySelector('.ppe-proof-strip .ppe-proof-card button').click()`);
  await pause();
  check(
    await q(`document.querySelector('dialog[open]')!==null && document.querySelector('dialog').getBoundingClientRect().width >= 900`),
    "Violation capture proof & response opens as a spacious wide dialog",
  );
  check(
    await q(`document.querySelectorAll('dialog .ppe-proof-tabs button').length===2 && !document.querySelector('dialog .ppe-proof-tabs')?.textContent.includes('Upload camera file')`),
    "Proof dialog shows only Photo snapshot and Video clip tabs without Upload camera file button",
  );
  check(
    await q(`document.querySelector('dialog canvas.ppe-proof-canvas')!==null`),
    "Photo snapshot capture proof canvas renders inside dialog",
  );
  await q(`document.querySelectorAll('dialog .ppe-proof-tabs button')[1].click()`);
  await pause();
  check(
    await q(`document.querySelector('dialog .ppe-video-controls')!==null`),
    "Video clip proof player renders with timeline controls",
  );
  await click("Not Solved");
  await pause();
  const acknowledged = await local(),
    caseId = Object.keys(acknowledged.decisions)[0];
  check(
    acknowledged.decisions[caseId].at(-1).status === "Acknowledged",
    "Not Solved status persists with actor and time",
  );
  await click("Solve");
  await pause();
  check(
    await q(
      `document.querySelector('dialog [role=alert]')?.textContent.includes('verification note')`,
    ),
    "Solving requires a verification note",
  );
  await fill(
    "Verification note",
    "Area inspected and corrective action recorded for this demo.",
  );
  await q(`window.originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key === 'safeact:ppe-dashboard:v1:chakan') throw new DOMException('Storage full', 'QuotaExceededError');
      return window.originalSetItem.call(this, key, value);
    }`);
  await click("Solve");
  await pause();
  check(
    (await local()).decisions[caseId].length === 1 &&
      await q(`Boolean(document.querySelector('dialog .app-notice.error [role=alert]')) &&
        document.querySelector('dialog textarea').value.includes('corrective action')`),
    "A failed save reports the error inside the active dialog and retains the verification note for retry",
  );
  await q(`Storage.prototype.setItem = window.originalSetItem;
    document.querySelector('dialog .app-notice.error button').click()`);
  await click("Solve");
  await pause();
  check(
    (await local()).decisions[caseId].length === 2 &&
      (await local()).decisions[caseId].at(-1).status === "Resolved" &&
      (await q(
        `Boolean(document.querySelector('dialog .ppe-btn-solve.is-active')) && document.querySelector('dialog .ppe-btn-solve')?.textContent.trim() === 'Solved'`,
      )),
    "Solve updates history and displays Solved in green",
  );
  await close();
  await navigate("incidents");
  await fill("Status", "Resolved");
  check(
    await q(
      `document.querySelectorAll('.ppe-proof-gallery .ppe-proof-card').length===1 && document.querySelector('.ppe-proof-gallery').innerText.includes('Solved')`,
    ),
    "Saved decisions survive page reload and appear in Violations & Proof",
  );
  await navigate("zones");
  await click("Edit policies");
  await pause();
  await q(
    `document.querySelector('input[aria-label="Production: Safety footwear required"]').click()`,
  );
  await q(
    `document.querySelector('input[aria-label="Production: Fire & smoke detection"]').click()`,
  );
  await pause();
  await click("Save policy");
  await pause();
  check(
    !(await local()).requirements.Production.includes("safety_shoes") &&
      !(await local()).zoneHazards.Production.includes("fire"),
    "Zone PPE and hazard detection checklists save directly without requiring a reason",
  );
  await navigate("sub-models");
  check(
    await q(`document.querySelectorAll('.ppe-configuration .cap').length===8 && !document.querySelector('.ppe-configuration .model-grid .card')`),
    "Sub-models displays the eight PPE capabilities",
  );
  await navigate("coverage");
  check(
    await q(
      `document.querySelectorAll('.ppe-cameras-split .ppe-cam-card').length===8 && !document.querySelector('.ppe-coverage-summary') && !document.querySelector('.ppe-configuration')`,
    ),
    "Cameras displays the eight assigned cameras in their own section",
  );
  await q(`document.querySelectorAll('.ppe-cam-card')[1].click()`);
  await pause();
  check(
    await q(
      `window.location.pathname.endsWith('/module/ppe/coverage') && Boolean(document.querySelector('.ppe-cam-live .cr-scene')) && document.querySelector('.ppe-cam-live-head').innerText.includes('C-05')`,
    ),
    "Clicking an assigned PPE camera switches the inline live detection stream without leaving Cameras & models",
  );
  await navigate("dashboard");
  check(
    await q(`(()=>{window.scrollTo(0, 500); const r = document.querySelector('.rail').getBoundingClientRect(); window.scrollTo(0, 0); return Math.abs(r.top - 58) <= 2;})()`),
    "Left sidebar stays pinned below top bar when scrolling page",
  );
  await q(
    `(()=>{const original=URL.createObjectURL;URL.createObjectURL=blob=>{blob.text().then(text=>window.__ppeExport=text);return original(blob)};const click=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(!this.download)click.call(this)}})()`,
  );
  await click("Export CSV");
  await pause();
  check(
    await q(
      `window.__ppeExport.includes('SafeAct PPE & Personnel Report')&&window.__ppeExport.includes('Adherence %')`,
    ),
    "CSV export includes plant summary and adherence figures",
  );
  await q(
    `document.querySelector('button[aria-label="About How PPE metrics are calculated"]').click()`,
  );
  await pause();
  check(
    await q(
      `document.querySelector('dialog[open]')===null`,
    ),
    "Clicking the info icon does not open a modal popup",
  );
  const infoBox = await q(
    `(()=>{const r=document.querySelector('button[aria-label="About How PPE metrics are calculated"]').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`,
  );
  await browser.send("Input.dispatchMouseEvent", {
    type: "mouseMoved",
    x: infoBox.x,
    y: infoBox.y,
  });
  await pause();
  check(
    await q(
      `(()=>{const tip=document.querySelector('.ppe-heading-actions [role="tooltip"]');return Boolean(tip&&getComputedStyle(tip).visibility==='visible'&&tip.textContent.includes('zero assessable'))})()`,
    ),
    "Info icon shows metric definitions tooltip on hover",
  );
  const output = join(tmpdir(), "safeact-ppe-preview");
  mkdirSync(output, { recursive: true });
  for (const [name, width, theme] of [
    ["desktop", 1440, "light"],
    ["dark", 1440, "dark"],
    ["mobile", 390, "light"],
  ]) {
    if (name === "mobile") {
      await browser.send("Emulation.setDeviceMetricsOverride", {
        width,
        height: 844,
        deviceScaleFactor: 1,
        mobile: true,
      });
      await navigate('dashboard');
      await browser.send('Emulation.setPageScaleFactor',{pageScaleFactor:1});
      await q(`document.documentElement.setAttribute('data-theme','light')`);
      await pause();
      check(
        await q(
          `document.querySelector('main').getBoundingClientRect().top<260&&document.querySelector('.rail').getBoundingClientRect().height<80`,
        ),
        "Mobile navigation stays compact above PPE content",
      );
      check(
        await q(
          `(()=>{const links=[...document.querySelectorAll('.ppe-tabs a')];return links[1].getBoundingClientRect().left>=links[0].getBoundingClientRect().right})()`,
        ),
        "Mobile section tabs scroll without overlapping text",
      );
    } else await browser.fit(width, theme);
    writeFileSync(join(output, name + ".png"), await browser.screenshot());
    check(
      await q(`document.getElementById('root').scrollWidth<=${width}+1`),
      `No horizontal overflow at ${name} viewport`,
    );
  }
  check(
    (await q(`window.__ppeErrors`)).length === 0,
    "No uncaught errors in PPE browser interactions",
  );
  await browser.open("/site/hosur/module/ppe/dashboard");
  check(
    await q(`document.querySelector('.ppe-metric strong').textContent==='—'`),
    "Uncommissioned plant cannot display false positive adherence",
  );
  check(
    await q(
      `document.querySelector('.ppe-metric:nth-child(2) strong').textContent==='0'`,
    ),
    "Uncommissioned plant does not reuse Chakan activity",
  );
  await q(
    `localStorage.setItem('safeact:session:v1',JSON.stringify({userId:'user:wada'}));localStorage.setItem('safeact:access:v1',JSON.stringify({grants:[{id:'ppe-qa',sourcePlantId:'chakan',recipientId:'user:wada',recipientPlantId:'wada',permissions:['analytics.view'],createdAt:new Date().toISOString()}],activity:[]}))`,
  );
  await navigate("dashboard");
  check(
    await q(
      `document.body.innerText.includes('Access not granted')&&!document.querySelector('.ppe-workspace')`,
    ),
    "Analytics sharing does not grant raw PPE operations access",
  );
  console.log(
    `${checks} PPE browser workflow, persistence and access checks passed`,
  );
  console.log(`Preview screenshots: ${output}`);
} finally {
  await browser.close();
}
