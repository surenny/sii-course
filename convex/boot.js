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
 try{d.quotes=JSON.parse(new TextDecoder().decode(await unseal('four.bin',key)))}catch{}
 return Object.assign(d,JSON.parse(new TextDecoder().decode(await unseal('extra.bin',key))))
}
const urls=new Map();
async function loadImage(im){
 const id=im.dataset.page;if(!id)return;
 if(!urls.has(id))urls.set(id,readPage(id).then(b=>URL.createObjectURL(new Blob([b],{type:'image/webp'}))));
 try{im.src=await urls.get(id);delete im.dataset.page}
 catch(e){urls.delete(id);im.alt='页面加载失败，请刷新重试';notice.textContent='部分资料加载失败，请刷新重试。'}
}
const leaves=new IntersectionObserver(entries=>{
 for(const {target:im,isIntersecting} of entries){
  if(!im.isConnected){leaves.unobserve(im);continue}
  if(isIntersecting)showLeaf(im);
  else releaseLeaf(im)
 }
},{rootMargin:'900px 0px'});
function releaseLeaf(im){
 im.pending=null;
 if(im.src){URL.revokeObjectURL(im.src);im.removeAttribute('src')}
}
async function showLeaf(im){
 if(im.pending||im.src)return;
 const token=im.pending={};
 im.classList.remove('failed');
 try{
  const bytes=await readPage(im.dataset.leaf);
  if(im.pending===token&&im.isConnected)im.src=URL.createObjectURL(new Blob([bytes],{type:'image/webp'}))
 }catch{if(im.pending===token)im.classList.add('failed')}
 finally{if(im.pending===token)im.pending=null}
}
document.addEventListener('click',e=>{
 const im=e.target.closest('.crop')?.querySelector('img.failed');
 if(im)showLeaf(im)
});
new MutationObserver(changes=>{
 for(const change of changes){
  for(const node of change.removedNodes)if(node.nodeType===1){
   node.querySelectorAll('img[data-leaf]').forEach(im=>{leaves.unobserve(im);releaseLeaf(im)})
  }
  for(const node of change.addedNodes)if(node.nodeType===1){
   if(node.matches('img[data-page]'))loadImage(node);
   node.querySelectorAll('img[data-page]').forEach(loadImage);
   node.querySelectorAll('img[data-leaf]').forEach(im=>leaves.observe(im))
  }
 }
}).observe(document.body,{childList:true,subtree:true});
function imageAttr(k){return 'data-page="'+k+'"'}
el('#forget').onclick=async()=>{if(!confirm('移除后需用个人直达入口再次访问。已选内容仍保留在本机。'))return;await vault('clear');location.replace(location.pathname);location.reload()};
let stop;
function launch(db,key){
 if(stop)stop();
 activeKey=key;
 el('#forget').hidden=!key;
 notice.textContent=key?'完整版 · 五份讲义连续阅读':'公开版 · 10 组自测、54 组课件题、324 页公开讲义';
 el('#topics').href=key?'#T13':'#S01';el('#topics').textContent=key?'教师 40 题':'自测';
 el('#old').href=key?'#Q1':'#F10';el('#old').textContent=key?'旧题库':'课件题';
 el('#source').textContent=key?'范围与证据':'公开来源';
 stop=start(db,!!key)
}
(async()=>{
 let key,warning='';
 let entry=takeEntry();
 if(entry){
  try{
   const raw=Uint8Array.from(atob(entry),c=>c.charCodeAt(0));
   entry='';
   key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
   raw.fill(0);
   const db=await content(key);
   try{await vault('save',key)}catch{warning='浏览器限制存储，本次可读。下次请继续用个人直达入口。'}
   launch(db,key);
   if(warning)notice.textContent=warning;
   return
  }catch{warning='个人入口加载失败，请稍后从原入口重试。'}
 }
 try{key=await vault('read')}catch{key=null}
 if(key){try{launch(await content(key),key);return}catch{notice.textContent='加载失败，请稍后刷新。';return}}
 try{launch(await (await fetch('open.json')).json(),null);if(warning)notice.textContent=warning}
 catch{notice.textContent='加载失败，请刷新重试。'}
})();
