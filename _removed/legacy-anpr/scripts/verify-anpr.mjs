import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
const root=path.resolve('public')
const manifest=JSON.parse(fs.readFileSync(path.join(root,'anpr/design/manifest.json'),'utf8'))
const assets=new Set();let nodes=0,controls=0
function walk(n){
 if(typeof n==='string')return
 nodes++
 if(n.src){assert(!/^https?:/.test(n.src),'Temporary asset URL must not ship');const file=path.join(root,n.src);assert(fs.existsSync(file),'Missing '+n.src);assert(fs.statSync(file).size>0,'Empty '+n.src);assets.add(n.src)}
 if(n.control&&n.control!=='checkbox'){controls++;assert(n.label,'Unlabelled control '+n.id)}
 for(const c of n.children||[])walk(c)
}
for(const screen of manifest){const file=path.join(root,'anpr/design',screen.id.replace(':','-')+'.json');const tree=JSON.parse(fs.readFileSync(file,'utf8'));assert.equal(tree.id,screen.id);walk(tree)}
const css=fs.readFileSync('src/styles/anpr-design.css','utf8')
assert(!css.includes('var(--color/'),'Unresolved Figma variable syntax')
assert(!css.includes('tailwind'),'A Tailwind runtime must not be required')
assert(manifest.length>=50,'The complete design inventory must be present')
console.log(JSON.stringify({screens:manifest.length,nodes,editableControls:controls,localAssets:assets.size,verified:true},null,2))
