import fs from 'node:fs'
const items=JSON.parse(fs.readFileSync('public/anpr/design/asset-downloads.json','utf8'))
fs.mkdirSync('public/anpr/assets',{recursive:true})
let index=0, completed=0;const failures=[]
await Promise.all(Array.from({length:16},async()=>{
 while(index<items.length){const item=items[index++];const dest='public/anpr/assets/'+item.file
  if(fs.existsSync(dest)&&fs.statSync(dest).size>0){completed++;continue}
  for(let attempt=0;attempt<3;attempt++)try{
   const response=await fetch(item.url);if(!response.ok)throw Error(String(response.status))
   const bytes=Buffer.from(await response.arrayBuffer());if(!bytes.length)throw Error('empty asset')
   fs.writeFileSync(dest,bytes);completed++;break
  }catch(e){if(attempt===2)failures.push({file:item.file,error:String(e)})}
  if(completed%100===0)console.log(completed+'/'+items.length)
 }
}))
console.log(JSON.stringify({completed,failures}));if(failures.length)process.exitCode=1
else{fs.writeFileSync('public/anpr/assets/manifest.json',JSON.stringify(items.map(i=>({file:i.file,bytes:fs.statSync('public/anpr/assets/'+i.file).size})),null,2));fs.unlinkSync('public/anpr/design/asset-downloads.json')}
