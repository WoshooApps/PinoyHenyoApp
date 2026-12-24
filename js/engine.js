'use strict'
const rules = {
  defaults:{rounds:3, seconds:120, countdown:3, theme:'Stage'},
  themes:['Stage','Contrast','LED'],
  pick(list){return list[Math.floor(Math.random()*list.length)]},
  available(g,c){
    const used=new Set(g.log.map(a=>a.word.toLowerCase()))
    return c.words.filter(w=>!used.has(w.toLowerCase()))
  },
  total(g){return g.teams.length*g.rounds},
  played(g){return g.log.filter(a=>a.result!=='cancel').length},
  next(g){
    if(!['draft','board'].includes(g.phase)) return
    const n=this.played(g)
    if(n>=this.total(g))return
    g.round=Math.floor(n/g.teams.length)+1
    const done=g.log.filter(a=>a.round===g.round && a.result!=='cancel')
    g.team=this.pick(g.teams.map((_,i)=>i).filter(i=>!done.some(a=>a.team===i)))
    g.phase='category'
  },
  select(g,i){
    if(g.phase!=='category')return
    const word=this.pick(this.available(g,g.categories[i]))
    if(!word)return
    Object.assign(g,{cat:i,word,phase:'ready'})
  },
  start(g,now){
    if(g.phase!=='ready')return
    g.phase='count'
    g.at=now+g.countdown*1000
  },
  reveal(g,now){
    if(g.phase!=='count'||now<g.at)return
    g.phase='live'
    g.deadline=now+g.seconds*1000
  },
  finish(g,result,now){
    if(g.phase!=='live')return
    if(now>=g.deadline)result='expired'
    else if(result==='expired')return
    const {team,round,cat,word}=g
    g.log.push({team,round,cat,word,result,at:now,ms:Math.max(0,g.seconds*1000-Math.max(0,g.deadline-now))})
    g.phase='result'
    if(result==='cancel'){
      g.phase='category'
      this.select(g,cat)
    }
  },
  acknowledge(g){
    if(g.phase!=='result')return
    g.phase=this.played(g)===this.total(g)?'archived':'board'
    if(g.phase==='archived')g.completed=Date.now()
  },
  scores(g){
    const rows=g.teams.map((team,i)=>{
      const count=r=>g.log.filter(a=>a.team===i&&a.result===r).length
      return {...team,id:i,score:count('correct'),expired:count('expired'),canceled:count('cancel')}
    }).sort((a,b)=>b.score-a.score)
    return rows.map(t=>({...t,rank:1+rows.findIndex(r=>r.score===t.score)}))
  }
}
if(typeof module!=='undefined')module.exports=rules
