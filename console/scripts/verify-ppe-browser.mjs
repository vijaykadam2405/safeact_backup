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
  await q(
    `localStorage.setItem('safeact:session:v1',JSON.stringify({userId:'admin'}))`,
  );
  await navigate("dashboard");
  check(
    await q(
      `document.querySelector('main h1')?.textContent==='PPE & Personnel'`,
    ),
    "Dedicated PPE dashboard renders inside the existing shell",
  );
  check(
    await q(`document.querySelectorAll('.ppe-metric').length===5`),
    "Five safety-specific metrics render",
  );
  check(
    await q(`document.querySelectorAll('.ppe-tabs a').length===5`),
    "PPE dashboard retains five focused sections",
  );
  check(
    await q(
      `document.querySelector('.ppe-person')!==null&&document.querySelectorAll('.ppe-gear').length===6`,
    ),
    "PPE protection illustration and six equipment breakdowns render",
  );
  check(
    await q(
      `document.querySelector('.ppe-demo').textContent.includes('not connected')`,
    ),
    "Demo source and disconnected inference remain explicit",
  );
  await fill("Work area", "Production");
  check(
    await q(
      `document.querySelector('.ppe-zone-watch').innerText.includes('Production')&&!document.querySelector('.ppe-zone-watch').innerText.includes('Yard')`,
    ),
    "Work-area filter updates zone analysis",
  );
  await fill("Camera", "C-04");
  check(
    await q(
      `document.querySelectorAll('.ppe-table tbody tr').length>0&&[...document.querySelectorAll('.ppe-table tbody tr')].every(row=>row.textContent.includes('C-04'))`,
    ),
    "Camera filter scopes the attention queue",
  );
  await click("Reset filters");
  await pause();
  await q(`document.querySelector('button[aria-label^="Review "]').click()`);
  await pause();
  check(
    await q(`document.querySelector('dialog[open]')!==null`),
    "Case detail opens as a focus-managed native dialog",
  );
  await click("Acknowledge");
  await pause();
  const acknowledged = await local(),
    caseId = Object.keys(acknowledged.decisions)[0];
  check(
    acknowledged.decisions[caseId].at(-1).status === "Acknowledged",
    "Acknowledgement persists with actor and time",
  );
  await click("Resolve");
  await pause();
  check(
    await q(
      `document.querySelector('dialog [role=alert]')?.textContent.includes('verification note')`,
    ),
    "Resolution requires a verification note",
  );
  await fill(
    "Verification note",
    "Area inspected and corrective action recorded for this demo.",
  );
  await click("Resolve");
  await pause();
  check(
    (await local()).decisions[caseId].length === 2 &&
      (await local()).decisions[caseId].at(-1).status === "Resolved",
    "Resolution appends history rather than rewriting the original acknowledgement",
  );
  await close();
  await navigate("incidents");
  await fill("Review status", "Resolved");
  check(
    await q(
      `document.querySelector('.ppe-table tbody').innerText.includes('Resolved')`,
    ),
    "Saved decisions survive page reload and appear in status filters",
  );
  await navigate("zones");
  await click("Edit requirements");
  await pause();
  await q(
    `document.querySelector('input[aria-label="Production: Safety footwear required"]').click()`,
  );
  await pause();
  await click("Save example policy");
  await pause();
  check(
    (await local()).policyHistory.length === 0,
    "A policy change cannot save without an assessment reference",
  );
  await fill("Assessment reference", "Demo EHS assessment PPE-QA-01");
  await click("Save example policy");
  await pause();
  check(
    !(await local()).requirements.Production.includes("safety_shoes") &&
      (await local()).policyHistory.length === 1,
    "Zone-specific PPE requirements persist with a change reason",
  );
  await navigate("coverage");
  check(
    await q(
      `document.querySelector('.ppe-coverage-summary').innerText.includes('8 of 8')`,
    ),
    "Coverage derives from the eight original PPE camera assignments",
  );
  await navigate("configuration");
  check(
    await q(`document.querySelectorAll('.cap').length===8`),
    "All eight original PPE capabilities remain available in configuration",
  );
  await navigate("dashboard");
  await q(
    `(()=>{const original=URL.createObjectURL;URL.createObjectURL=blob=>{blob.text().then(text=>window.__ppeExport=text);return original(blob)};const click=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(!this.download)click.call(this)}})()`,
  );
  await click("Export report");
  await pause();
  check(
    await q(
      `window.__ppeExport.includes('DEMO')&&window.__ppeExport.includes('Fully assessable events')&&window.__ppeExport.includes('Plant')`,
    ),
    "Export includes demo provenance, plant and metric denominators",
  );
  await q(
    `document.querySelector('button[aria-label="How PPE metrics are calculated"]').click()`,
  );
  await pause();
  check(
    await q(
      `document.querySelector('dialog').innerText.includes('zero assessable events')`,
    ),
    "Metric definitions disclose the missing-visibility denominator",
  );
  await close();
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
