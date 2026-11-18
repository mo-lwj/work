// Native export is dependency-injected so its contract can be tested without a phone.
export function readBlobBase64(blob, Reader=globalThis.FileReader) {
  return new Promise((resolve,reject)=>{
    const reader=new Reader();
    reader.onload=()=>{const value=reader.result;if(typeof value!=='string'||!value.includes(','))reject(new Error('文件读取格式无效'));else resolve(value.slice(value.indexOf(',')+1));};
    reader.onerror=()=>reject(reader.error||new Error('文件读取失败'));
    reader.onabort=()=>reject(new Error('文件读取已取消'));
    reader.readAsDataURL(blob);
  });
}
export function createFileExporter({isNative,writeFile,share,cacheDirectory,download,readBase64=readBlobBase64}) {
  return async function(files,{title='导出文件'}={}) {
    if(!isNative){for(const file of files)await download(file.blob,file.name);return;}
    const uris=[];
    for(const [index,file] of files.entries()) {
      const name=file.name.replace(/[\\/:*?"<>|]/g,'_');
      const {uri}=await writeFile({path:`export-${Date.now()}-${index}-${name}`,data:await readBase64(file.blob),directory:cacheDirectory});
      if(typeof uri!=='string'||!uri)throw new Error('原生文件导出未返回位置');uris.push(uri);
    }
    await share({title,files:uris,dialogTitle:'选择保存到文件或发送给家长'});
  };
}
export function downloadBlob(blob,name) {
  const url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
}
export async function exportFiles(files,options={}) {
  const {Capacitor}=await import('@capacitor/core');
  if(!Capacitor.isNativePlatform())return createFileExporter({isNative:false,download:downloadBlob})(files,options);
  const {Filesystem,Directory}=await import('@capacitor/filesystem'),{Share}=await import('@capacitor/share');
  return createFileExporter({isNative:true,writeFile:args=>Filesystem.writeFile(args),share:args=>Share.share(args),cacheDirectory:Directory.Cache})(files,options);
}
