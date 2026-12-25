'use strict'
const rules = {
  defaults:{rounds:3, seconds:120, countdown:3, theme:'Stage'},
  themes:['Stage','Contrast','LED','OG Pinoy Henyo'],
  pick(list){return list[Math.floor(Math.random()*list.length)]},
  available(g,c){
    const used=new Set(g.log.map(a=>a.word.toLowerCase()))
    return c.words.filter(w=>!used.has(w.toLowerCase()))
  },
  total(g){return g.teams.length*g.rounds},
  played(g){return g.log.filter(a=>a.result!=='cancel').length},
  reconfigure(g,indexes){
    if(!g.teams.length)return 'Keep at least one team.'
    const started=g.log.reduce((n,a)=>Math.max(n,a.round),g.round)
    if(g.rounds<started)return 'Keep at least '+started+' rounds because this round has started.'
    g.log=g.log.map(a=>({...a,team:indexes.indexOf(a.team)}))
    if(g.log.some(a=>a.team<0))return 'Keep teams with recorded turns.'
    g.team=indexes.indexOf(g.team)
    if(g.phase!=='result'&&this.played(g)>=this.total(g))return 'Keep another turn or round to continue this game.'
    if(g.team<0){
      if(['live','count'].includes(g.phase))return 'Keep the current team until the turn ends.'
      g.phase='board'
      this.next(g)
    }
    if(['ready','count','live'].includes(g.phase)){
      g.cat=g.categories.findIndex(c=>c.words.includes(g.word))
      if(g.cat<0){
        if(g.phase!=='ready')return 'Keep the current word until the turn ends.'
        g.phase='category'
        delete g.word
        delete g.cat
      }
    }
  },
  next(g){
    if(!['draft','board'].includes(g.phase)) return
    const n=this.played(g)
    if(n>=this.total(g))return
    const counts=new Map()
    for(const a of g.log)if(a.result!=='cancel')counts.set(a.round,(counts.get(a.round)||0)+1)
    g.round=1
    while(counts.get(g.round)===g.teams.length)g.round++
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
      const turns=g.log.filter(a=>a.team===i&&a.result!=='cancel')
      const total=turns.reduce((sum,a)=>sum+(a.result==='expired'?g.seconds*1000:a.ms),0)
      return {...team,id:i,total,turns:turns.length,avg:turns.length?total/turns.length:Infinity,
        expired:count('expired'),canceled:count('cancel')}
    }).sort((a,b)=>a.avg-b.avg)
    return rows.map(t=>({...t,rank:t.turns?1+rows.findIndex(r=>r.avg===t.avg):'—'}))
  }
}
if(typeof module!=='undefined')module.exports=rules
