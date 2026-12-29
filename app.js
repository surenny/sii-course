'use strict';
const $=s=>document.querySelector(s), search=$('[type=search]'), jump=$('select');
const aiCourse=courses.find(c=>c.name==='AI 工程学');
const homework='第三次作业 · 智能体与强化学习　✓ 已提交';
let current=location.hash==='#ai' && aiCourse ? courses.indexOf(aiCourse) : 0,local=[];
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
function selectCourse(i){
 current=i;search.value='';render();window.scrollTo(0,0);
}
courses.forEach(({name},i)=>add($('nav'),'button',name).onclick=()=>selectCourse(i));
function render(){
 const {name,scope,pending,chapters,groups,total}=courses[current];
 const hero=$('#hero'),result=$('#results'),review=$('#review'),overview=$('#overview');
 document.querySelectorAll('nav button').forEach((b,i)=>b.setAttribute('aria-pressed',i===current));
 for(const el of [hero,result,review,jump,overview])el.replaceChildren();
 add(hero,'small','12/28 核对　·　'+total+' 条考情　·　'+chapters.flatMap(c=>c[1]).length+' 项公开资料');
 add(hero,'h1',name);
 if(courses[current]===aiCourse)add(hero,'p',homework).className='homework';
 add(hero,'p','范围摘要　'+scope);add(hero,'small','待核实　'+pending);
 add(jump,'option','跳转').value='';
 const q=search.value.toLowerCase().trim(),match=s=>s.toLowerCase().includes(q);
 let n=0,m=0;
 function card(title){
  const c=add(result,'article');c.id='block'+result.children.length;
  add(jump,'option',title).value=c.id;
  add(c,'h2',title);return c;
 }
 for(const [title,rows] of groups){
  const found=rows.filter(r=>match(title+' '+r.join(' ')));
  if(!found.length)continue;
  const box=card(title);m+=found.length;
  for(const [level,loc,kind,fact,quote,ref,context] of found){
   const row=add(box,'div');row.className='fact';
   if(context)add(row,'p',context).className='context';
   if(quote)add(row,'blockquote',(context.includes('同学问')?'答　':'')+'「'+quote+'」');
   else add(row,'p',kind+' · '+fact).className='indirect';
   const meta=add(row,'div');
   add(meta,'b',level).className=level;
   add(meta,'small',kind+' · '+loc);
   if(ref){
    const [id,anchor]=ref.split('#');
    const pdf=id==='64';
    const href=pdf?files[id][1].replace('github.com','raw.githubusercontent.com').replace('/blob/','/')+'#'+anchor:files[id][1]+'?plain=1#'+anchor;
    link(meta,[pdf?'教师 PDF · p.6':'exam-scope.md · '+anchor,href]);
   }
   if(quote)add(row,'p','解读　'+fact).className='reading';
  }
 }
 const docs=chapters.map(([title,ids])=>[title,ids.map(id=>files[id])]);
 if(local[current]?.length)docs.unshift(['本地资料',local[current]]);
 for(const [title,list] of docs){
  const found=list.filter(([s])=>match(title+' '+s));
  if(!found.length)continue;
  n+=found.length;
  const grid=add(card('资料 · '+title),'div');grid.className='grid';
  const col=add(grid,'div');for(const doc of found)link(col,doc);
 }
 $('#count').textContent=n+m?m+' 条考情　/　'+n+' 项资料':'没有匹配结果，请换一个关键词。';
 add(jump,'option','本科总结').value='review';
 add(review,'h2',name+' · 范围总结');add(review,'p',scope);add(review,'p','待核实　'+pending);
 add(jump,'option','全科汇总').value='overview';
 add(overview,'h2','全科汇总 · '+courses.reduce((s,c)=>s+c.total,0)+' 条考情');
 add(overview,'p','只有 AI 工程学已预告末课后说明范围。其他课程的末课可用于核对，不代表教师承诺划重点。');
 courses.forEach((c,i)=>{
  const row=add(overview,'div');
  add(row,'button',c.name+' · '+c.total+' 条 ↑').onclick=()=>selectCourse(i);
  if(c===aiCourse)add(row,'p',homework).className='homework';
  add(row,'p',c.scope);add(row,'small','待核实　'+c.pending);
 });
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
