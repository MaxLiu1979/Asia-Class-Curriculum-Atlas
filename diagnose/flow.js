// Each explicitly selected target is checked, including targets that are prerequisites of others.
function diagnosticFlow(nodes, bank) {
  const ids = new Set(nodes.keys())
  function create(targets,origin='') {
    if(!targets.length||targets.some(id=>!ids.has(id)))throw Error('请先选择有效的知识点。')
    return {targets:[...new Set(targets)],origin,queue:[...new Set(targets)],log:[],results:{},round:0,feedback:false,order:null}
  }
  function show(s) {
    const id=s.queue[0]
    if(!id)return
    if(!s.order) {
      const order=[0,1,2]
      for(let i=2;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
      s.order=order
    }
    const [prompt,...all]=bank[id][s.round]
    return {id,round:s.round,prompt,answers:s.order.map(k=>all[k]),solution:all[0],why:all[3]}
  }
  function answer(s,position) {
    if(s.feedback||!s.queue.length||![0,1,2,-1].includes(position))return
    const {id}=show(s),choice=position===-1?-1:s.order[position]
    s.log.push({id,round:s.round,choice})
    s.feedback=true
  }
  function advance(s) {
    if(!s.feedback)return
    const {id,choice,round}=s.log.at(-1)
    s.feedback=false;s.order=null
    if(choice!==0&&!round){s.round=1;return}
    s.round=0;s.queue.shift()
    s.results[id]=choice===0?(round?'shaky':'pass'):'weak'
    if(s.results[id]==='weak'){
      const prior=nodes.get(id).prerequisite_ids.filter(k=>!s.results[k])
      s.queue=[...new Set([...prior,...s.queue])]
    }
    if(!s.queue.length)s.date=Date.now()
  }
  function report(s) {
    const weak=[],shaky=[],pass=[],path=[],seen=new Set()
    const visit=id=>{
      if(seen.has(id))return
      seen.add(id)
      for(const p of nodes.get(id).prerequisite_ids)visit(p)
      if(['weak','shaky'].includes(s.results[id]))path.push(id)
    }
    for(const [id,grade] of Object.entries(s.results)){
      if(grade==='weak')weak.push(id)
      else if(grade==='shaky')shaky.push(id)
      else pass.push(id)
      visit(id)
    }
    const roots=weak.filter(k=>!nodes.get(k).prerequisite_ids.some(p=>s.results[p]==='weak'))
    return {roots,weak,shaky,pass,path}
  }
  return {create,show,answer,advance,report}
}
if(typeof module!=='undefined')module.exports=diagnosticFlow
