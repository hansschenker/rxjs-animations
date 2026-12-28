import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import assert from 'node:assert/strict'
import test from 'node:test'

// A tiny DOM substitute for the bundled controls. No browser or network is
// involved. The caller advances one simulated animation frame at a time.
test('self-contained lab responds to controls and releases its last clock', () => {
  const html = readFileSync('index.html','utf8')
  assert.doesNotMatch(html,/<script[^>]+src=|<link[^>]*stylesheet|@import|url\(http/)
  const code = html.split('<script>')[1].split('</script>')[0]
  const children=[]
  function el(){
    const e=new EventTarget()
    e.append=b=>children.push(b)
    e.setAttribute=(k,v)=>e[k]=v
    e.click=()=>e.dispatchEvent(new Event('click'))
    return e
  }
  const dom=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(([,k])=>[k,el()]))
  dom.speed.value='1'
  let now = 0
  const frames = new Map()
  let id=0
  const draw = dt=>{
    now+=dt
    const jobs=[...frames.values()]
    frames.clear()
    jobs.forEach(f=>f(now))
  }
  const world={window:el(),performance:{now:()=>now},console,setTimeout,clearTimeout,
   requestAnimationFrame:f=>{frames.set(++id,f);return id},cancelAnimationFrame:i=>frames.delete(i),
   document:{querySelector:q=>dom[q.slice(1)],createElement:el}}
  runInNewContext(code,world)
  const {play,scrub,step,reset,speed,drawing,elapsed}=dom
  assert.equal(children.length,5)
  assert.match(drawing.innerHTML,/236 × 236/)
  assert.equal(frames.size,0)
  play.click()
  assert.match(drawing.innerHTML,/184 × 112/)
  assert.equal(frames.size,1)
  draw(1200)
  assert.equal(scrub.value,'5000')
  play.click()
  assert.equal(frames.size,0)
  draw(500)
  assert.equal(scrub.value,'5000')
  reset.click()
  assert.equal(scrub.value,'0')
  speed.value='2'
  speed.dispatchEvent(new Event('change'))
  children[1].click()
  step.click()
  draw(1001)
  assert.equal(scrub.value,'5000')
  assert.equal(frames.size,0)
  step.click()
  draw(1500)
  assert.equal(scrub.value,'10000')
  assert.equal(frames.size,0)
  for (const [i,tab] of children.entries()){
    tab.click()
    assert.equal(frames.size,0)
    assert.equal(tab['aria-pressed'],'true')
    for(const n of [0,1500,2800,5000,7200,10000]){
      scrub.value=String(n)
      scrub.dispatchEvent(new Event('input'))
      assert.equal(scrub.value,String(n))
      assert.match(drawing.innerHTML, /<g/)
      assert.doesNotMatch(drawing.innerHTML, /NaN|undefined|Infinity/)
    }
    play.click()
    assert.equal(frames.size,1)
    draw(180)
  }
  world.window.dispatchEvent(new Event('pagehide'))
  assert.equal(frames.size,0)
})
