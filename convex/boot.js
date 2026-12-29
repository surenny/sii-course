'use strict';
if(top!==self)throw Error('请直接打开本站');
const el=s=>document.querySelector(s),notice=el('#notice');
let activeKey=null;
async function vault(action,key){
 const db=await new Promise((resolve,reject)=>{
 const req=indexedDB.open('convex-v1',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('keys');
 req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)
 });
 return new Promise((resolve,reject)=>{
 const tx=db.transaction('keys','readwrite'),obj=tx.objectStore('keys');
 const req=action==='read'?obj.get(1):action==='clear'?obj.delete(1):obj.put(key,1);
 tx.oncomplete=()=>{db.close();resolve(req.result)};tx.onabort=()=>reject(tx.error)
 })
}
async function readPage(id){
 const [part,start,size]=packs[id];
 const url='assets/'+part+'.bin';
 const end=start+size;
 let res;
 try{res=await fetch(url,{credentials:'omit',headers:{Range:'bytes='+start+'-'+(end-1)}})}catch{}
 if(!res?.ok)res=await fetch(url,{credentials:'omit'});
 if(!res.ok)throw Error('资源加载失败');
 const raw=await res.arrayBuffer();
 const bytes=res.status===206?raw:raw.slice(start,end);
 if(bytes.byteLength!==size)throw Error('资源不完整');
 return /^[ABC]/.test(id)?bytes:decrypt(id+'.bin',activeKey,new Uint8Array(bytes))
}
async function unseal(name,key){
 const res=await fetch('v1/'+name,{credentials:'omit'});
 if(!res.ok)throw Error('资源加载失败');
 const bytes=new Uint8Array(await res.arrayBuffer());
 return decrypt(name,key,bytes)
}
function decrypt(name,key,bytes){
 return crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:new TextEncoder().encode(name)},key,bytes.slice(12))
}
async function content(key){
 const bytes=await unseal('course.bin',key);
 const d=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
 return Object.assign(d,JSON.parse(new TextDecoder().decode(await unseal('extra.bin',key))))
}
const urls=new Map();
async function loadImage(im){
 const id=im.dataset.page;if(!id)return;
 if(!urls.has(id))urls.set(id,readPage(id).then(b=>URL.createObjectURL(new Blob([b],{type:'image/webp'}))));
 try{im.src=await urls.get(id);delete im.dataset.page}
 catch(e){urls.delete(id);im.alt='页面加载失败，请刷新重试';notice.textContent='部分资料加载失败，请刷新重试。'}
}
new MutationObserver(()=>document.querySelectorAll('img[data-page]').forEach(loadImage)).observe(document.body,{childList:true,subtree:true});
function imageAttr(k){return 'data-page="'+k+'"'}
async function unlock(){
 notice.textContent='正在本机解锁…';
 try{
 const file=el('#credential').files[0];
 if(file&&file.size>200)throw Error();
 const raw=Uint8Array.from(atob((file?await file.text():el('#pass').value).trim()),c=>c.charCodeAt(0));
 if(raw.length!==32)throw Error();
 const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);raw.fill(0);
 const data=await content(key);
 el('#pass').value='';el('#credential').value='';
 if(el('#remember').checked)await vault('save',key);
 else await vault('clear');
 launch(data,key);
 }catch{notice.textContent='未解锁。请检查凭据、网络及浏览器本地存储权限后重试。'}
}
el('#credential').onchange=unlock;
el('#lockbox').addEventListener('dragover',e=>e.preventDefault());
el('#lockbox').addEventListener('drop',e=>{e.preventDefault();el('#credential').files=e.dataTransfer.files;unlock()});el('#enter').onclick=unlock;
el('#pass').onkeydown=e=>{if(e.key==='Enter')unlock()};
el('#forget').onclick=async()=>{await vault('clear');location.replace(location.pathname);location.reload()};
let stop;
function launch(db,key){
 if(stop)stop();
 activeKey=key;
 el('#lockbox').hidden=!!key;el('#forget').hidden=!key;
 notice.textContent=key?'完整版 · 仅在此浏览器解锁':'公开版 · 10 组自测、54 组课件题、324 页公开讲义';
 el('#topics').href=key?'#T13':'#S01';el('#topics').textContent=key?'教师 40 题':'自测';
 el('#old').href=key?'#Q1':'#F10';el('#old').textContent=key?'旧题库':'课件题';
 el('#source').textContent=key?'范围与证据':'公开来源';
 stop=start(db,!!key)
}
(async()=>{
 let key;
 try{key=await vault('read')}catch{}
 if(key){try{launch(await content(key),key);return}catch{notice.textContent='加载失败，请稍后刷新。';return}}
 try{launch(await (await fetch('open.json')).json(),null)}
 catch{notice.textContent='加载失败，请刷新重试。'}
})();
