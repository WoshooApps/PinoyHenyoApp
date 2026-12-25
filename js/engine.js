'use strict'
const rules = {
  defaults:{rounds:3, seconds:120, countdown:3, theme:'Stage'},
  themes:['Stage','Contrast','LED','OG Pinoy Henyo'],
  pick(list){return list[Math.floor(Math.random()*list.length)]},
  available(g,c){
    const used=new Set(g.log.map(a=>a.word.toLowerCase()))
    for(const w of g.categories?.[0]?.retired||[])used.add(w.toLowerCase())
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
    if(this.played(g)>this.total(g)||g.team<0&&this.played(g)===this.total(g))return 'Keep another turn or round to continue this game.'
    if(g.team<0){
      if(['live','count'].includes(g.phase))return 'Keep the current team until the turn ends.'
      g.phase='board'
      this.next(g)
    }
    if(!g.customCategory&&['ready','count','live'].includes(g.phase)){
      g.cat=g.categories.findIndex(c=>c.words.includes(g.word))
      if(g.cat<0){
        if(g.phase!=='ready')return 'Keep the current word until the turn ends.'
        g.phase='category'
        delete g.word
        delete g.cat
      }
    }
  },
  currentRound(g){
    const counts=new Map()
    for(const a of g.log)if(a.result!=='cancel')counts.set(a.round,(counts.get(a.round)||0)+1)
    let round=1
    while(round<g.rounds&&g.teams.length&&counts.get(round)===g.teams.length)round++
    return round
  },
  resultFor(g,team,round){
    return g.log.find(a=>a.round===round&&a.team===team&&a.result!=='cancel')
  },
  randomTeam(g,round){
    const all=g.teams.map((_,i)=>i)
    const waiting=all.filter(i=>!this.resultFor(g,i,round))
    return this.pick(waiting.length?waiting:all)
  },
  choose(g,team,round){
    if(!['draft','board','category','ready'].includes(g.phase)||!g.teams[team]||round<1||round>this.currentRound(g))return
    if(g.phase==='ready'&&g.team===team&&g.round===round)return
    delete g.customCategory
    delete g.cat
    delete g.word
    Object.assign(g,{team,round,phase:'category'})
  },
  next(g){
    if(!['draft','board'].includes(g.phase)||this.played(g)>=this.total(g))return
    const round=this.currentRound(g)
    this.choose(g,this.randomTeam(g,round),round)
  },
  custom(g,category,word){
    if(!['category','ready'].includes(g.phase)||!category.trim()||!word.trim())return
    Object.assign(g,{customCategory:category.trim(),cat:-1,word:word.trim(),phase:'ready'})
  },
  select(g,i){
    if(g.phase!=='category')return
    const word=this.pick(this.available(g,g.categories[i]))
    if(!word)return
    delete g.customCategory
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
    const prior=this.resultFor(g,team,round)
    if(prior&&result!=='cancel'){
      // Category contents are stripped from player sync responses.
      const deck=g.categories[0]
      deck.retired=[...(deck.retired||[]),prior.word.toLowerCase()]
      g.log.splice(g.log.indexOf(prior),1)
    }
    g.log.push({team,round,cat,word,result,at:now,ms:Math.max(0,g.seconds*1000-Math.max(0,g.deadline-now))})
    if(g.customCategory){
      g.log.at(-1).customCategory=g.customCategory
      delete g.customCategory
    }
    g.phase='result'
    if(result==='cancel'){
      g.phase='category'
      if(cat===-1){delete g.word;delete g.cat}
      else this.select(g,cat)
    }
  },
  acknowledge(g,review=false){
    if(g.phase!=='result')return
    g.phase=!review&&this.played(g)===this.total(g)?'archived':'board'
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
