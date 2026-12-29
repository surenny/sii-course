function start(DB,privateMode){
'use strict';
const $=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)],esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const {q,rows,pg,tips,focus}=DB,books={A:'优化的难与易',B:'KKT 与梯度递降',C:'Warmup、统一范数与 Muon',D:'大模型训练中的尺度与超参数迁移',E:'现代深度学习优化的实用理论'};
if(!privateMode)for(const id of order4){
 const f=focus4[id];
 q.push({id,title:f.title,body:f.task,ans:[],pg:f.pages,kind:'四题精讲',st:'',ids:[],related:[]})
}
for(const x of q)if(focus4[x.id])x.body=JSON.stringify(focus4[x.id])+prompts4[x.id].join(' ');
function bookText(id){
 return pg[id][2].filter(x=>id[0]==='E'||x[0]>.065||!x[2].includes('优化')).map(x=>x[2].trim()).join(' ').replace(/\s+/g,' ')
}
function bookTitle(id){
 let s=bookText(id);
 let heading=pg[id][2].find(x=>/^(?:\d+\.\d+|习题|例题|练习|思考题|第.{1,3}节)/.test(x[2])&&/[一-龥]/.test(x[2])&&x[2].length<50);
 return (heading?heading[2]:s).replace(/\s+/g,' ').slice(0,38)
}
const byId=new Map([...q,...rows].map(x=>[x.id,x])),pages=Object.keys(pg).filter(k=>books[k[0]]).map(id=>({id,title:bookTitle(id),body:bookText(id),kind:books[id[0]],pg:[id]}));
const pageMap=new Map(pages.map(x=>[x.id,x])),full=[0,0,1,1],catalog=new Map();
const home=privateMode?'T13':'S01';let current='',section='',pool=[],filtered=[],timer,zoom=1;
function say(s){clearTimeout(timer);$('#toast').textContent=s;timer=setTimeout(()=>$('#toast').textContent='',2400)}
const item=(id,source,text,img='',rect=full)=>({id,source,text,img,rect,note:''});
function check(a){
 if(!Array.isArray(a)||a.length>800||new Set(a.map(x=>x.id)).size!==a.length)throw Error('清单须去重且不超过 800 项');
 for(const x of a){
 if(Object.keys(x).sort().join()!= 'id,img,note,rect,source,text'||!['id','text','source','img','note'].every(k=>typeof x[k]==='string'&&!x[k].includes('\0'))||!/^[a-zA-Z0-9_.-]{1,160}$/.test(x.id)||!x.source||x.source.length>256||x.note.length>1000||x.text.length>16000||!(x.img?Object.hasOwn(pg,x.img):x.text.trim())||!Array.isArray(x.rect)||x.rect.length!==4||!x.rect.every(z=>typeof z==='number'&&z>=0&&z<=1)||x.rect[2]-x.rect[0]<.009||x.rect[3]-x.rect[1]<.002)throw Error('条目无效或过长，请缩短摘录');
 }
 if(new Blob([JSON.stringify(a)]).size>2900000)throw Error('清单超过容量，请先导出并精简')
}
const cache='convex.pages.v1.'+(privateMode?'full':'open');
let base={rev:0,items:[]},items=[],stored=true;
function apply(a,o){
 let b=a.slice(),i=b.findIndex(x=>x.id===o.id);
 if(o.type==='add'&&i<0)b.push(o.x);
 if(o.type==='del'&&i>=0)b.splice(i,1);
 if(o.type==='note'&&i>=0)b[i]={...b[i],note:o.note};
 if(o.type==='move'&&i>=0){let [x]=b.splice(i,1),j=b.findIndex(z=>z.id===o.before);b.splice(j<0?b.length:j,0,x)}
 if(o.type==='merge'){const m=new Map(b.map(x=>[x.id,x]));for(const x of o.a)if(!m.has(x.id))m.set(x.id,x);b=[...m.values()]}
 return b
}
function status(){
 $('#count').textContent=items.length;
 $('#sync').textContent=stored?'仅本机 · 未自动发送':'存储失败，请导出';
 all('[data-add]').forEach(b=>{let has=items.some(x=>x.id===b.dataset.add);b.classList.toggle('on',has);b.setAttribute('aria-pressed',has);b.textContent=has?'✓ 已加入 · 取消':'+ 加入 cheat paper'})
}
function write(o,redraw=true){
 try{
 let b=apply(items,o);check(b);
 base={rev:base.rev+1,items:b};localStorage.setItem(cache,JSON.stringify(base));
 items=b;stored=true;status();
 if(redraw&&current==='paper')paper();
 return true
 }catch(e){$('#bar').textContent='未保存本次操作 · '+e.message+'。请导出备份。';return false}
}
function reloadList(){
 try{base=JSON.parse(localStorage.getItem(cache))||base;check(base.items);items=base.items}
 catch{stored=false;$('#bar').textContent='无法加载本地清单，请检查存储权限'}
}
reloadList();
window.onstorage=e=>{if(e.key===cache){reloadList();status();if(current==='paper')paper()}};
$('#sync').onclick=()=>say('仅本机保存。到清单点「发给教练」后粘贴到聊天。');
function add(x){catalog.set(x.id,x);return '<button data-add="'+x.id+'"></button>'}
function btn(act,label,v='',cls=''){return '<button class="'+cls+'" data-act="'+act+'" data-v="'+esc(v)+'">'+esc(label)+'</button>'}
function link(id,label=id){return '<a class="link" href="#'+id+'">'+esc(label)+'</a>'}
const links=ids=>ids.map(id=>link(id,id+' '+(byId.get(id)?.title||''))).join(' ');
function picture(k,r=full){
 let [w,h]=pg[k],[l,t,u,b]=r;
 return '<div class="crop" style="aspect-ratio:'+((u-l)*w/((b-t)*h))+'"><img alt="'+k+' 原页" '+imageAttr(k)+' style="width:'+100/(u-l)+'%;left:'+(-100*l/(u-l))+'%;top:'+(-100*t/(b-t))+'%"></div>'
}
const txt=k=>pg[k]?.[2].map(b=>b[2]).join('\n');
function label(k){if(k[0]==='F')return k.slice(0,3)+' · '+pg[k][3]+' 原题节选';return k[0]==='T'?'教师题集 p.'+pg[k][3]+' · '+k+' '+byId.get(k).title:k==='Q'?'12/22 小测':k+' · '+books[k[0]]}
function imageTools(k){return '<div class="tools">'+btn('zoom','放大看原页',k)+btn('clip','框选公式或段落',k)+btn('excerpt','自选摘录',k)+'</div>'}
function evidence(r){return r.ev.map(([s,t,url,quote,note])=>'<div class="box"><b>'+esc(r.id+' · '+r.title+' · '+s+' · '+t)+'</b><br>「'+esc(quote)+'」<br>'+esc(note)+'</div>').join('')}
function related(id){return q.filter(x=>x.ids.includes(id)||x.related.includes(id))}
function mathText(t){
 return esc(t).replace(/([_^])\{([^{}]+)\}/g,(_,sign,v)=>sign==='^'?'<sup>'+v+'</sup>':'<sub>'+v+'</sub>').replace(/_([AFLS])/g,'<sub>$1</sub>').replace(/\^([jkL])/g,'<sup>$1</sup>')
}
function statement(k,p){
 const lines=prompts4[k],source=k+' p.'+p+' · 整理题面';
 const plain=t=>t.startsWith('|')?'ρ | q_A(ρ) | r=16 的 s | r=4 的 s\n0 |　|　|　\n3/4 |　|　|　':t.replace(/^=/,'');
 function typeset(t){
 return mathText(t).replace(/_M/g,'<sub>M</sub>').replace(/\[\[([01-3]), ([01-3])\], \[([01-3]), ([01-3])\]\]/g,'<span class="matrix"><span>$1</span><span>$2</span><span>$3</span><span>$4</span></span>')
 }
 const body=lines.map(t=>{
 if(t.startsWith('|'))return '<table><thead><tr><th>ρ</th><th>q<sub>A</sub>(ρ)</th><th>r=16 的 s</th><th>r=4 的 s</th></tr></thead><tbody><tr><th>0</th><td></td><td></td><td></td></tr><tr><th>3/4</th><td></td><td></td><td></td></tr></tbody></table>';
 if(t.startsWith('='))return '<div class="given">'+t.slice(1).split('\n').map(typeset).join('<br>')+'</div>';
 return '<p>'+typeset(t).replace(/^（([12])）/,'<b>（$1）</b>')+'</p>'
 }).join('');
 const a=lines.findIndex(t=>t.startsWith('（1）')),b=lines.findIndex(t=>t.startsWith('（2）'));
 return '<section class="prompt">'+body+'</section><div class="tools">'+[[0,lines.length,'全题'],[0,a,'题干'],[a,b,'第 1 问'],[b,lines.length,'第 2 问']].map(([l,h,name],i)=>'<span>'+name+' '+add(item(k+'.prompt.'+i,source+' · '+name,lines.slice(l,h).map(plain).join('\n')))+'</span>').join('')+'</div>'
}
function worked(x){
 const k=x.id,f=focus4[k],p=+k.slice(1)<39?14:15,n=order4.indexOf(k);
 const intro='<small>按教师题集第 '+p+' 页整理 · 等价重述</small><h1>'+k.slice(1)+'　'+esc(f.title)+'</h1>'+statement(k,p);
 const hints='<details><summary>提示、易错点与课堂依据</summary><small>教练建议 · '+f.priority+'　/　自写推导 · 非教师答案</small><p>'+esc(f.task)+'</p><div class="box"><b>避坑　</b>'+esc(f.trap)+'<p><b>12/22 课堂 · 飞书自动转写　</b>'+esc(f.lesson)+'</p>'+(DB.quotes?'<p>'+esc(DB.quotes[k])+'</p><small>'+esc(DB.quotes.all)+'</small>':'')+'<div class="muted">练习顺序由教练建议。讲义习题重合率无法界定考试范围，老师未按题号宣布必考或排除。</div></div>';
 let original='';
 if(privateMode){
 const src=label(k);
 original='<details class="original"><summary>对照教师原图</summary>'+picture(k)+'<div class="tools">全题 '+add(item(k,src,txt(k),k))+'</div><div class="tools">'+pg[k][2].map(([a,b,t],i)=>(i?'第 '+i+' 问':'题干')+' '+add(item(k+'.'+i,src+' · '+(i?'第 '+i+' 问':'题干'),t,k,[0,a,1,b]))).join(' ')+'</div>'+imageTools(k)+'</details>'
 }
 const parts=f.parts.map(([title,...steps],j)=>{
 const prefix=k+'.work'+(j+1)+'.',src=k+' p.'+p+' 第'+(j+1)+'问';
 return '<details class="work"><summary>第 '+(j+1)+' 问　展开推导与答案</summary><h2>'+esc(title)+'</h2>'+steps.map(([head,reason,formula],i)=>{
 const base=prefix+(i+1),label=src+' · '+head;
 let out='<section class="proof"><div class="row"><b>'+(i+1)+'　'+esc(head)+'</b>'+add(item(base,label,reason))+'</div><p>'+mathText(reason)+'</p>';
 if(formula){
 const lines=formula.split('\n');
 const body=formula.includes(' | ')?'<table>'+lines.map(l=>'<tr>'+l.split(' | ').map(v=>'<td>'+mathText(v)+'</td>').join('')+'</tr>').join('')+'</table>':lines.map(l=>'<div>'+mathText(l)+'</div>').join('');
 out+='<div class="calc">'+body+'<div class="tools"><small>单独收藏公式</small>'+add(item(base+'.eq',label+' · 公式',formula))+'</div></div>'
 }
 return out+'</section>'
 }).join('')+(privateMode?'<div class="tools">原版速记 '+add(item(k+'.a'+j,label(k)+' · 第 '+(j+1)+' 问自解',x.ans[j]))+'</div>':'')+'</details>'
 }).join('');
 const next=order4[n+1];
 return intro+original+hints+'</details>'+parts+'<div class="tools">讲义 · '+esc(f.refs)+' '+pageLinks(f.pages)+'</div><div class="tools">'+(next?link(next,'下一题 → '+next.slice(1)+' '+focus4[next].title):link('T37','回到 37'))+'</div>'
}
function question(x){
 if(focus4[x.id])return worked(x);
 if(!privateMode)return '<small>原创自测 · 非教师原题</small><h1>'+esc(x.title)+'</h1><div class="box">'+esc(x.body)+'</div>'+add(item(x.id,x.id+' '+x.title+' · '+x.pg.join(' '),x.body))+'<details><summary>核对推导</summary><div class="step">'+esc(x.ans[0])+add(item(x.id+'.answer',x.id+' '+x.title+' · '+x.pg.join(' '),x.ans[0]))+'</div></details><div class="tools">讲义 '+pageLinks(x.pg)+'</div>';

 const k=x.id,blocks=pg[k][2],source=label(k);
 return '<small>教师题集　/　原件第 '+pg[k][3]+' 页　/　'+x.kind+'　·　收录不等于必考</small><h1>'+k.slice(1)+'　'+esc(x.title)+'</h1>'+
 (k==='T39'||k==='T40'?'<div class="tools">连学 '+links(['T39','T40'])+'</div>':'')+
 picture(k)+'<div class="tools">全题 '+add(item(k,source,txt(k),k))+'</div><div class="tools">'+blocks.map(([a,b,t],i)=>(i?'第 '+i+' 问':'题干')+' '+add(item(k+'.'+i,source+' · '+(i?'第 '+i+' 问':'题干'),t,k,[0,a,1,b]))).join(' ')+'</div>'+imageTools(k)+
 x.ans.map((a,j)=>'<details><summary>第 '+(j+1)+' 问　核对推导与答案</summary><small>自写解析 · 非教师答案</small><div class="tools">整问解析 '+add(item(k+'.a'+j,source+' · 第 '+(j+1)+' 问自解',a))+'</div>'+a.match(/[^。；]+[。；]?/g).map((t,i)=>'<div class="step"><span>'+esc(t)+'</span>'+add(item(k+'.a'+j+'.'+i,source+' · 第 '+(j+1)+' 问自解 '+(i+1),t))+'</div>').join('')+'</details>').join('')+
 '<details><summary>旧题对照 · '+esc(x.loc)+'</summary><p>'+esc(x.diff)+'</p><div class="tools">'+(x.ids.length?links(x.ids):k==='T30'?'网页习题 D174 A1':'仅定位到正文方法，未找到整题编号习题')+'</div></details><div class="tools">讲义原页 '+pageLinks(x.pg)+'</div><details><summary>相关课堂证据 · '+x.st+'</summary>按相关知识点标注，不能据此认定整题讲过。'+x.related.map(id=>evidence(byId.get(id))).join('')+(['T39','T40'].includes(k)?esc(DB.evidence):'')+'</details>'
}
const pageLinks=ids=>ids.map(k=>link("p"+k,k)).join(" ");
const quizAnswers=DB.quiz||{};
function oldSolution(x){
 let ans=x.solution||quizAnswers[x.id];
 if(!ans)return '';
 return '<details><summary>核对推导 · '+(x.solution?'旧库解析':'自写解析')+'</summary>'+ans.split(/\n+/).map((t,i)=>'<div class="step"><span>'+esc(t)+'</span>'+add(item(x.id+'.s'+i,x.id+' '+x.title+' · '+x.pg.join(' ')+' §'+(i+1),t))+'</div>').join('')+(x.reference?'<div class="box">'+esc(x.reference.replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replaceAll('**',''))+'</div>':'')+'</details>'
}
function old(x){
 let rel=related(x.id);
 let orig=x.ims.map(k=>'<div class="item">'+picture(k)+'<div class="tools">'+esc(label(k))+add(item('orig.'+k,label(k),x.body,k))+btn('clip','框选原式',k)+'</div></div>').join('');
 return '<small>'+esc([x.kind,x.num,x.pr,x.st].join(' · '))+'</small><h1>'+esc(x.id+'　'+x.title)+'</h1>'+orig+'<div class="box">'+(x.kind==='小测'?'':'旧库摘要 · ')+esc(x.body)+'</div><div class="tools">'+add(item(x.id,x.id+' '+x.title+' · '+x.pg.join(' '),x.body))+' '+btn('excerpt','自选摘录',x.id)+'</div><div class="tools">关联新题 '+(rel.length?links(rel.map(y=>y.id)):'未建立对应，保留查漏')+'</div>'+oldSolution(x)+evidence(x)+'<div class="tools">原页与推导 '+pageLinks(x.pg)+'</div>'+(orig?'<details><summary>查看完整来源页</summary>':'')+picture(x.pg[0])+imageTools(x.pg[0])+(orig?'</details>':'')
}
const lengths={A:133,B:44,C:147,D:185,E:186};
function directory(){
 return '<h1>讲义目录</h1><p>5 份 · 695 页　点标题连续阅读，原页码可用于搜索定位。</p>'+
 (privateMode?'':'<div class="box">D、E 两份新增讲义已收录。从本人收到的直达入口打开一次，本浏览器会自动记住。</div>')+
 Object.entries(books).map(([k,title])=>{
 const locked=!privateMode&&k>'C';
 return '<a class="book" href="#p'+k+'1"><b>'+k+'</b><span>'+esc(title)+'<small>'+lengths[k]+' 页 · '+(k>'C'?'12 月 29 日新增 · 网页讲义':'PDF 讲义')+'</small></span><strong>'+(locked?'个人入口':'开始阅读')+' →</strong></a>'
 }).join('')
}
function sheet(k){
 const a=pg[k][2],relatedIds=[...q,...rows].filter(x=>x.pg.includes(k)).map(x=>x.id);
 return '<section class="sheet" id="leaf-'+k+'"><div class="strip"><b>'+k+'</b>'+btn('clip','框选',k)+btn('parts','选段',k)+btn('excerpt','摘录',k)+'<details><summary>更多</summary><div class="box"><div class="tools">'+btn('zoom','放大',k)+'整页 '+add(item('page.'+k,label(k),txt(k),k))+'</div><div class="tools">'+links(relatedIds)+'</div></div></details></div>'+
 picture(k).replace('data-page=', 'data-leaf=')+
 '<div class="parts" hidden></div></section>'
}
function parts(k){
 const a=pg[k][2],node=$('#leaf-'+k+' .parts');
 if(node.hidden){
 node.innerHTML='<div class="row"><b>'+k+' · 按段落选取</b>'+btn('parts','收起',k)+'</div><small>打印保留原图，复杂公式可用框选。</small>'+a.map(([l,h,t],i)=>{
 let r=[0,Math.max(0,Math.min(.98,l-.004)),1,Math.min(1,Math.max(.02,h+.006,l+.016))];
 return '<div class="item"><div class="row">§ '+(i+1)+add(item(k+'.p'+i,label(k)+' §'+(i+1),t,k,r))+'</div>'+picture(k,r)+'</div>'});
 node.hidden=false;status();node.scrollIntoView({block:'start'})
 }else{node.hidden=true;node.innerHTML='';jump(k)}
}
function jump(k){
 const node=$('#leaf-'+k);
 if(node)node.scrollIntoView({block:'start'})
}
function reader(k){
 let book=k[0];
 return '<div class="readerbar">'+link('books','讲义目录')+'<b>'+esc(books[book])+'</b>'+btn('find','搜索')+link('paper','清单')+'</div>'+
 Array.from({length:lengths[book]},(_,i)=>sheet(book+(i+1))).join('')
}
function guide(){
 return '<h1>来源与使用</h1><p><a class="textlink" href="https://github.com/8august8/sii-course/tree/2a431ce9da382658e0e3659b96e4d760c34e717d/courses/convex-and-nonlinear-optimization/slides" target="_blank" rel="noreferrer">公开课件 · 8august8/sii-course</a>　A、B、C 共 324 页。权利归原作者。公式请以原图为准。</p><p>点原图放大，框选可保存公式。公开版与完整版清单分开保存，可导出 JSON 在完整版合并。复制后请粘贴至聊天发送。</p>'+
 (privateMode?'<div class="box">35 题对应 A–C 编号练习，30 对应 D174，37–40 仅定位正文。建议 39→40 连学。对偶、KKT、线性规划、μP 暂缓，仅供复习排序。课堂证据指相关方法，收录不等于必考。</div>':'')+
 directory()+
 focus.map(([name,ids])=>'<details><summary>'+esc(name)+'</summary><div class="tools">'+links(ids.split(' '))+'</div></details>').join('')+
 tips.map((t,i)=>'<div class="item">'+esc(t.replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replaceAll('**',''))+' '+add(item('tip.'+i,'旧库 · 课堂线索 '+(i+1),t.replace(/\[([^\]]+)\]\([^)]+\)/g,'$1')))+'</div>').join('')
}

function filters(){
 let opts=section===2?[['kind','全部讲义',...Object.values(books).slice(0,privateMode?5:3)]]:[['kind',section?'全部类型':'复习顺序',...new Set(pool.map(x=>x.kind))],['st',section?'课堂证据':'相关课堂证据','讲解过','只提过','暂无证据'],['book','全部来源',...Object.keys(books).slice(0,section?3:5),...(section?['Q']:[])],...(section?[['rel','题集关联','有关联','未关联'],['topic','专题',...focus.map(x=>x[0])]]:[['topic','知识组','约束优化','收敛与批量','优化器与矩阵','正文延伸'],['order','重点优先','按题号']])];
 if(!privateMode)opts=opts.filter(a=>['kind','book'].includes(a[0])).map(a=>a.filter(v=>v!=='Q'));$('#filters').innerHTML=opts.map(([id,a,...b])=>'<select id="'+id+'" aria-label="'+a+'"><option value="">'+a+'</option>'+b.map(t=>'<option>'+esc(t)+'</option>').join('')+'</select>').join('');
 $('#search').value='';$('#search').placeholder=section===2?'搜页码、关键词或公式':'搜题号或关键词'
}
const route=x=>(section===2?'p':'')+x.id;
function listing(){
 const norm=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,'').replaceAll('μp','mup');let key=norm($('#search').value),f=Object.fromEntries(all('#filters select').map(s=>[s.id,s.value]));
 filtered=pool.filter(x=>{
 let n=Number(x.id.slice(1)),topic=n<=12?'约束优化':n<=23?'收敛与批量':n<=36?'优化器与矩阵':'正文延伸';
 if(f.topic&&!(section===0?f.topic===topic:focus.find(y=>y[0]===f.topic)[1].split(' ').includes(x.id)))return false;
 if(f.st&&x.st!==f.st||f.kind&&x.kind!==f.kind||f.book&&!x.pg.some(p=>p.startsWith(f.book))||f.rel&&(f.rel==='有关联')!==!!related(x.id).length)return false;
 if(key&&/^\d+$/.test(key))return +key===n;
 return !key||norm([x.id,x.num,x.title,x.body,x.diff,x.loc,x.kind,x.pg.join(' '),section===0?(txt(x.id)||'')+x.ans.join(' '):''].join(' ')).includes(key)
 });
 if(!section&&!f.order)filtered.sort((a,b)=>['优先','巩固','暂缓'].indexOf(a.kind)-['优先','巩固','暂缓'].indexOf(b.kind));
 $('#total').textContent=filtered.length+' / '+pool.length+(section===0?(privateMode?'　·　课堂标签指相关方法':'　·　原创自测与四题精讲'):section===2?'　·　按原页码检索':'　·　旧题与示例');
 $('#list').innerHTML=filtered.map(x=>'<a href="#'+route(x)+'" class="'+(route(x)===current?'active':'')+'">'+esc(x.id+'　'+x.title)+'<small>'+esc([x.kind,x.st,section===1?x.num:''].filter(Boolean).join(' · '))+'</small></a>').join('');
 let el=$('#list .active');if(el)$('#list').scrollTop=el.offsetTop-$('#list').offsetTop-40;else $('#list').scrollTop=0;
}
function moveLinks(x){
 let a=filtered.includes(x)?filtered:pool,i=a.indexOf(x);
 return '<div class="row">'+(i>0?link(route(a[i-1]),'← '+a[i-1].id):'<span></span>')+(historyDepth?btn('back','返回上一处'):'<small>先独立做，再展开核对</small>')+(i<a.length-1?link(route(a[i+1]),a[i+1].id+' →'):'')+'</div>'
}
let historyDepth=0;
function render(){
 let id=location.hash.slice(1)||home,x=id.startsWith('p')?pageMap.get(id.slice(1)):byId.get(id);
 const locked=!privateMode&&/^p[DE]\d+$/.test(id);
 if(locked){
 $('#notice').textContent=books[id[1]]+' 已收录，请从本人收到的直达入口打开一次，此后可直接阅读。';
 id='books'
 }
 if(!x&&!['books','paper','guide'].includes(id)){id=home;x=byId.get(home)}
 let s=id==='books'?5:id==='paper'?4:id==='guide'?3:id.startsWith('p')?2:q.includes(x)?0:1;
 const sameBook=s===2&&section===2&&current[1]===id[1];current=id;if(!sameBook)catalog.clear();$('#print').innerHTML='';document.body.className=s>2?'wide':'';
 all('nav a').forEach((a,i)=>a.classList.toggle('active',(s===5?2:s)===i));
 if(s!==section){section=s;pool=[q,rows,pages][s];if(s<3)filters()}
 if(s<3){
 listing();if(!filtered.includes(x)){filters();listing()}
 if(s===2){
 document.body.classList.add('reading');
 if(!sameBook)$('article').innerHTML=reader(x.id);
 status();jump(x.id);return
 }
 if(focus4[x.id])document.body.classList.add('doing');
 $('article').innerHTML=(focus4[x.id]?'':moveLinks(x)+'<br>')+[question,old][s](x)+'<br>'+moveLinks(x)
 }else if(s===5)$('article').innerHTML=directory();else if(s===3)$('article').innerHTML=guide();else paper();
 status();scrollTo(0,0)
}
document.onchange=e=>{if(e.target.id==='size'){document.body.classList.remove('ready');$('#print').innerHTML='';$('#warning').textContent='字号已改，请重新预览'}};
$('#filters').onchange=()=>{listing();if(section===2&&filtered.length)location.hash=route(filtered[0])};
$('#search').oninput=listing;
$('#search').onkeydown=e=>{if(e.key==='Enter'&&filtered.length){if(section===2&&route(filtered[0])===current)jump(current.slice(1));else location.hash=route(filtered[0])}};
window.onhashchange=()=>{historyDepth++;$('dialog').close();render()};
function formatted(x){return (x.id.includes('.work')||x.id.includes('.prompt.'))?mathText(x.text):esc(x.text)}
function paper(){
 document.body.classList.remove('ready');$('#print').innerHTML='';
 $('article').innerHTML='<div class="row"><h1>Cheat paper　'+items.length+'</h1>'+btn('back','返回学习')+'</div><div class="tools">'+btn('excerpt','写入摘录','paper')+btn('copy','复制清单')+btn('export','导出 JSON')+btn('import','导入恢复')+btn('coach','发给教练 · 复制精简清单','','primary')+'<small>复制后请粘贴到聊天发送。无自动同步。</small>'+'</div><small>按当前顺序输出。备注会印在内容下方。整题与小问可分别收藏，打印时整题包含的小问只印一次。导入追加新 ID，已有内容及顺序保留。</small><div class="box"><div class="tools">A4 横向 · 三栏 · 双面短边翻转<select id="size"><option>8</option><option>7</option><option>6</option><option>9</option></select>pt '+btn('preview','预览排版','','primary')+btn('print','检查并打印')+'</div><div id="warning"></div></div>'+
 (items.length?items.map((x,i)=>'<div class="item"><div class="row"><b>'+esc((i+1)+'　'+x.source)+'</b><div class="tools">'+(i?btn('up','↑',i):'')+(i<items.length-1?btn('down','↓',i):'')+btn('remove','移除',i)+'</div></div>'+(x.img?'<div style="max-width:680px">'+picture(x.img,x.rect)+'</div>':'<p class="pre">'+formatted(x)+'</p>')+'<textarea rows="1" maxlength="1000" placeholder="备注或补充公式" data-note="'+x.id+'">'+esc(x.note)+'</textarea></div>').join(''):'<p>还未选取内容。 '+link(home,'打开题目')+'</p>');
 status()
}
function chunk(x){
 let hide=/^T\d\d\.[012]$/.test(x.id)&&items.some(y=>y.id===x.img);
 if(/^T\d\d\.a[01]\.\d+$/.test(x.id)&&items.some(y=>y.id===x.id.split('.').slice(0,2).join('.')))hide=true;
 if(hide&&!x.note)return '';
 return '<div class="chunk">'+(hide?'':x.img?picture(x.img,x.rect):'<b>'+esc(x.source.split(' · ').filter(t=>!t.includes('教师题集')).join(' '))+'</b>　'+formatted(x))+(x.note?'\n'+esc(x.note):'')+'</div>'
}
async function preview(printing){
 const out=$('#print'),warn=$('#warning');out.innerHTML='';document.body.classList.remove('ready');
 if(!items.length){warn.textContent='先加入知识内容';return}
 let col,index=0,too=false;
 out.style.setProperty('--size',$('#size').value+'pt');
 function next(){if(index%3===0)out.insertAdjacentHTML('beforeend','<div class="face"><div class="col"></div><div class="col"></div><div class="col"></div></div>');col=out.querySelectorAll('.col')[index++]}
 next();await document.fonts.ready;
 for(let x of items){
 let html=chunk(x);if(!html)continue;
 col.insertAdjacentHTML('beforeend',html);
 if(col.scrollHeight>col.clientHeight&&col.childElementCount>1){let last=col.lastChild;next();col.append(last)}
 if(col.scrollHeight>col.clientHeight||col.scrollWidth>col.clientWidth){too=true;col.style.outline='2px solid black';col.style.height='auto';col.parentNode.style.height='auto';col.parentNode.style.minHeight='209mm';next()}
 }
 if(index<=3){index=3;next()}
 let fail=false;
 await Promise.all(all('#print img').map(async img=>{await loadImage(img);return img.decode().catch(()=>{fail=true})}));
 if(!warn.isConnected||!out.childElementCount)return;
 let bad=fail||too||index>6;
 warn.className=bad?'bad':'';
 warn.textContent=fail?'图片未加载，禁止打印。请联网重试或使用完整离线包。':too?'溢出 · 单项超过一栏，请拆分摘录后重试。':index>6?'溢出 · 共需 '+Math.ceil(index/3)+' 面，请精简至两面。':'已排入两面 · 打印请用原始尺寸，关闭页眉页脚，短边翻转。';
 if(!bad){document.body.classList.add('ready');if(printing){window.print();return}}
 if(bad)warn.scrollIntoView({block:'center'});else out.scrollIntoView()
}
function modal(s){$('#panel').innerHTML=s;$('dialog').showModal()}
$('#close').onclick=()=>$('dialog').close();
let cut,sourceKey;
function clip(k){
 sourceKey=k;cut=null;
 modal('<h2>'+esc(label(k))+'</h2><div class="tools">拖动框选，重新拖动可调整。'+btn('saveclip','加入 cheat paper',k,'primary')+'</div><div id="pick"><img draggable="false" class="image" '+imageAttr(k)+'><div id="mark"></div></div>');
 let pick=$('#pick'),origin;
 function point(e){let r=pick.getBoundingClientRect();return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height].map(z=>Math.round(Math.min(1,Math.max(0,z))*10000)/10000)}
 pick.onpointerdown=e=>{origin=point(e);pick.setPointerCapture(e.pointerId)};
 pick.onpointermove=e=>{if(!origin)return;let [a,b]=origin,[c,d]=point(e);cut=[Math.min(a,c),Math.min(b,d),Math.max(a,c),Math.max(b,d)];$('#mark').style.cssText='left:'+100*cut[0]+'%;top:'+100*cut[1]+'%;width:'+100*Math.abs(a-c)+'%;height:'+100*Math.abs(b-d)+'%'};
 pick.onpointerup=()=>origin=null
}
function hash(t){let h=2166136261;for(let c of t)h=Math.imul(h^c.codePointAt(0),16777619);return (h>>>0).toString(36)}
function excerpt(k){
 let s=String(getSelection()).trim();
 sourceKey=k;
 modal('<h2>自选摘录</h2><p>可编辑选中的文字或手写公式。保留原式排版请用框选。</p><textarea id="custom" rows="6" maxlength="12000">'+esc(s)+'</textarea>'+btn('savecustom','加入 cheat paper',k,'primary'))
}
function saveExtra(x){
 if(items.some(y=>y.id===x.id)){alert('已在清单中');return}
 if(write({type:'add',id:x.id,x})){ $('dialog').close();say('✓ 已加入清单')}
}
function dump(){return JSON.stringify({format:'convex-2026',items},null,2)}
function importData(t){
 try{
 let d=JSON.parse(t);if(d.format!=='convex-2026')throw Error('格式不符');
 check(d.items);let before=items.length;
 if(write({type:'merge',a:d.items})){ $('dialog').close();say('导入 '+(items.length-before)+' 项，重复项已跳过')}
 }catch(e){alert('导入失败 · '+e.message)}
}
document.oninput=e=>{
 let id=e.target.dataset.note;
 if(id){document.body.classList.remove('ready');$('#print').innerHTML='';$('#warning').textContent='备注已改，请重新预览';write({type:'note',id,note:e.target.value},false)}
};
document.onclick=async e=>{
 const anchor=e.target.closest('a');
 if(anchor&&anchor.hash===location.hash&&section===2){e.preventDefault();jump(current.slice(1));return}
 let b=e.target.closest('button');if(!b){
 let im=e.target.closest('article .crop img');
 if(im&&im.hasAttribute('src')){modal('<div class="tools">'+btn('scale','放大',1.25)+btn('scale','缩小',.8)+'</div><img class="image" id="large" src="'+esc(im.getAttribute('src'))+'">');zoom=1}
 return
 }
 let {act,v,add:id}=b.dataset,i=Number(v);
 if(id){
 let has=items.some(x=>x.id===id);
 if(write(has?{type:'del',id}:{type:'add',id,x:catalog.get(id)}))say(has?'已移除':'✓ 已加入清单');return
 }
 switch(act){
 case 'parts':parts(v);break;
 case 'find':scrollTo(0,0);$('#search').focus();break;
 case 'back':if(historyDepth&&history.length>1){history.back()}else location.hash=home;break;
 case 'zoom':modal('<div class="tools">'+btn('scale','放大',1.25)+btn('scale','缩小',.8)+'</div><img class="image" id="large" '+imageAttr(v)+'>');zoom=1;break;
 case 'scale':zoom=Math.min(4,Math.max(.6,zoom*i));$('#large').style.width=100*zoom+'%';break;
 case 'clip':clip(v);break;
 case 'saveclip':
 if(!cut||cut[2]-cut[0]<.01||cut[3]-cut[1]<.003){alert('请先在图上拖动框选');return}
 saveExtra(item('clip.'+v+'.'+cut.join('.'),label(v)+' · 框选',pg[v][2].filter(([a,b])=>a<cut[3]&&b>cut[1]).map(x=>x[2]).join('\n'),v,cut));break;
 case 'excerpt':excerpt(v);break;
 case 'savecustom':{
 let t=$('#custom').value.trim();if(!t)return;
 let src=v==='paper'?'自写':current===v&&section===1?v+' · '+byId.get(v).pg.join(' '):label(v);
 saveExtra(item('custom.'+hash(src+'\n'+t),src+' · 摘录',t));break}
 case 'remove':write({type:'del',id:items[i].id});break;
 case 'up':case 'down':write({type:'move',id:items[i].id,before:items[act==='up'?i-1:i+2]?.id});break;
 case 'preview':case 'print':await preview(act==='print');break;
 case 'export':{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([dump()],{type:'application/json'}));a.download='凸优化清单-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);break}
 case 'coach':{
 if(!items.length){say('请先选择内容');break}
 const msg='凸优化 cheat paper · 按序整理（'+items.length+' 项）'+items.map((x,j)=>'\n'+(j+1)+'. '+x.id+' '+x.source+(x.img?' ['+x.img+' '+x.rect.join(',')+']':(x.id.includes('.work')||x.id.includes('.prompt.'))||x.id.startsWith('custom.')||x.id.startsWith('S')?' '+x.text:'')+(x.note?' 备注 '+x.note:'')).join('');
 try{await navigator.clipboard.writeText(msg);say('已复制，尚未发送 · 请粘贴到聊天')}
 catch{modal('<p>请全选复制，再粘贴到聊天。</p><textarea id="copied" rows="10"></textarea>');$('#copied').value=msg;$('#copied').select()}
 break}
 case 'copy':{
 let t=document.createElement('textarea');t.value=dump();document.body.append(t);t.select();let worked=false;try{worked=document.execCommand('copy')}catch{}t.remove();
 if(worked)say('已复制 JSON');else{modal('<textarea id="copied" rows="8"></textarea>');$('#copied').value=dump();$('#copied').select()}break}
 case 'import':
 modal('<h2>从离线包或备份恢复</h2><input type="file" id="file" accept=".json"><p>或粘贴清单 JSON。仅追加新项目。</p><textarea id="paste" rows="6"></textarea>'+btn('paste','合并导入'));
 $('#file').onchange=async()=>{let f=$('#file').files[0];if(f&&f.size<=5000000)importData(await f.text());else alert('文件过大')};break;
 case 'paste':importData($('#paste').value);break
 }
};
render();return ()=>{}
}