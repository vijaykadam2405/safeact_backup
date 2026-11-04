/** Import the Figma MCP reference code as native CSS and editable DOM data.
 * Run: node scripts/import-anpr.mjs <contexts.json>
 * No Tailwind runtime, remote frames, or screenshot-as-UI is used.
 */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { parse } = require('@babel/parser')
const sources = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
const out = path.resolve('public/anpr/design')
fs.mkdirSync(out, { recursive: true })
const classes = new Map(), unsupported = new Set(), assets = new Map()
const basic = {
 absolute:'position:absolute',relative:'position:relative',flex:'display:flex',grid:'display:grid',block:'display:block',contents:'display:contents','inline-grid':'display:inline-grid',
 'flex-col':'flex-direction:column','content-stretch':'align-content:stretch','items-center':'align-items:center','items-start':'align-items:flex-start','items-end':'align-items:flex-end',
 'justify-center':'justify-content:center','justify-between':'justify-content:space-between','justify-end':'justify-content:flex-end',
 'shrink-0':'flex-shrink:0','flex-none':'flex:none','self-stretch':'align-self:stretch','self-start':'align-self:flex-start','justify-self-start':'justify-self:start','justify-self-stretch':'justify-self:stretch','place-items-start':'place-items:start',
 'overflow-clip':'overflow:clip','overflow-hidden':'overflow:hidden','overflow-x-clip':'overflow-x:clip','overflow-y-auto':'overflow-y:auto',
 'size-full':'width:100%;height:100%','w-full':'width:100%','h-full':'height:100%','h-px':'height:1px','w-px':'width:1px','min-h-px':'min-height:1px','min-w-px':'min-width:1px','max-w-none':'max-width:none','w-0':'width:0',
 'inset-0':'inset:0','top-0':'top:0','right-0':'right:0','bottom-0':'bottom:0','left-0':'left:0','top-px':'top:1px','ml-0':'margin-left:0','mt-0':'margin-top:0',
 'top-1/2':'top:50%','top-3/4':'top:75%','left-1/2':'left:50%','left-1/4':'left:25%','left-3/4':'left:75%','right-1/4':'right:25%',
 '-translate-x-1/2':'--anpr-tx:-50%','-translate-y-1/2':'--anpr-ty:-50%','translate-y-full':'--anpr-ty:100%','rotate-180':'rotate:180deg',
 'text-center':'text-align:center','text-left':'text-align:left','text-right':'text-align:right','text-white':'color:white','text-black':'color:black','bg-white':'background-color:white',
 'font-bold':'font-weight:700','font-semibold':'font-weight:600','font-medium':'font-weight:500','font-normal':'font-weight:400',italic:'font-style:italic','not-italic':'font-style:normal',
 uppercase:'text-transform:uppercase',underline:'text-decoration:underline','decoration-solid':'text-decoration-style:solid','decoration-from-font':'text-decoration-thickness:from-font',
 'text-ellipsis':'text-overflow:ellipsis','whitespace-nowrap':'white-space:nowrap','whitespace-pre-wrap':'white-space:pre-wrap','object-cover':'object-fit:cover','cursor-pointer':'cursor:pointer','pointer-events-none':'pointer-events:none',
 border:'border-width:1px','border-2':'border-width:2px','border-t':'border-top-width:1px','border-b':'border-bottom-width:1px','border-l':'border-left-width:1px','border-b-2':'border-bottom-width:2px','border-l-2':'border-left-width:2px','border-black':'border-color:black','border-solid':'border-style:solid','border-dashed':'border-style:dashed',
 'bg-gradient-to-b':'background-image:linear-gradient(to bottom,var(--anpr-from),var(--anpr-to))','bg-gradient-to-t':'background-image:linear-gradient(to top,var(--anpr-from),var(--anpr-to))','bg-gradient-to-r':'background-image:linear-gradient(to right,var(--anpr-from),var(--anpr-to))','via-1/2':'',
}
const prop={w:'width',h:'height','min-w':'min-width','min-h':'min-height','max-w':'max-width','max-h':'max-height',top:'top',left:'left',right:'right',bottom:'bottom',gap:'gap','gap-x':'column-gap','gap-y':'row-gap',leading:'line-height',tracking:'letter-spacing',rounded:'border-radius',shadow:'box-shadow',opacity:'opacity',p:'padding',px:'padding-inline',py:'padding-block',pt:'padding-top',pb:'padding-bottom',pl:'padding-left',pr:'padding-right',m:'margin',mt:'margin-top',mb:'margin-bottom',ml:'margin-left',mr:'margin-right','grid-cols':'grid-template-columns','grid-rows':'grid-template-rows','backdrop-blur':'backdrop-filter','drop-shadow':'filter',z:'z-index',grow:'flex-grow',shrink:'flex-shrink',basis:'flex-basis',decoration:'text-decoration-color',stroke:'stroke',fill:'fill',indent:'text-indent'}
function value(s){
 s=s.replace(/_/g,' ')
 let guard=0
 while(s.includes('var(')&&guard++<40){const start=s.lastIndexOf('var(');let depth=1,end=start+4,comma=-1;for(;end<s.length;end++){const c=s[end];if(c==='(')depth++;if(c===')')depth--;if(c===','&&depth===1&&comma<0)comma=end;if(depth===0)break}if(end>=s.length)break;s=s.slice(0,start)+(comma>=0?s.slice(comma+1,end):'inherit')+s.slice(end+1)}
 return s.replace(/calc\(([^)]*)\)/g,(_,c)=>'calc('+c.replace(/(?<=[\d%])([+-])(?=[\d.])/g,' $1 ')+')')
}
function css(c){
 if(c in basic)return basic[c]
 let m=c.match(/^opacity-(\d+)$/);if(m)return 'opacity:'+Number(m[1])/100
 m=c.match(/^(col|row)-(\d+)$/);if(m)return `grid-${m[1]==='col'?'column':'row'}:${m[2]}`
 if(c.startsWith('[')&&c.endsWith(']'))return value(c.slice(1,-1))
 m=c.match(/^(.+?)-\[([\s\S]*)\]$/)
 if(!m){if(c==='right-1/2')return 'right:50%';unsupported.add(c);return ''}
 const k=m[1],v=value(m[2])
 if(k==='size')return `width:${v};height:${v}`
 if(k==='bg')return `background-color:${v}`
 if(k==='text')return /^(?:-?\d|calc\(|var\(--font-size)/.test(v)?`font-size:${v}`:`color:${v}`
 if(k==='font')return `font-family:${v.replace(/:[^']+/, '')},sans-serif`
 if(k==='border')return /^(?:\d|calc\()/.test(v)?`border-width:${v}`:`border-color:${v}`
 if(k==='from'||k==='to'||k==='via')return `--anpr-${k}:${v}`
 if(k==='flex')return `flex:${v}`
 if(k==='inset')return `inset:${v}`
 if(/^border-[btlr]$/.test(k))return `border-${{b:'bottom',t:'top',l:'left',r:'right'}[k.at(-1)]}-width:${v}`
 if(/^rounded-[bt][lr]$/.test(k))return `border-${k[8]==='b'?'bottom':'top'}-${k[9]==='l'?'left':'right'}-radius:${v}`
 if(k==='translate-x'||k==='-translate-x')return `--anpr-tx:${k[0]==='-'?'-':''}${v}`
 if(k==='translate-y'||k==='-translate-y')return `--anpr-ty:${k[0]==='-'?'-':''}${v}`
 if(k==='backdrop-blur')return `backdrop-filter:blur(${v})`
 if(k==='drop-shadow')return `filter:drop-shadow(${v})`
 if(prop[k])return `${prop[k]}:${v}`
 unsupported.add(c);return ''
}
function className(s){return s.split(/\s+/).filter(Boolean).map(c=>{if(!classes.has(c))classes.set(c,{name:'g'+classes.size,css:css(c)});return classes.get(c).name}).join(' ')}
function evaluate(n,vars){
 if(!n)return ''
 if(n.type==='StringLiteral'||n.type==='NumericLiteral'||n.type==='BooleanLiteral')return n.value
 if(n.type==='Identifier')return vars[n.name]??''
 if(n.type==='TemplateLiteral')return n.quasis.map((q,i)=>q.value.cooked+(n.expressions[i]?evaluate(n.expressions[i],vars):'')).join('')
 if(n.type==='ObjectExpression')return Object.fromEntries(n.properties.map(p=>[p.key.name??p.key.value,evaluate(p.value,vars)]))
 if(n.type==='JSXElement'||n.type==='JSXFragment')return convert(n,vars)
 if(n.type==='NullLiteral')return ''
 throw Error('Unsupported expression '+n.type)
}
function convert(n,vars){
 if(n.type==='JSXText')return n.value.replace(/^\s*\n\s*|\s*\n\s*$/g,'').replace(/\s*\n\s*/g,' ')
 if(n.type==='JSXExpressionContainer')return evaluate(n.expression,vars)
 if(n.type==='JSXFragment')return {tag:'div',children:n.children.map(x=>convert(x,vars)).filter(Boolean)}
 const attrs=Object.fromEntries(n.openingElement.attributes.filter(a=>a.type==='JSXAttribute').map(a=>[a.name.name,a.value?.type==='JSXExpressionContainer'?evaluate(a.value.expression,vars):a.value?.value??true]))
 const raw=attrs.className??''
 if(/top-\[-19999px\]/.test(raw))return ''
 const result={tag:n.openingElement.name.name, id:attrs['data-node-id'],name:attrs['data-name'],className:className(raw),children:n.children.map(x=>convert(x,vars)).filter(Boolean)}
 const dimension=k=>Number(raw.match(new RegExp('(?:^| )'+k+'-\\[(-?[0-9.]+)px\\]'))?.[1])||0
 result.geometry={height:dimension('h'),width:dimension('w'),top:dimension('top')}
 if(attrs.style)result.style=attrs.style
 if(attrs.src){const url=attrs.src;const file=url.split('/').at(-1);assets.set(url,file);result.src='/anpr/assets/'+file;result.alt=attrs.alt??''}
 if(['svg','path','rect','circle','line','polyline','polygon','ellipse','g'].includes(result.tag))result.attributes=Object.fromEntries(['viewBox','fill','d','stroke','strokeWidth','strokeLinecap','strokeLinejoin','xmlns','width','height','cx','cy','r','x','y','rx','points','transform'].filter(k=>attrs[k]!==undefined).map(k=>[k,attrs[k]]))
 return result
}
const manifest=[]
const navigation=[]
function text(n){return typeof n==='string'?n:(n.children||[]).map(text).join(' ').replace(/\s+/g,' ').trim()}
function annotate(n,parent,ancestors=[]){
 if(typeof n==='string')return
 const name=n.name||''
 if(/^(?:Input|Text Input|Select|Textarea|Text Area|textarea)(?: |$|Wrapper)/.test(name)||name.includes('resize-none')){
  n.control=/^Select/.test(name)?'select':/area|resize-none/i.test(name)?'textarea':'input'
  const own=text(n);const trail=[...ancestors,parent].filter(Boolean);let child=n;const candidates=[]
  for(const ancestor of trail.reverse()){const at=ancestor.children.indexOf(child);candidates.push(...ancestor.children.slice(0,at).reverse().map(text).filter(t=>t&&t.length<100&&!/^(kg|MT|kg ·|REQ$|OPT$)/.test(t)));child=ancestor}
  n.label=candidates[0]||own||parent?.name||'Value'
  if(n.label.length>100)n.label=own||'Value'
  const firstText=n.children.find(c=>typeof c==='object'&&c.tag==='p')
  n.value=firstText?text(firstText):own
 }
 if(/checkbox|Checkbox/.test(name))n.control='checkbox'
 if(/Button(?: |$)/.test(name)||n.id==='59:6938')n.action=text(n)
 if(/^divide-y|^tbody|TableBody/.test(name))n.tableBody=true
 for(const c of n.children||[]){if(typeof c!=='string'&&n.tableBody)c.row=true;annotate(c,n,[...ancestors,parent].filter(Boolean))}
}
for(const source of sources){
 if(!source.code)continue
 const ast=parse(source.code,{sourceType:'module',plugins:['jsx']});const vars={};let root
 for(const s of ast.program.body){
  if(s.type==='VariableDeclaration')for(const d of s.declarations)vars[d.id.name]=evaluate(d.init,vars)
  if(s.type==='ExportDefaultDeclaration'){const ret=s.declaration.body.body.find(b=>b.type==='ReturnStatement');root=convert(ret.argument,vars)}
 }
 if(!root)throw Error('Missing root '+source.id)
 annotate(root)
 if(source.id==='1:648'){
  const getImage=n=>n.src||n.children?.filter(c=>typeof c!=='string').map(getImage).find(Boolean)
  const walk=n=>{if(typeof n==='string')return;if(n.name?.startsWith('Link ')){const label=text(n);if(label.length<30)navigation.push({label,src:getImage(n)})}n.children?.forEach(walk)};walk(root)
 }
 fs.writeFileSync(path.join(out,source.id.replace(':','-')+'.json'),JSON.stringify(root))
 manifest.push({id:source.id,name:root.name})
}
fs.writeFileSync('src/styles/anpr-design.css','/* Generated native CSS from the supplied Figma design. Scoped to Access & ANPR. */\n'+[...classes.values()].filter(x=>x.css).map(x=>`.anpr ${'.'+x.name}{${x.css}}`).join('\n'))
fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2))
fs.writeFileSync(path.join(out,'navigation.json'),JSON.stringify(navigation,null,2))
fs.writeFileSync(path.join(out,'asset-downloads.json'),JSON.stringify([...assets].map(([url,file])=>({url,file}))))
console.log(JSON.stringify({screens:manifest.length,classes:classes.size,assets:assets.size,unsupported:[...unsupported]},null,2))
