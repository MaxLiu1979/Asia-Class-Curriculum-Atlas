// Run with node diagnose/test.cjs. The tests need no network or third-party libraries.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const vm = require('node:vm')
const flow = require('./flow.js')
const read = p => fs.readFileSync(path.join(__dirname,p),'utf8')
const cie = fs.existsSync(path.join(__dirname,'papers.json'))
let bank = {}, atlas, papers = []
if (cie) {
  atlas=JSON.parse(read('../data/atlas.json'))
  for (const f of ['humanities','math','science']) {
    const part=JSON.parse(read(f+'.json'))
    for (const id in part) assert.ok(!bank[id],id)
    Object.assign(bank,part)
  }
  papers=JSON.parse(read('papers.json'))
} else {
  const sandbox = vm.createContext({window:{}})
  for(const file of ['../data.js','../expanded.js','graph.js','bridge.js'])
    vm.runInContext(read(file),sandbox,{filename:file})
  atlas=sandbox.window.NCUK_GRAPH
  bank=sandbox.window.bridgeBank
}
const nodes = new Map(atlas.concepts.map(x=>[x.id,x]))
assert.equal(nodes.size,atlas.concepts.length)
assert.deepEqual(Object.keys(bank).sort(),[...nodes.keys()].sort())
const seen = new Set(), visiting = new Set(), prompts = new Set()
function checkNode(id) {
  assert.ok(nodes.has(id),id)
  assert.ok(!visiting.has(id),'cycle at '+id)
  if(seen.has(id))return
  visiting.add(id)
  const prereq=nodes.get(id).prerequisite_ids
  assert.equal(new Set(prereq).size,prereq.length,id)
  for (const p of prereq) checkNode(p)
  visiting.delete(id)
  seen.add(id)
  assert.equal(bank[id].length,2,id)
  for(const row of bank[id]){
    assert.equal(row.length,5,id)
    assert.ok(row.every(a=>typeof a==='string'&&a.trim()),id)
    assert.equal(new Set(row.slice(1,4)).size,3,id)
    assert.ok(!prompts.has(row[0]),'repeated stem '+id)
    prompts.add(row[0])
  }
}
for (const id of nodes.keys())checkNode(id)
const sim = flow(nodes,bank)
function respond(state,correct) {
  const q=sim.show(state)
  assert.equal(q.round,state.round)
  const i=q.answers.indexOf(q.solution)
  assert.ok(i>=0)
  sim.answer(state,correct?i:-1)
  const count=state.log.length
  sim.answer(state,i)
  assert.equal(state.log.length,count)
  sim.advance(state)
}
function allWrong(targets) {
  const s=sim.create(targets)
  while(s.queue.length){
    assert.ok(s.log.length < nodes.size*2,'queue did not finish')
    respond(s,false)
  }
  const {path,weak,roots}=sim.report(s)
  assert.equal(new Set(path).size,weak.length)
  assert.equal(path.length*2,s.log.length)
  for (const id of targets)assert.ok(path.includes(id))
  for (const id of path){
    const p=nodes.get(id).prerequisite_ids
    assert.equal(roots.includes(id),!p.length)
    for (const prev of p)assert.ok(path.includes(prev)&&path.indexOf(prev)<path.indexOf(id))
  }
  return s
}
for (const id of nodes.keys()) {
  let s=sim.create([id])
  respond(s,true)
  assert.deepEqual(sim.report(s).pass,[id])
  assert.ok(!s.queue.length)
  s=sim.create([id,id])
  respond(s,false)
  assert.equal(s.round,1)
  respond(s,true)
  assert.deepEqual(sim.report(s).shaky,[id])
  assert.ok(!s.queue.length)
  allWrong([id])
}
assert.equal(allWrong([...nodes.keys()]).log.length,nodes.size*2)
const stats={nodes:nodes.size,edges:atlas.concepts.reduce((t,x)=>t+x.prerequisite_ids.length,0),original:prompts.size}
if(cie) {
  const topics=new Set()
  let linked=0,mc=0,items=0,official=0
  assert.equal(papers.length,new Set(papers.map(p=>p.id)).size)
  for(const p of papers) {
    assert.match(p.id,/^\d{4}_[msw]\d{2}_\d{2}$/)
    assert.equal(!!p.qp,!!p.ms)
    if(p.qp){linked++;official+=p.items.length}
    for(const url of [p.source,p.ms,p.qp,p.insert].filter(Boolean))
      assert.ok(url.startsWith('https://www.cambridgeinternational.org/'))
    if(p.mc) {
      mc+=p.items.length
      assert.match(p.digest,/^[0-9a-f]{64}$/)
    }
    p.items.forEach(([n,id,qp,ms],i)=>{
      assert.equal(n,i+1,p.id)
      assert.ok(nodes.has(id)&&qp>1&&ms>1,p.id)
      topics.add(id);items++
    })
    allWrong(p.items.map(a=>a[1]))
  }
  Object.assign(stats,{papers:papers.length,linked,items,official,mc,topics:topics.size})
}
console.log(stats)
