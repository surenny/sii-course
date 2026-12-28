'use strict';
const $=s=>document.querySelector(s), search=$('[type=search]'), jump=$('select');
let current=0,local=[];
function add(parent,tag,label){
 const item=document.createElement(tag);
 item.textContent=label??'';
 parent.append(item);
 return item;
}
function link(parent,[name,url],prefix=''){
 if(!/^https:\/\/[^\s]+$/i.test(url))return add(parent,'span',name+' · 仅本机路径');
 const a=add(parent,'a',prefix+name+' ↗');
 a.href=url;a.target='_blank';a.rel='noopener noreferrer';
}
courses.forEach(([name],i)=>{
 add($('nav'),'button',name).onclick=()=>{
 current=i;search.value='';render();window.scrollTo(0,0);
 };
});
function render(){
 const [name,topic,summary,chapters]=courses[current],hero=$('#hero'),result=$('#results'),review=$('#review');
 document.querySelectorAll('nav button').forEach((b,i)=>b.setAttribute('aria-pressed',i===current));
 for(const el of [hero,result,review,jump])el.replaceChildren();
 add(hero,'small','公开版　/　0'+(current+1)+'　　'+chapters.length+' 章　·　'+chapters.flatMap(c=>c[1]).length+' 项公开资料');
 add(hero,'h1',name);add(hero,'p',topic);
 add(hero,'small','考点线索为自测建议，范围以课程通知为准。');
 add(jump,'option','章节定位').value='';
 const q=search.value.toLowerCase().trim(),match=s=>s.toLowerCase().includes(q);
 let n=0,m=0;
 const groups=chapters.map(([title,ids,...tips])=>[title,ids.map(id=>files[id]),tips]);
 if(local[current]?.length)groups.unshift(['本地资料',local[current],[]]);
 groups.forEach(([title,list,tips],index)=>{
 const all=match(title),docs=list.filter(([s])=>all||match(s)),points=tips.filter(([s,id])=>all||match(s+' '+files[id][0]));
 if(!docs.length&&!points.length)return;
 n+=docs.length;m+=points.length;
 const card=add(result,'article');card.id='chapter'+index;
 add(jump,'option',title).value=card.id;
 const h=add(card,'h2');add(h,'span',tips.length?String(chapters.length-groups.length+index+1).padStart(2,'0'):'＋');h.append(title);
 const grid=add(card,'div');grid.className='grid';
 if(points.length){
 const col=add(grid,'div');add(col,'h3','考点线索');
 for(const [s,id] of points)link(add(col,'p',s),files[id],'依据 · ');
 }
 if(docs.length){
 const col=add(grid,'div');add(col,'h3','资料索引　'+docs.length);
 for(const doc of docs)link(col,doc);
 }
 });
 $('#count').textContent=n+m?n+' 项资料　/　'+m+' 条线索':'没有匹配结果，请换一个关键词。';
 add(jump,'option','本科总结').value='review';
 add(review,'h2',name+' · 复习总结');add(review,'p',summary);
}
jump.onchange=()=>{if(jump.value)document.getElementById(jump.value).scrollIntoView();jump.value=''};
search.oninput=render;
$('#clear').onclick=()=>{local=[];$('#message').textContent='已移除';search.value='';render()};
$('#import').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 e.target.value='';
 try{
 const raw=await file.text();
 const line=raw.split('\n').find(s=>s.startsWith('const {courses:C,materials:M,practice:P}='));
 const data=line?JSON.parse(line.slice(line.indexOf('=')+1).replace(/;\s*$/,'')).materials:JSON.parse(raw);
 if(!Array.isArray(data)||data.length!==5)throw Error();
 local=data.map(group=>group.map(({name,url,type})=>{
 if(typeof name!=='string'||typeof url!=='string')throw Error();
 return [(type||'资料')+' · '+name,url];
 }));
 $('#message').textContent='本页已载入 '+local.flat().length+' 项资料';
 search.value='';render();
 }catch{$('#message').textContent='未能识别文件，请选择原版资料索引。'}
};
render();
