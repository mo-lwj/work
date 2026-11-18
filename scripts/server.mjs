import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {build} from './build.mjs';
const root=await build();const port=Number(process.env.PORT||4173);
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json'};
createServer(async(request,response)=>{try{const pathname=decodeURIComponent(new URL(request.url,'http://localhost').pathname);const resolved=path.resolve(root,'.'+pathname,pathname.endsWith('/')?'index.html':'');if(resolved!==root&&!resolved.startsWith(root+path.sep)){response.writeHead(403).end();return;}const data=await readFile(resolved);response.writeHead(200,{'Content-Type':types[path.extname(resolved)]||'application/octet-stream','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});response.end(data);}catch{response.writeHead(404).end('Not found');}}).listen(port,'127.0.0.1',()=>console.log(`课衡：http://127.0.0.1:${port}`));
