import { createState, executeCommand, validateState, exportBackup } from './domain.mjs';

export async function openStore(name='keheng-ledger') {
  const db=await new Promise((resolve,reject)=>{const request=indexedDB.open(name,1);request.onupgradeneeded=()=>request.result.createObjectStore('state');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
  const listeners=new Set();
  const channel=typeof BroadcastChannel!=='undefined'?new BroadcastChannel(name):null;
  let observedGeneration;
  const notify=(external,event={})=>listeners.forEach(fn=>fn({external,...event}));
  if(channel) channel.onmessage=event=>notify(true,event.data);
  db.onversionchange=()=>db.close();
  function transact(command,{observe=true,metadataOnly=false}={}) {
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('state',command?'readwrite':'readonly'), table=tx.objectStore('state');
      let result, error, generation;
      const request=table.get('current');
      const metadata=table.get('recovery');
      metadata.onsuccess=()=>{
        try {
          const current=request.result||createState();
          const meta=metadata.result||{generation:0,events:[]};generation=meta.generation;
          if(command) {
            if(observedGeneration!==generation)throw new Error('另一页面已恢复账本，请显式刷新后重新操作');
            result=executeCommand(current,command);table.put(result,'current');
            if(command.type==='restore') {generation++;meta.generation=generation;meta.events.push({generation,at:new Date().toISOString(),source:String(command.restoreSource||'JSON 备份').slice(0,200)});table.put(meta,'recovery');}
          }
          else if(metadataOnly)result=metadataOnly==='generation'?meta.generation:meta.events;
          else {validateState(current);result=current;}
        } catch(e) {error=e;tx.abort();}
      };
      tx.oncomplete=()=>{if(observe||command)observedGeneration=generation;resolve(result);if(command){const event={restored:command.type==='restore',generation};channel?.postMessage(event);notify(false,event);}};
      tx.onabort=()=>reject(error||tx.error||new Error('本机数据事务已取消'));
      tx.onerror=()=>{error ||= tx.error;};
    });
  }
  await transact();
  return {read:()=>transact(),dispatch:command=>transact(command),backup:async()=>exportBackup(await transact(undefined,{observe:false})),recoveryEvents:()=>transact(undefined,{observe:false,metadataOnly:true}),isCurrent:async()=>await transact(undefined,{observe:false,metadataOnly:'generation'})===observedGeneration,subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);},close(){channel?.close();db.close();}};
}
