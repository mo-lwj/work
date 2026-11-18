import {mkdir,copyFile,readFile,writeFile,readdir,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
export const root=fileURLToPath(new URL('../',import.meta.url));
export async function build(){
 const out=path.join(root,'www');await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
 async function copy(source,target,jsOnly=false){await mkdir(target,{recursive:true});for(const entry of await readdir(source,{withFileTypes:true})){const from=path.join(source,entry.name),to=path.join(target,entry.name);if(entry.isDirectory())await copy(from,to,jsOnly);else if(!jsOnly||entry.name.endsWith('.js')){let content=await readFile(from,'utf8');if(jsOnly)content=content.replace(/(from\s*['"]|import\(['"])(\.\.?\/[^'"]+)(['"])/g,(_,a,b,c)=>a+b+(/\.[a-z]+$/i.test(b)?'':'.js')+c);await writeFile(to,content);}}}
 await copy(path.join(root,'src'),path.join(out,'src'));
 for(const file of ['index.html','manifest.webmanifest'])await copyFile(path.join(root,file),path.join(out,file));
 await mkdir(path.join(out,'vendor/core'),{recursive:true});await copyFile(path.join(root,'node_modules/@capacitor/core/dist/index.js'),path.join(out,'vendor/core/index.js'));
 for(const plugin of ['share','filesystem'])await copy(path.join(root,`node_modules/@capacitor/${plugin}/dist/esm`),path.join(out,`vendor/${plugin}`),true);
 const assets=[];async function list(dir){for(const entry of await readdir(dir,{withFileTypes:true})){const p=path.join(dir,entry.name);if(entry.isDirectory())await list(p);else assets.push('./'+path.relative(out,p).replaceAll('\\','/'));}}await list(out);
 const version='keheng-'+Date.now();await writeFile(path.join(out,'sw.js'),`const CACHE=${JSON.stringify(version)};const ASSETS=${JSON.stringify(['./',...assets])};self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('keheng-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));});`);
 console.log(`Offline build ready: ${assets.length+1} local resources → www/`);return out;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await build();
