'use strict'
;(async function(){
const $=s=>document.querySelector(s), app=$('#app'), nc=!!window.NCUK_GRAPH
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const get=async s=>{const r=await fetch(s);if(!r.ok)throw Error(s);return r.json()}
const [atlas,bank,papers]=nc?[window.NCUK_GRAPH,window.bridgeBank,[]]:await Promise.all([
  get('../data/atlas.json'),Promise.all(['math','humanities','science'].map(x=>get(x+'.json'))).then(a=>Object.assign({},...a)),get('papers.json')
])
const nodes=new Map(atlas.concepts.map(n=>[n.id,n])),title=id=>nodes.get(id).title_zh
const flow=diagnosticFlow(nodes,bank),key=(nc?'ify':'cie')+'.practice.v2'
const status={pass:'首题通过',shaky:'需巩固',weak:'优先复习'}
let db={history:[]},view='',selected=nc?'M09':'MAT03',sub='',query='',outline='near'
try{let x=JSON.parse(localStorage.getItem(key));if(Array.isArray(x?.history))db=x}catch{}
function save(){try{localStorage.setItem(key,JSON.stringify(db))}catch{$('#notice').textContent='浏览器未允许保存，当前进度仅在本页有效。'}}
const params=new URLSearchParams(location.search)
if(nodes.has(params.get('topic')))selected=params.get('topic')
const button=(id,label)=>`<button data-id="${id}">${E(label||title(id))}</button>`
const startButton=(id,label='开始诊断')=>`<button class="primary" data-start="${id}">${label} →</button>`
const paperUI=nc?null:makePapers({$,E,app,nodes,papers,title,start,params})
function focus(){app.focus({preventScroll:true});window.scrollTo(0,0)}
function frame(name){
  view=name
  document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)))
  $('#resume').innerHTML=db.session&&name!=='quiz'?`<div class="continue"><span>上次做到「${E(title(db.session.queue[0]))}」</span><button data-resume>继续答题 →</button></div>`:''
}
function go(name){
  if(name==='papers'&&paperUI){frame('papers');paperUI.open()}
  else if(name==='history')historyView()
  else topics()
  focus()
}
function start(ids,origin='',source=null){
  if(db.session&&!confirm('开始新诊断将替换尚未完成的一次答题。继续吗？'))return
  db.session=flow.create(ids,origin)
  if(source)db.session.source=source
  quiz()
}
function candidates(){
  const q=query.toLowerCase().trim()
  return atlas.concepts.filter(c=>(!sub||c.subjects.includes(sub))&&[c.id,c.title_zh,c.title_en,...c.aliases,c.module].join(' ').toLowerCase().includes(q))
}
function topics(){
 frame('topic')
 const subjects=[...new Set(atlas.concepts.flatMap(c=>c.subjects))]
 app.innerHTML=`<div class="intro"><div><small>${nc?'NCUK IFY':'CIE · AS & A LEVEL'} / 学习诊断</small><h1>从一个知识点开始</h1><p>先做一道应用题。答错后换题确认，两次都错再往前查。</p></div><div class="numbers"><b>${nodes.size}</b> 个主题　<b>${nodes.size*2}</b> 道原创题</div></div>
 <div class="columns"><aside class="panel">
 <div class="filters"><select id="sub" aria-label="选学科"><option value="">全部学科</option>${subjects.map(s=>`<option ${sub===s?'selected':''}>${E(s)}</option>`).join('')}</select><input type="search" id="query" aria-label="找知识点" value="${E(query)}" placeholder="搜索主题、英文或编号"></div>
 <div class="row count"></div><div id="list"></div></aside><section id="info"></section></div>`
 $('#sub').onchange=e=>{sub=e.target.value;query='';$('#query').value='';list()}
 $('#query').oninput=e=>{query=e.target.value;list()}
 list()
}
function list(){
 const arr=candidates()
 $('.count').innerHTML=`<span>${arr.length} 个主题</span>${arr.length>1?'<button data-multi>测这组主题</button>':''}`
 $('#list').innerHTML=arr.map(n=>`<button data-id="${n.id}" aria-pressed="${selected===n.id}"><strong>${E(n.title_zh)}</strong><small>${E(n.id)} · ${E(n.title_en||n.subject)}</small></button>`).join('')
 if(!arr.length){$('#info').innerHTML='<div class="panel">没有匹配的主题，请换个关键词。</div>';return}
 if(!arr.some(n=>n.id===selected)){selected=arr[0].id;$('#list button').setAttribute('aria-pressed','true')}
 const active=$('#list [aria-pressed=true]'),box=$('#list')
 if(active){
   const dy=active.getBoundingClientRect().top-box.getBoundingClientRect().top
   if(dy<0||dy+active.offsetHeight>box.clientHeight)box.scrollTop+=dy-(box.clientHeight-active.offsetHeight)/2
 }
 info()
}
function pick(id){
 selected=id
 if(!candidates().some(n=>n.id===id)){sub='';query=''}
 if(view!=='topic')go('topic')
 else {$('#sub').value=sub;$('#query').value=query;list()}
 $('#list [aria-pressed=true]')?.scrollIntoView({block:'nearest'})
 if(matchMedia('(max-width:750px)').matches)$('#info').scrollIntoView({block:'start'})
}
function info(){
 const n=nodes.get(selected),ps=n.prerequisite_ids,after=atlas.concepts.filter(x=>x.prerequisite_ids.includes(selected)).map(x=>x.id)
 const refs=nc?[n.module]:atlas.occurrences.filter(o=>n.occurrence_ids.includes(o.id)&&o.stage.startsWith('CIE')).map(o=>o.position_label)
 const related=paperUI?.related(selected)||''
 $('#info').innerHTML=`<div class="panel"><small>${E(n.subject)}　/　${E(n.id)}</small><h2>${E(n.title_zh)}</h2><p>${E(n.title_en)}</p><p>${E(n.definition)}</p>
 <div class="tools">${startButton(n.id)}<a href="${nc?'../?topic='+n.id+'#atlas':'../#'+n.id}">查看课程对照 ↗</a></div>
 <details><summary>课程定位 · ${refs.length}</summary>${refs.map(t=>`<p>${E(t)}</p>`).join('')}</details></div>${related}
 <div class="panel"><div class="row"><h3>先修关系</h3><button data-expand>${outline==='near'?'展开全部先修':'只看相邻主题'}</button></div>
 <p class="hint">${outline==='all'?'每行箭头从先修点指向后续主题。':'从上往下读。'}点击主题可切换目标。</p><div id="network"></div>
 <div class="stop">${E(title(n.id))}</div><div class="down">↓　后续可以学</div><div class="tools">${after.map(i=>button(i)).join('')||'图中暂无后续主题'}</div></div>`
 const block=(ids,d)=>ids.length?`<div class="links">${ids.map(i=>button(i)).join('')}</div><div class="down">↓　${d?'为下方主题打基础':'直接先修'}</div>`:''
 const levels=[]
 function visit(id,d){if(levels.some((a,j)=>j>=d&&a?.has(id)))return;levels.forEach(a=>a.delete(id));(levels[d]??=new Set()).add(id);if(outline==='all')nodes.get(id).prerequisite_ids.forEach(i=>visit(i,d+1))}
 ps.forEach(i=>visit(i,0))
 $('#network').innerHTML=levels.map((a,d)=>block([...a],d)).reverse().join('')||'<p class="hint">本图尚未标注更早的先修点。</p>'
 if(outline==='all'){
  const ids=[...[...levels].reverse().flatMap(a=>[...a]),n.id]
  $('#network').innerHTML=`<div class="edges">${ids.filter(i=>nodes.get(i).prerequisite_ids.length).map(i=>`<div class="edge"><div>${nodes.get(i).prerequisite_ids.map(p=>button(p)).join('')}</div><span>→</span>${button(i)}</div>`).join('')||'本图尚未标注更早的先修点。'}</div>`
 }
}
function quiz(){
 frame('quiz')
 const s=db.session,q=flow.show(s),last=s.feedback?s.log.at(-1):null
 save()
 const correct=last?.choice===0
 app.innerHTML=`<section class="sheet"><div class="row"><small>原创诊断 · 第 ${s.log.length+(last?0:1)} 题</small><button data-view="topic">暂停并返回</button></div>
 <p class="hint">${E(s.origin)} ${s.targets.includes(q.id)?'目标主题':'先修回查'} · ${E(title(q.id))} · ${s.round?'基础确认':'应用题'}</p>
 <h2>${E(q.prompt)}</h2>
 <div class="choices">${q.answers.map((text,i)=>`<button data-answer="${i}" ${last?'disabled':''} class="${last?(s.order[i]===0?'correct':s.order[i]===last.choice?'wrong':''):''}"><b>${'ABC'[i]}</b>${E(text)}</button>`).join('')}</div>
 ${!last?'<button data-answer="-1">暂时不会</button>':`<div class="feedback ${correct?'yes':''}" role="status"><strong>${correct?(q.round?'确认题答对，建议再巩固':'答对了'):(q.round?'两题均未通过':last.choice<0?'已记为暂时不会':'这次答错了')}</strong>
 <p>正确选项为 ${E(q.solution)}</p><p>${E(q.why)}</p>
 <button class="primary" data-next>${!correct&&!s.round?'做一道确认题':(!correct&&nodes.get(q.id).prerequisite_ids.some(i=>!s.results[i]))?'回查先修':s.queue.length>1?'下一题':'查看结果'} →</button></div>`}
 </section>`
 focus()
}
function result(s){
 frame('result')
 const {weak,shaky,pass,roots,path}=flow.report(s)
 app.innerHTML=`<section class="sheet">
 <small>本次诊断　/　${new Date(s.date).toLocaleDateString('zh-CN')}</small>
 <h1>${path.length?'建议从「'+E(title(path[0]))+'」复习':'本轮短测已通过'}</h1>
 <p>${E(s.origin)}　共答 ${s.log.length} 题，首题通过 ${pass.length} 项，需巩固 ${shaky.length} 项，优先复习 ${weak.length} 项。</p>
 <p class="hint">只记录实际作答的主题。未测的先修点没有判为掌握。</p>
 ${s.source&&paperUI?paperUI.returnLinks(s.source):''}
 ${roots.length?`<h3>本次追到的薄弱起点</h3><div class="tools">${roots.map(k=>button(k)).join('')}</div><p class="hint">这些主题两次作答都未通过，目前没有测出更早的连续薄弱点。</p>`:''}
 ${path.length?`<h3>复习顺序</h3><ol>${path.map(i=>`<li>${button(i)}　${status[s.results[i]]}<p>${E(nodes.get(i).definition)}</p></li>`).join('')}</ol>`:''}
 <h3>逐题回看</h3>${s.log.map((x,i)=>{const a=bank[x.id][x.round];return `<details><summary>${i+1} · ${x.choice===0?'答对':x.choice===-1?'未作答':'答错'} · ${E(title(x.id))}</summary><p>${E(a[0])}</p><p>你的答案　${E(x.choice===-1?'暂时不会':a[x.choice+1])}</p><p>参考答案　${E(a[1])}</p><p>${E(a[4])}</p></details>`}).join('')}
 <div class="tools">${startButton((path.length?path:s.targets).join(','),'重新练习')}<button data-print>打印报告</button><button data-export>导出记录</button><button data-view="history">我的复习</button></div></section>`
 app.querySelector('[data-export]').onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify({date:s.date,source:s.origin,paper:s.source,items:s.log.map(x=>({...x,topic:title(x.id),prompt:bank[x.id][x.round][0],response:x.choice<0?'暂时不会':bank[x.id][x.round][x.choice+1],correct:x.choice===0})),results:s.results,review:path},null,2)],{type:'application/json'}))
  a.download='review-'+s.date+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
 }
 focus()
}
function historyView(){
 frame('history')
 const latest={}
 for(const s of db.history)for(const [id,r] of Object.entries(s.results))latest[id]??=r
 const ids=Object.keys(latest).filter(i=>latest[i]!=='pass')
 app.innerHTML=`<section class="sheet"><small>本机记录 · 最近 30 次</small><h1>我的复习</h1>
 ${ids.length?`<h3>按各主题最近一次表现</h3><div class="tools">${ids.map(i=>button(i,title(i)+' · '+status[latest[i]])).join('')}</div>${startButton(ids.join(','),'一起复测')}`:'<p>当前没有待巩固的短测记录。</p>'}
 <h3>诊断报告</h3>${db.history.map((s,i)=>`<button class="record" data-report="${i}"><span>${E(s.origin||title(s.targets[0]))} · ${s.log.length} 题</span><small>${new Date(s.date).toLocaleString('zh-CN')}</small></button>`).join('')||'<p>完成一次诊断后，这里会保留答题过程与解析。</p>'}
 <div class="tools"><button data-view="topic">选择知识点</button>${db.history.length||db.session?'<button data-clear>清空本机诊断记录</button>':''}</div></section>`
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b||b.disabled)return
 const d=b.dataset
 if(d.view)go(d.view)
 else if(d.id)pick(d.id)
 else if(d.start)start(d.start.split(','))
 else if('multi'in d)start(candidates().map(c=>c.id),sub||'所选主题')
 else if('resume'in d)quiz()
 else if('expand'in d){outline=outline==='near'?'all':'near';info()}
 else if('answer'in d&&db.session){flow.answer(db.session,+d.answer);quiz()}
 else if('next'in d&&db.session){
  const s=db.session;flow.advance(s)
  if(s.queue.length)quiz()
  else{delete db.session;db.history.unshift(s);db.history=db.history.slice(0,30);save();result(s)}
 }
 else if('report'in d)result(db.history[d.report])
 else if('print'in d){
  const folded=[...app.querySelectorAll('details:not([open])')]
  folded.forEach(el=>el.open=true)
  window.addEventListener('afterprint',()=>folded.forEach(el=>el.open=false),{once:true})
  window.print()
 }
 else if('clear'in d&&confirm('清空此课程在本浏览器的诊断历史和未完成进度？')){db={history:[]};save();historyView()}
 else if(paperUI&&paperUI.route(b)){frame('papers');focus()}
})
go(nc||params.has('topic')?'topic':'papers')
})().catch(err=>{console.error(err);document.getElementById('app').textContent='课程资料暂时没有加载完成，请检查网络后刷新页面。'})
