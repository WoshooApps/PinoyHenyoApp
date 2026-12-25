'use strict'
const main=document.querySelector('main')
const preview=!config.endpoint&&['localhost','127.0.0.1'].includes(location.hostname)
const key=preview?'henyo-preview':'henyo-family'
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn=(label,action,cls='')=>`<button type="button" class="${cls}" onclick="${action}">${label}</button>`
const field=(label,name,value='',type='text',attrs='')=>`<label>${label}<input required type="${type}" name="${name}" value="${esc(value)}" maxlength="80" ${attrs}></label>`
const logo='<img class="logo" src="assets/images/logo.png" alt="Pinoy Henyo Family Edition">'
const unique=arr=>new Set(arr.map(s=>s.toLowerCase())).size===arr.length
let state=JSON.parse(localStorage.getItem(key)||'null'), game, draft, timer, wake, busy=false, conflict=false
const admin=()=>state.user.role!=='Player'
const owner=()=>state.user.role==='Superadmin'
const empty=()=>({settings:{...rules.defaults},games:[],categories:[]})
function save(){
 try{localStorage.setItem(key,JSON.stringify(state))}
 catch{alert('Device storage full. Keep this page open until synced.')}
}
function change(){
 state.change=crypto.randomUUID()
 save()
 if(!['live','count','category','ready'].includes(game?.phase))sync()
}
async function request(payload){
 const res=await fetch(config.endpoint,{method:'POST',body:JSON.stringify(payload)})
 const data=await res.json()
 if(data.error)throw Error(data.error)
 return data
}
function status(){
 return preview?'Local preview · Saved on this device':conflict?'Sync conflict · Open account':!navigator.onLine?'Offline · Saved locally':busy?'Syncing…':state.change?'Changes pending':'Online · Synced'
}
function refreshStatus(){document.querySelectorAll('.status').forEach(el=>el.textContent=status())}
async function sync(force=false){
 if(preview||!state||busy||conflict||!navigator.onLine||['live','count'].includes(game?.phase))return
 if(Date.now()>=state.expires)return login()
 const current=state, change=state.change
 busy=true;refreshStatus()
 try{
 const data=await request({token:state.token,rev:state.rev,change,db:change?state.db:undefined})
 if(current!==state)return
 if(data.conflict||(!change&&state.change&&data.rev!==state.rev)){conflict=true;return}
 if(change===state.change){
 const redraw=data.rev!==state.rev&&!change||state.user.role!==data.user.role
 if(change&&!redraw)state.change=null
 else Object.assign(state,data,{change:null})
 if(game)game=state.db.games.find(g=>g.id===game.id)
 if(redraw||force){if(game&&main.classList.contains('picker'))teamList();else if(game&&admin())render();else home()}
 }
 state.rev=data.rev
 save()
 if(state.change&&state.change!==change)setTimeout(sync,100)
 }catch(e){
 if(e.message==='Denied'){signOut();return}
 if(force)alert(e.message)
 }finally{busy=false;refreshStatus()}
}
function signOut(){
 if(state?.token)request({token:state.token,logout:true}).catch(()=>{})
 localStorage.removeItem(key);state=null;game=null;conflict=false;login()
}
function login(){
 backTarget=null
 show(logo+'<div class="login-actions"><h1>Tara, laro tayo!</h1>'+(!config.clientId||!config.endpoint?'<p class="center">Private access is awaiting Google setup.</p>':btn('Sign in with Google','authorize()','cta'))+'<p class="center">🔒 Pre-registered family accounts only</p></div>','login')
}
function authorize(){
 if(!window.google)return alert('Connect to the internet to sign in.')
 google.accounts.oauth2.initCodeClient({client_id:config.clientId,scope:'openid email',ux_mode:'popup',callback:async r=>{
 if(!r.code)return
 try{
 const fresh=await request({code:r.code})
 if(state?.change&&fresh.user.id===state.user.id&&fresh.user.role!=='Player'){
  fresh.db=state.db;fresh.rev=state.rev;fresh.change=state.change
 }
 state=fresh;save();home();if(state.change)sync()
 }catch(e){alert(e.message)}
 }}).requestCode()
}
function account(){
 show(topbar('Account')+`<h2>${esc(state.user.name)}</h2><p class="center">${esc(state.user.role)}</p><p class="status">${status()}</p>`+
 (preview?'':conflict?'<p>Another device saved changes. Export this device’s copy before loading the online version.</p>'+btn('Export local copy','backup()')+btn('Load online version','reloadCloud()'):btn('Sync now','sync(true)'))+
 (owner&&!preview?btn('Manage users','users()'):'')+
 (preview?'':btn('Sign out','if(!state.change||confirm(\'Discard unsynced changes?\'))signOut()','sub')))
}
function backup(){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(state.db)],{type:'application/json'}))
 a.download='family-game-backup.json';a.click()
}
async function reloadCloud(){
 if(!confirm('Replace local data with the online version?'))return
 try{const data=await request({token:state.token});Object.assign(state,data,{change:null});conflict=false;save();home()}catch(e){alert(e.message)}
}
async function users(){
 try{
 const {users}=await request({token:state.token,list:true})
 show(topbar('Users',account)+users.map(u=>`<p>${esc(u.name)} · ${esc(u.role)} · ${esc(u.status)}<br>${esc(u.email)}</p>`).join('')+
 `<form onsubmit="updateUser(event)">${field('Google account','email','','email')}${field('Display name','name')}<select name="role"><option>Player</option><option>Admin</option><option>Superadmin</option></select><select name="status"><option>Active</option><option>Disabled</option></select><button class="cta">Add or update</button></form>`)
 }catch(e){alert(e.message)}
}
async function updateUser(e){
 e.preventDefault()
 try{await request({token:state.token,update:Object.fromEntries(new FormData(e.target))});users()}catch(err){alert(err.message)}
}
let landscapeActive=false
function setLandscape(active){
 if(active===landscapeActive)return
 landscapeActive=active
 const orientation=window.screen?.orientation
 if(!orientation?.lock)return
 try{
  if(active)orientation.lock('landscape').then(()=>{
   if(!landscapeActive)orientation.unlock()
  }).catch(()=>{}) // CSS handles browsers that require fullscreen.
  else orientation.unlock()
 }catch{} // Orientation APIs may be restricted in embedded browsers.
}
let backTarget=null,initialFields='',selectedRound
function formSnapshot(){
 return JSON.stringify(Array.from(main.querySelectorAll('form input,form textarea,form select'),el=>
  [el.name,el.type==='checkbox'?el.checked:el.value]))
}
function dirty(){return initialFields!==''&&initialFields!==formSnapshot()}
function navigate(toHome=false){
 const dialog=main.querySelector('dialog[open]')
 if(dialog)return dialog.close()
 if(!backTarget||main.classList.contains('play')||main.classList.contains('countdown'))return
 if(dirty()&&!confirm('Discard unsaved changes?'))return
 if(toHome)home()
 else backTarget()
}
// Keep a single same-document entry for browser Back. Never restore stale game snapshots.
function guardHistory(){
 if(backTarget&&window.history&&!window.history.state?.henyo){
  try{window.history.pushState({henyo:true},'')}catch{}
 }
}
window.onpopstate=()=>{
 if(!backTarget)return
 navigate()
 guardHistory()
}
window.onbeforeunload=e=>{
 if(dirty()){e.preventDefault();e.returnValue=true}
}
function show(html,cls=''){
 clearInterval(timer)
 const sideways=cls==='ready'||cls==='ready turn-result'||cls==='countdown'||cls.startsWith('play ')
 setLandscape(sideways)
 document.body.classList.toggle('sideways',sideways)
 if(cls!=='play Stage'&&!cls.startsWith('play ')){wake?.release();wake=null}
 main.className=cls;main.innerHTML=html;scrollTo(0,0)
 initialFields=formSnapshot()
 if(backTarget)guardHistory()
 else if(window.history?.state?.henyo)window.history.back()
}
function topbar(title,parent=home,compact=false,actions=''){
 backTarget=parent
 const back='<button type="button" class="back-arrow" aria-label="Back" onclick="navigate()"><svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12H3M11 4l-8 8 8 8"/></svg></button>'
 if(compact)return `<header class="nav">${back}<b>${title}</b>${actions}</header>`
 return `<header class="nav">${back}<b>${title}</b>${teamsButton()}${editButton()}<button type="button" aria-label="Home" onclick="navigate(true)"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M2 11 12 2l10 9M5 9v12h5v-7h4v7h5V9"/></svg></button></header>`
}
function home(){
 backTarget=null
 game=null
 const active=state.db.games.filter(g=>g.phase!=='archived')
 show(`<header>${btn('Hi, '+esc(state.user.name)+'!','account()')}${admin()?btn('⚙ Settings','settings()'):''}</header>${logo}
 <h2>Family game night</h2>${admin()?btn(active.length?'My games':'＋ Create game',active.length?'games(false)':'edit()','cta')+(active.length?btn('＋ Create game','edit()'):''):btn('Leaderboards','games(false)','cta')}
 <div class="menu">${admin()?btn('📚 Categories & words','library()'):''}${btn('🏆 Game history','games(true)')}${btn('💬 How to play','help()')}${btn('⚙ Account & sync','account()')}</div><p class="status">${status()}</p>`)
}
function help(){
 show(topbar('How to play')+`<h1>Oo, Hindi, Pwede</h1><p>Choose a pair or pick randomly from teams still waiting each round. A replay replaces that round’s time when it finishes. Choose a category, then hold the phone sideways against the guesser’s forehead.</p><p>The game master taps Start. Ask questions or guess aloud. The helper can only say Oo, Hindi or Pwede. No gestures or extra clues.</p><p>Tap Correct to stop the clock. Cancel replaces a saved word without a penalty. For a one-time word, Cancel returns to category selection for the same team. Timeouts use the full turn limit. Lowest combined time wins. Live standings use average time until everyone has played. Equal times share a rank.</p>`)
}
function games(history){
 game=null
 show(topbar(history?'Game history':'Games',home,!history)+state.db.games.map((g,i)=>(g.phase==='archived')===history?`<section class="panel"><h2>${esc(g.title)}</h2><small>${new Date(g.completed||g.created).toLocaleDateString()} · ${g.teams.length} ${g.teams.length===1?"team":"teams"} · ${g.rounds} ${g.rounds===1?"round":"rounds"} · ${g.phase==='draft'?(g.teams.length?'Ready':'Draft · Teams pending'):history?'Final':'In progress'}</small>
 ${btn(history?'View results':'View Game','openGame('+i+')')}
 ${admin()&&!history?btn(g.teams.length?'Edit game':'Edit draft · Add teams','edit('+i+')',g.teams.length?'sub':'cta'):''}</section>`:'').join('')+(!state.db.games.some(g=>(g.phase==='archived')===history)?'<p>No games yet.</p>':''))
}
function controls(s){
 return field('Rounds per game','rounds',s.rounds,'number','min="1"')+
 field('Seconds per turn','seconds',s.seconds,'number','min="1"')+
 field('Ready countdown (seconds)','countdown',s.countdown,'number','min="0"')+
 `<label>Word display theme<select name="theme">${rules.themes.map(t=>`<option ${s.theme===t?'selected':''}>${t}</option>`).join('')}</select></label>`
}
function values(f){
 return {rounds:+f.rounds.value,seconds:+f.seconds.value,countdown:+f.countdown.value,theme:f.theme.value}
}
function settings(){
 show(topbar('Settings')+`<label><input type="checkbox" ${countdownEnabled()?'checked':''} onchange="localStorage.setItem('henyo-countdown',this.checked?'on':'off')"> Countdown sounds on this device</label><label><input type="checkbox" ${resultSoundsEnabled()?'checked':''} onchange="localStorage.setItem('henyo-results',this.checked?'on':'off')"> Correct and time expired sounds on this device</label><h1>Game defaults</h1><p>Applies to new games only. Existing games keep their own settings.</p><form onsubmit="event.preventDefault();state.db.settings=values(this);change();home()">${controls(state.db.settings)}<button class="cta">Save defaults</button></form>`)
}
function categoryForm(c,i){
 return `<details ${!c.name?'open':''}><summary>${esc(c.name||'＋ New category')} · ${c.words.length} words</summary><form onsubmit="saveCategory(event,${i})">
 ${field('Category','category',c.name)}
 <label>One word per line · prefix disabled words with ~<textarea required name="words" rows="7">${esc(c.words.join('\n'))}</textarea></label>
 <label><input name="enabled" type="checkbox" ${c.disabled?'':'checked'}> Enabled</label>
 <button>Save category</button>${i>=0?btn('Delete category',`removeCategory(${i})`,'sub'):''}</form></details>`
}
function library(){
 show(topbar('Word library')+'<p>Changes apply to future selections. Saved games keep their own copies.</p>'+categoryForm({words:[]},-1)+state.db.categories.map(categoryForm).join(''))
}
const lines=s=>s.split('\n').map(w=>w.trim()).filter(Boolean)
function saveCategory(e,i){
 e.preventDefault()
 const f=e.target,cats=state.db.categories,name=f.category.value.trim(),words=lines(f.words.value)
 if(!name||!words.length||words.includes('~')||!unique(words.map(w=>w.replace(/^~/,'')))||cats.some((c,j)=>i!==j&&c.name.toLowerCase()===name.toLowerCase()))return alert('Use a unique category name and distinct words.')
 cats[i<0?cats.length:i]={name,words,disabled:!f.enabled.checked}
 change();library()
}
function removeCategory(i){
 if(confirm('Remove this category from the library?')){state.db.categories.splice(i,1);change();library()}
}
function teamForm(t={},i=0){
 return `<div class="panel team" data-index="${t.name?i:-1}">${field('Team name','team',t.name||'Team '+(i+1))}<div class="row">${field('Guesser','guesser',t.guesser)}${field('Helper','helper',t.helper)}</div>${t.name&&lockedTeam(draft,i)?'<small>Team retained for this turn or its history.</small>':btn('Remove team','this.closest(\'.team\').remove()','sub')}</div>`
}
function deckForm(c={name:'',words:[]},selected=false){
 return `<details class="deck" ${c.name?'':'open'}><summary>${esc(c.name||'New game category')} · ${c.words.length} words</summary>
 <label>Category<input name="category" maxlength="80" value="${esc(c.name)}"></label>
 <label>Game words · one per line<textarea rows="6">${esc(c.words.join('\n'))}</textarea></label></details>
 <label><input type="checkbox" ${selected?'checked':''}> Include ${esc(c.name||'this category')}</label>`
}
function lockedTeam(g,i){
 return g.log.some(a=>a.team===i)||g.team===i&&['count','live'].includes(g.phase)
}
function teamsButton(){
 return game?.teams.length?btn('Teams','showTeams()','sub'):''
}
function showTeams(g=game){
 const dialog=document.createElement('dialog')
 dialog.className='roster'
 dialog.setAttribute('aria-label','Teams and players')
 dialog.innerHTML='<header><b>Teams ('+g.teams.length+')</b>'+btn('Close',"this.closest('dialog').close()")+'</header>'+
 (g.phase==='live'?'<p class="gold">The timer is still running.</p>':'')+
 g.teams.map(t=>`<section><h2>${esc(t.name)}</h2><p>Guesser · ${esc(t.guesser)}</p><p>Helper · ${esc(t.helper)}</p></section>`).join('')
 main.append(dialog)
 dialog.onclose=()=>dialog.remove()
 dialog.showModal()
}
function editButton(){
 return game&&admin()&&game.phase!=='archived'?btn('Edit','edit(state.db.games.indexOf(game))','sub'):''
}
function edit(i=-1){
 const target=state.db.games[i]||null
 if(!admin()||target?.phase==='archived')return
 const timed=['count','live'].includes(target?.phase)
 if(timed&&!confirm('The clock will keep running. Edit this game?'))return
 const origin=main.className,fromGame=game?.id,round=selectedRound
 const returnFromEdit=()=>{
  if(!target)return home()
  if(!fromGame)return games(false)
  game=state.db.games.find(g=>g.id===fromGame)
  if(!game)return games(false)
  if(origin==='picker')return teamList(round)
  if(origin==='standings')return board()
  if(origin==='categories')return categoryScreen()
  render()
 }
 game=null
 draft=target
 const active=draft&&draft.phase!=='draft'
 const fixedTime=timed||draft?.log.some(a=>a.result==='expired')
 const saved=draft?.categories||[]
 const rest=state.db.categories.filter(c=>!c.disabled&&!saved.some(d=>d.name===c.name)).map(c=>({...c,words:c.words.filter(w=>!w.startsWith('~'))}))
 show(topbar(active?'Edit game':'Game setup',returnFromEdit)+
 (timed?'<p class="gold">The clock is running. Keep the current word in the game.</p>':'')+`<form onsubmit="saveGame(event)">
 ${field('Game / event title','title',draft?.title||'','text','placeholder="Year End Party 2026"')}
 <h2>Categories & words</h2><small>Expand to add or remove words for this game only.</small>
 <div id="decks">${saved.map(c=>deckForm(c,true)).join('')}${rest.map(c=>deckForm(c,!draft)).join('')}</div>
 ${btn('＋ New game category','addDeck()')}
 <h2>Teams</h2><small>${active?'Completed times stay with each team. New teams play all rounds.':'Save without teams now and add pairs later in My games.'}</small><div id="pairs" style="display:grid;gap:12px">${(draft?.teams||[]).map(teamForm).join('')}</div>
 ${btn('＋ Add team','addTeam()')}
 <h2>Game settings</h2>${fixedTime?'<small>Turn length is fixed during a turn or after a timeout to preserve times.</small>':''}${controls(draft||state.db.settings)}
 <p id="summary" class="status"></p><button class="cta">Save game</button></form>`)
 if(fixedTime)main.querySelector('[name=seconds]').readOnly=true
 main.oninput=summary;main.onclick=()=>queueMicrotask(summary);summary()
}
function addDeck(){document.querySelector('#decks').insertAdjacentHTML('beforeend',deckForm(undefined,true))}
function addTeam(){document.querySelector('#pairs').insertAdjacentHTML('beforeend',teamForm({},main.querySelectorAll('.team').length))}
function summary(){
 const el=main.querySelector('#summary')
 if(!el)return
 const f=main.querySelector('form'),n=main.querySelectorAll('.team').length*f.rounds.value
 f.querySelector('button[type=submit],button.cta').textContent=n?'Save game':'Save draft'
 if(!n){el.textContent='Draft · Add teams later';return}
 el.textContent=n+' turns · '+timeLimit(n*f.seconds.value)+' of turn time'
}
function saveGame(e){
 e.preventDefault()
 const current=draft&&state.db.games.find(x=>x.id===draft.id)
 if(!admin()||current?.phase==='archived')return home()
 if(draft&&JSON.stringify(current)!==JSON.stringify(draft)){
 alert('This game changed on another device. Reopen it to edit the latest version.')
 return games(false)
 }
 draft=current
 const f=e.target,title=f.elements.namedItem('title').value.trim()
 const teams=Array.from(f.querySelectorAll('.team'),el=>{
 const [name,guesser,helper]=Array.from(el.querySelectorAll('input'),x=>x.value.trim())
 return {name,guesser,helper}
 })
 if(!title||!unique(teams.map(t=>t.name))||teams.some(t=>!t.name||!t.guesser||!t.helper||!unique([t.guesser,t.helper])))return alert('Enter a title and unique team names. Each team needs two distinct players.')
 const categories=Array.from(f.querySelectorAll('.deck')).filter(d=>d.nextElementSibling.querySelector('input').checked).map(d=>({name:d.querySelector('input').value.trim(),words:lines(d.querySelector('textarea').value)}))
 if(!categories.length||!unique(categories.map(c=>c.name))||categories.some(c=>!c.name||!c.words.length))return alert('Include named categories with at least one word each.')
 if(draft?.categories[0]?.retired)categories[0].retired=draft.categories[0].retired
 const words=categories.flatMap(c=>c.words)
 if(!unique(words))return alert('Remove duplicate words across the selected categories.')
 const s=values(f)
 const g={...(draft||{id:crypto.randomUUID(),created:Date.now(),phase:'draft',log:[]}),...s,title,teams,categories}
 const active=g.phase!=='draft'
 if(active){
 const indexes=Array.from(f.querySelectorAll('.team'),el=>Number(el.dataset.index))
 const error=rules.reconfigure(g,indexes)
 if(error)return alert(error)
 }
 const needed=rules.total(g)-rules.played(g)
 if(rules.available(g,{words}).length<needed)return alert('Include at least '+needed+' unused words for the remaining turns.')
 if(draft)Object.assign(draft,g)
 else state.db.games.unshift(g)
 if(active){game=draft;change();return teamList()}
 change();games(false)
}
function openGame(i){
 game=state.db.games[i]
 selectedRound=undefined
 if(game.phase==='archived')return board()
 teamList()
}
function teamList(round=rules.currentRound(game)){
 const g=game,limit=rules.currentRound(g)
 // Older saves can still be waiting on the previous result screen.
 if(admin()&&g.phase==='result'){rules.acknowledge(g,true);change()}
 const pending=['count','live'].includes(g.phase)
 const complete=rules.played(g)===rules.total(g)&&g.teams.length>0
 const canPlay=admin()&&!pending&&g.teams.length
 const waiting=g.teams.some((_,i)=>!rules.resultFor(g,i,round))
 selectedRound=round
 show(topbar('Game',()=>games(false),true,editButton())+'<h1>'+esc(g.title)+'</h1>'+
 (g.rounds===1?'':limit>1?'<label>Round<select onchange="teamList(+this.value)">'+Array.from({length:limit},(_,i)=>'<option value="'+(i+1)+'" '+(round===i+1?'selected':'')+'>Round '+(i+1)+' of '+g.rounds+'</option>').join('')+'</select></label>':'<h2>Round '+round+' of '+g.rounds+'</h2>')+
 (admin()&&pending?btn('Resume turn','prepareAudio();render()','cta'):'')+
 (g.teams.length?'':'<p>No teams yet. Use Edit to add players.</p>')+
 g.teams.map((t,i)=>{
 const result=rules.resultFor(g,i,round)
 const label=result?(result.result==='expired'?'Time expired · ':'Played · ')+elapsedTime(result.ms,result.result==='correct'):'Waiting'
 const icon=result?'<path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M20 10a8 8 0 1 0 0 5M20 4v6h-6"/>':'<path fill="currentColor" d="M6 4a1 1 0 0 1 1.5-.86l13 8a1 1 0 0 1 0 1.72l-13 8A1 1 0 0 1 6 20Z"/>'
 const action=canPlay?`<button type="button" class="team-action${result?' replay':''}" aria-label="${result?'Play Again':'Play'} · ${esc(t.name)}" onclick="chooseTeam(${round},${i})"><svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">${icon}</svg></button>`:''
 return `<section class="panel team-card"><div><h2>${esc(t.name)}</h2><p>${esc(t.guesser)} and ${esc(t.helper)}</p><small>${label}</small></div>${action}</section>`
 }).join('')+
 (canPlay&&waiting?'<small class="center">Random selection includes only teams waiting this round.</small>'+btn('Choose random team','chooseTeam('+round+')','cta'):'')+
 (g.log.length?btn('Leaderboard','board()'):'')+
 gameDetails(g)+
 (canPlay&&complete?'<div class="end-actions">'+btn('🏁 End Game','finishGame()','end-game')+'</div>':''),'picker')
}
function chooseTeam(round,i=rules.randomTeam(game,round)){
 if(!admin())return
 const prior=rules.resultFor(game,i,round)
 if(prior){
  const dialog=document.createElement('dialog')
  dialog.className='replay-modal'
  dialog.setAttribute('aria-labelledby','replay-title')
  dialog.innerHTML=`<h2 id="replay-title">Play Again?</h2>
   <p>${esc(game.teams[i].name)}${game.rounds>1?' · Round '+round:''}</p>
   <strong>${elapsedTime(prior.ms,prior.result==='correct')}</strong>
   <p>The new time will replace this result when the replay finishes.</p>
   <form method="dialog" class="row"><button autofocus value="cancel">Cancel</button><button class="replay" value="play">Play Again</button></form>`
  dialog.onclose=()=>{
   dialog.remove()
   if(dialog.returnValue==='play'&&game&&admin()&&rules.resultFor(game,i,round)===prior)transition('choose',i,round)
  }
  main.append(dialog)
  dialog.showModal()
  return
 }
 transition('choose',i,round)
}
function finishGame(){
 const g=game
 const eligible=()=>g&&game===g&&admin()&&g.teams.length&&['category','ready','board'].includes(g.phase)&&rules.played(g)===rules.total(g)
 if(!eligible())return
 const dialog=document.createElement('dialog')
 dialog.className='replay-modal'
 dialog.setAttribute('aria-labelledby','end-title')
 dialog.innerHTML=`<h2 id="end-title">End Game?</h2>
 <p>${g.teams.length===1?'The team has completed all its turns.':'All '+g.teams.length+' teams have completed their turns.'}</p>
 <p>Final rankings will be saved in Game History. Replays will no longer be available.</p>
 <form method="dialog" class="row"><button autofocus value="cancel">Cancel</button><button class="end-game" value="end">End Game</button></form>`
 dialog.onclose=()=>{
  dialog.remove()
  if(dialog.returnValue!=='end'||!eligible())return
  delete g.word
  g.phase='archived'
  g.completed=Date.now()
  change();board()
 }
 main.append(dialog)
 dialog.showModal()
}
function transition(action,...args){
 rules[action](game,...args)
 const completed=action==='finish'&&game.phase==='result'
 if(completed)rules.acknowledge(game,true)
 change()
 if(completed){
  resultCue(game.log.at(-1).result)
  return showResult()
 }
 render()
}
function elapsedTime(ms,correct=true){
 if(!Number.isFinite(ms))return '—'
 ms=Math.round(ms)
 if(correct&&ms<60000)return (ms/1000).toFixed(3)+(ms===1000?' second':' seconds')
 return timeLimit(ms/1000)
}
function timeLimit(seconds){
 const minutes=Math.floor(seconds/60),remaining=Math.round(seconds%60*1000)/1000
 const parts=[]
 if(minutes)parts.push(minutes+(minutes===1?' minute':' minutes'))
 if(remaining||!minutes)parts.push(remaining+(remaining===1?' second':' seconds'))
 return parts.join(' ')
}
function turnHeading(parent,showPlayers=true){
 const g=game,t=g.teams[g.team]
 return topbar(g.rounds===1?'':'Round '+g.round+' of '+g.rounds,parent,true)+`<h1>${esc(t.name)}</h1>`+(showPlayers?`<p class="center">${esc(t.guesser)} · ${esc(t.helper)}</p>`:'')
}
function categoryScreen(){
 const g=game
 const choices=g.categories.flatMap((c,i)=>rules.available(g,c).length?[i]:[])
 const available=choices.map(i=>btn(esc(g.categories[i].name),`pickCategory(${i})`)).join('')
 const random=choices.length?btn('Choose random category',`pickCategory(rules.pick([${choices.join(',')}]),true)`,'cta'):''
 show(turnHeading(()=>teamList(g.round))+'<h2>Choose a category</h2>'+(available||'<p>No unused saved words remain.</p>')+random+btn('Enter Special Word','customEntry()'),'categories')
}
function customEntry(){
 if(!admin()||!['category','ready'].includes(game.phase))return
 const selected=game.categories.length===1?game.categories[0].name:game.categories.find(c=>c.name===game.customCategory)?.name
 show(topbar('One-time word',categoryScreen,true)+
 '<h1>'+esc(game.teams[game.team].name)+'</h1>'+
 '<p>Pass the phone to someone who isn’t guessing. The word will be hidden on Ready and recorded in turn history only.</p>'+
 '<form autocomplete="off" onsubmit="useCustomWord(event)">'+
 '<label>Category<select required name="category"><option value="" disabled '+(selected?'':'selected')+'>Choose a category</option>'+
 game.categories.map(c=>`<option value="${esc(c.name)}" ${c.name===selected?'selected':''}>${esc(c.name)}</option>`).join('')+
 '</select></label>'+
 field('Secret word or phrase','answer','','text','autocomplete="off" autocorrect="off" spellcheck="false"')+
 '<button class="cta">Use for this turn</button></form>')
}
function useCustomWord(e){
 e.preventDefault()
 if(!admin()||!['category','ready'].includes(game.phase))return
 const fields=e.target.elements
 const category=fields.category.value.trim(),word=fields.answer.value.trim()
 if(!game.categories.some(c=>c.name===category)||!word)return alert('Choose a category and enter a word.')
 transition('custom',category,word)
}
function pickCategory(i,random=false){
 game.randomCategory=random
 if(game.phase==='ready'){
  if(game.cat===i){change();return render()}
  game.phase='category'
 }
 transition('select',i)
}
function render(){
 if(game.phase==='draft')return teamList()
 const g=game
 switch(g.phase){
 case 'category':return categoryScreen()
 case 'ready':
 show('<div class="ready-info">'+turnHeading(categoryScreen,false)+`${g.randomCategory&&!g.customCategory?'':`<h2 class="gold">${esc(g.customCategory||g.categories[g.cat].name)}</h2>`}<p class="center">Time limit: ${timeLimit(g.seconds)}</p></div>`+btn('▶ Start','begin()','cta'),'ready')
 break
 case 'count':case 'live':showTurn();break
 case 'result':return teamList()
 default:board()
 }
}
function showResult(){
 const g=game,t=g.teams[g.team]
 backTarget=()=>teamList()
 const last=g.log.at(-1)
 const correct=last.result==='correct'
 const category=last.customCategory||g.categories[last.cat]?.name
 show(`<div class="ready-info"><header class="${correct?'success':'timeout'}">${correct?'✓ Correct!':'Time Expired'}</header>
 <p class="center gold"><span>${esc(t.name)} · </span>${esc(category)}</p><h1>${esc(last.word.toUpperCase())}</h1>
 <p class="center">Elapsed time: ${elapsedTime(last.ms,correct)}</p></div>`+btn('OK','teamList()','cta'),'ready turn-result')
}
function gameDetails(g,rows=rules.scores(g)){
 return `<details><summary>Game details</summary><p>${g.rounds} ${g.rounds===1?"round":"rounds"} · ${timeLimit(g.seconds)} per turn</p><p>${g.categories.map(c=>esc(c.name)).join(', ')}</p>
 ${rows.map(t=>`<p>${esc(t.name)} · ${t.turns} ${t.turns===1?'turn':'turns'} · ${elapsedTime(t.total)} total · ${t.canceled} canceled · ${t.expired} expired</p>`).join('')}
 ${g.log.map(a=>`<p>R${a.round} · ${esc(g.teams[a.team].name)} · ${a.customCategory?esc(a.customCategory)+' · ':''}${esc(a.word)} · ${a.result} ${a.result==='cancel'?'':elapsedTime(a.ms,a.result==='correct')}</p>`).join('')}</details>`
}
function board(){
 const g=game,final=g.phase==='archived',rows=rules.scores(g)

 show(topbar(final?'Final results':'Leaderboard',()=>final?games(true):teamList(selectedRound),!final)+
 `<h1>${esc(g.title)}</h1>${final||g.rounds>1?`<h2 class="gold">${final?'🏆 Final rankings':'Round '+(g.round||1)+' of '+g.rounds}</h2>`:''}
 <p class="center">${rules.played(g)} of ${rules.total(g)} turns completed</p>
 <table><tr><th>Rank</th><th>Team</th><th>${g.rounds===1?'Time':final?'Total time':'Avg. time'}</th></tr>${rows.map(t=>`<tr><td>${t.rank}</td><td>${esc(t.name)}<br><small>${esc(t.guesser)} &amp; ${esc(t.helper)}</small></td><td>${elapsedTime(final?t.total:t.avg)}</td></tr>`).join('')}</table>

 ${final?`<small class="center">Lowest total time wins. Timeouts count as ${timeLimit(g.seconds)}.</small>`:''}
 ${final?gameDetails(g,rows):''}<p class="status">${status()}</p>`,'standings')
}
let gameAudio,lastCue
const resultFiles={correct:'assets/audio/correct.mp3',expired:'assets/audio/expired.mp3'}
const resultBuffers=new Map()
function loadResult(key){
 if(!resultBuffers.has(key)){
  const task=fetch(resultFiles[key]).then(r=>r.arrayBuffer()).then(data=>gameAudio.decodeAudioData(data))
   .catch(()=>{resultBuffers.delete(key);return null})
  resultBuffers.set(key,task)
 }
 return resultBuffers.get(key)
}
function countdownEnabled(){return localStorage.getItem('henyo-countdown')!=='off'}
function resultSoundsEnabled(){return localStorage.getItem('henyo-results')!=='off'}
function prepareAudio(){
 lastCue=undefined
 if(!resultSoundsEnabled()&&(!game.countdown||game.phase==='live'||!countdownEnabled()))return
 try{
  const Context=window.AudioContext||window.webkitAudioContext
  if(!Context)return
  if(!gameAudio||gameAudio.state==='closed')gameAudio=new Context()
  if(gameAudio.state!=='running')gameAudio.resume().catch(()=>{})
  if(resultSoundsEnabled())Object.keys(resultFiles).forEach(loadResult)
 }catch{} // The visual timer also works without audio.
}
function countdownCue(left){
 if(lastCue===left)return
 lastCue=left
 if(!game.countdown||!countdownEnabled())return
 playTone(left?660:1040,left?0.13:0.34)
}
async function resultCue(result){
 if(!gameAudio||!resultSoundsEnabled()||document.hidden)return
 try{
  const buffer=await loadResult(result)
  if(!buffer||!resultSoundsEnabled()||document.hidden)return
  const source=gameAudio.createBufferSource()
  source.buffer=buffer
  source.connect(gameAudio.destination)
  source.start()
 }catch{} // The result screen stays usable without audio.
}
function playTone(hz,duration){
 const ctx=gameAudio
 if(!ctx||document.hidden)return
 try{
  const tone=ctx.createOscillator(),gain=ctx.createGain(),start=ctx.currentTime
  tone.frequency.value=hz
  gain.gain.setValueAtTime(0,start)
  gain.gain.linearRampToValueAtTime(0.18,start+0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001,start+duration)
  tone.connect(gain)
  gain.connect(ctx.destination)
  tone.start(start)
  tone.stop(start+duration)
 }catch{} // Audio failures must not block the turn.
}
function begin(){
 prepareAudio()
 transition('start',Date.now())
}
function clockText(n){
 return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
}
function gameplayClock(ms){
 if(ms<10000)return '0:0'+(Math.floor(ms/100)/10).toFixed(1)
 return clockText(Math.ceil(ms/1000)).replace(/^0/,'')
}
function showTurn(){
 backTarget=()=>{}
 const g=game
 if(g.phase==='live'&&Date.now()>=g.deadline)return transition('finish','expired',Date.now())
 if(g.phase==='count'){
 show('<div class="hero gold"></div>','countdown')
 const tick=()=>{
 const left=Math.ceil((g.at-Date.now())/1000)
 if(left<=0){countdownCue(0);return transition('reveal',Date.now())}
 countdownCue(left)
 main.firstChild.textContent=left>=60?clockText(left):left
 }
 timer=setInterval(tick,60);tick();return
 }
 const segmented=g.theme==='OG Pinoy Henyo'
 const label=value=>segmented?segmentWord(value):esc(value)
 show(`<header><strong>${label(g.teams[g.team].name)}</strong><output></output></header>
 <div class="strip"><span>${g.theme==='OG Pinoy Henyo'?segmentWord(g.word):esc(g.word.toUpperCase())}</span></div>
 <footer>${btn(label('Cancel'),"transition('finish','cancel',Date.now())") }${btn('✓ '+label('Correct'),"transition('finish','correct',Date.now())",'cta')}</footer>`,'play '+(g.theme==='OG Pinoy Henyo'?'og':g.theme))
 const word=main.querySelector('.strip span')
 const width=word.offsetWidth, track=word.parentElement.clientWidth
 if(width>track){
  word.parentElement.style.textAlign='left'
  const gap=16
  const distance=track+width+2*gap
  word.animate([
   {transform:'translateX('+(track+gap)+'px)'},
   {transform:'translateX(-'+(width+gap)+'px)'}
  ],{duration:3200*distance/track,easing:'linear',iterations:Infinity})
 }
 const output=main.querySelector('output')
 let previousClock
 const tick=()=>{
 const now=Date.now(),remaining=g.deadline-now
 if(remaining<=0)return transition('finish','expired',now)
 const clock=gameplayClock(remaining)
 if(clock===previousClock)return
 previousClock=clock
 if(segmented)output.innerHTML=segmentWord(clock)
 else output.textContent=clock
 }
 timer=setInterval(tick,80);tick()
 if(!wake)navigator.wakeLock?.request('screen').then(lock=>{if(game?.phase==='live')wake=lock;else lock.release()}).catch(()=>{})
}
window.onresize=()=>{if(document.body.classList.contains('sideways')&&['count','live','ready'].includes(game?.phase))render()}
window.ononline=()=>{refreshStatus();sync()}
window.onoffline=refreshStatus
async function boot(){
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js')
 if(preview&&!state){
 const categories=await (await fetch('sample.json')).json()
 state={db:{...empty(),categories},user:{name:'Game Master',role:'Superadmin'}}
 save()
 }
 if(!preview){
 const script=document.createElement('script')
 script.src='https://accounts.google.com/gsi/client';document.head.append(script)
 if(!state||Date.now()>state.expires)return login()
 if(navigator.onLine){await sync();if(!state)return}
 }
 home()
}
setInterval(()=>{
 if(preview||!state)return
 if(Date.now()>=state.expires){if(!main.querySelector('.logo')||main.querySelector('header'))login();return}
 if(state.change)sync()
},30000)
boot()

// Two bars per horizontal, four outer uprights, two center uprights and four diagonals.
function segmentWord(value){
 const strokes=['10 5H30','38 5H58','63 10V46','63 54V90','38 95H58','10 95H30','5 54V90','5 10V46',
 '10 50H30','38 50H58','34 10V45','34 55V90','12 14L29 43','56 14L39 43','39 57L56 86','29 57L12 86']
 const glyphs={
 A:'abcdghij',B:'abcdefjkl',C:'abefgh',D:'abcdefkl',E:'abefghij',F:'abghij',G:'abdefghj',
 H:'cdghij',I:'abefkl',J:'cdefg',K:'ghino',L:'efgh',M:'cdghmn',N:'cdghmo',O:'abcdefgh',
 P:'abcghij',Q:'abcdefgho',R:'abcghijo',S:'abdefhij',T:'abkl',U:'cdefgh',V:'ghnp',
 W:'cdghop',X:'mnop',Y:'mnl',Z:'abefnp',
 0:'abcdefghnp',1:'cd',2:'abcefgij',3:'abcdefij',4:'cdhij',5:'abdefhij',6:'abdefghij',
 7:'abcd',8:'abcdefghij',9:'abcdefhij','-':'ij','/':'np',"'":'k','+':'ijkl'
 }
 const text=value.toUpperCase()
 return Array.from(text,ch=>{
  const mask=glyphs[ch.normalize('NFD')[0]]
  if(!mask)return esc(ch)
  const bars=strokes.map((line,i)=>mask.includes('abcdefghijklmnop'[i])?'M'+line:'').join('')
  const accent=ch==='Ñ'?'M17 -5Q25 -12 34 -6T51 -7':''
  return '<svg role="img" aria-label="'+esc(ch)+'" viewBox="0 -12 68 114"><path d="'+bars+accent+'"/></svg>'
 }).join('')
}
