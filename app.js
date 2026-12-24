const decks = [
 ['Halo-halo','🎲','#ffe292',''],
 ['Pagkain','🍜','#ffb2a9','Adobo|Sinigang|Lechon|Lumpia|Pancit|Buko pie|Taho|Balut|Turon|Bibingka|Kare-kare|Sisig|Pandesal|Halo-halo|Champorado|Bangus|Mango float|Suman|Puto|Spaghetti|Keso de bola|Tinola|Tocino|Isaw|Chicharon|Sorbetes|Longganisa|Ube|Biko|Kwek-kwek'],
 ['Hayop','🐶','#9de5c7','Aso|Pusa|Kalabaw|Tuko|Butiki|Agila|Manok|Baboy|Baka|Pagong|Unggoy|Pating|Ahas|Ipis|Lamok|Kambing|Gagamba|Bubuyog|Palaka|Kabayo|Itik|Kuneho|Elepante|Alimango|Hipon|Pusit|Paniki|Langgam|Bulate|Buwaya'],
 ['Bagay','🎒','#a6d8ff','Payong|Tsinelas|Jeepney|Tabo|Walis|Electric fan|Suklay|Kutsara|Kaldero|Panyo|Telepono|Salamin|Mikropono|Parol|Regalo|Alkansya|Unan|Kumot|Plantsa|Sabon|Tricycle|Gitara|Basketball|Kandila|Sinturon|Pinto|Gunting|Lapis|Silya|Orasan'],
 ['Lugar','🏝️','#ffdf83','Palengke|Simbahan|Paaralan|Ospital|Botika|Baguio|Boracay|Cebu|Manila|Tagaytay|Bahay|Kusina|Banyo|Opisina|Sinehan|Palawan|Luneta|Jollibee|Silid-aklatan|Dagat|Bundok|Parke|Bangko|Mayon|Bohol|Davao|Japan|Canada|Paliparan|Sari-sari store'],
 ['Tao','🧑‍🚀','#d7bfff','Doktor|Guro|Pulis|Bumbero|Nars|Tindera|Barbero|Kusinero|Piloto|Abogado|Karpintero|Magsasaka|Mangingisda|Dentista|Sundalo|Nanay|Tatay|Lola|Ninong|Santa Claus|Jose Rizal|Andres Bonifacio|Manny Pacquiao|Artista|Mang-aawit|Pari|Kapitan|Pangulo|Kartero|Drayber']
]
const main=document.querySelector('main'), rounds=[]
let selected=0, seconds=60, custom=[], bag=[], timer, end, remaining, hits, passed, wake
function show(html,cls=''){
 main.className=cls
 main.innerHTML=html
}
function home(){
 show(`<header><button onclick="help()">ⓘ How to play</button><button onclick="scores()">🏆 Scores</button></header>
 <div class="logo"><h1><span>PINOY</span>HENYO</h1></div>
 <section><header style="margin-bottom:12px"><h3 style="margin:0">Choose a category</h3><button style="padding:5px 10px" onclick="edit()">＋ Custom</button></header>
 <div class="grid">${decks.map(([name,emoji,color],i)=>`<button style="--bg:${color}" aria-pressed="${selected===i}" onclick="choose(${i})"><i>${emoji}</i>${name}</button>`).join('')}</div></section>
 <section><h3>Round time</h3><div class="row">${[30,60,90,120].map(n=>`<button aria-pressed="${seconds===n}" onclick="seconds=${n};home()">${n}s</button>`).join('')}</div></section>
 <button class="primary" onclick="start()">Start round &nbsp; ▶</button>`)
}
function choose(i){if(i!==selected) bag=[]; selected=i; home()}
const back='<button onclick="home()">← Back to setup</button>'
function help(){
 show(`<h2>How to play</h2><p>1. Choose a category and time. Tap Start round and hold the phone against your forehead, screen facing your partner.</p><p>2. Ask questions like “Hayop ba ako?” Your partner can only say <b>Oo, Hindi, or Pwede.</b></p><p>3. Your partner taps Correct for one point or Pass to skip. Guess as many as you can before time runs out!</p><p>Swap players each round. Scores and custom words last until you reload or close the app.</p>${back}`)
}
function edit(){
 show(`<h2>Custom words</h2><p>Enter one word or phrase per line. These stay in this session only.</p><textarea aria-label="Custom words" rows="8" placeholder="Noche Buena&#10;Monito Monita"></textarea><button class="primary" onclick="save()">Use these words</button>${back}`)
 main.querySelector('textarea').value=custom.join('\n')
}
function save(){
 const field=main.querySelector('textarea')
 const words=[...new Set(field.value.split('\n').map(w=>w.trim()).filter(Boolean))]
 if(!words.length){field.focus();return}
 custom=words; decks[6]=['Custom','⭐','#ffcce2']; bag=[]; choose(6)
}
function scores(){
 show(`<h2>Round scores</h2>${rounds.length?rounds.map((r,i)=>`<p>#${i+1} · ${r.name} · ${r.time}s <br>${r.hits} correct · ${r.passed} passed</p>`).reverse().join(''):'<p>Play your first round to see scores here.</p>'}${back}`)
}
function start(){
 hits=passed=0
 remaining=seconds*1000
 countdown()
}
function countdown(){
 show('<h2>Phone to forehead!</h2><div class="word">3</div><button onclick="clearInterval(timer);home()">Cancel round</button>','center')
 const until=Date.now()+3000
 timer=setInterval(()=>{
 const n=Math.ceil((until-Date.now())/1000)
 if(n>0) main.querySelector('.word').textContent=n
 else {clearInterval(timer);play()}
 },80)
}
function draw(){
 if(!bag.length){
 bag=selected===6?[...custom]:selected?decks[selected][3].split('|'):decks.slice(1,6).flatMap(d=>d[3].split('|'))
 for(let i=bag.length-1;i>0;i--){
 const j=Math.floor(Math.random()*(i+1))
 ;[bag[i],bag[j]]=[bag[j],bag[i]]
 }
 }
 const el=main.querySelector('.word')
 el.textContent=bag.at(-1)
 el.style.overflowWrap='normal'; el.style.fontSize=''
 while((el.scrollWidth>innerWidth-44 || el.offsetHeight>Math.max(90,innerHeight-210) || el.offsetWidth>innerWidth-44) && parseFloat(getComputedStyle(el).fontSize)>18)
 el.style.fontSize=parseFloat(getComputedStyle(el).fontSize)-3+'px'; el.style.overflowWrap='anywhere'
}
function play(){
 show(`<div class="row"><button onclick="pause()">Ⅱ Pause</button><output></output><b></b></div><div class="word"></div><div class="row"><button class="pass" onclick="next(false)">Pass ↷</button><button class="good" onclick="next(true)">✓ Correct</button></div>`,'play center')
 navigator.wakeLock?.request('screen').then(lock=>{if(main.classList.contains('play'))wake=lock;else lock.release()}).catch(()=>{})
 end=Date.now()+remaining
 draw(); tick(); timer=setInterval(tick,100)
}
function tick(){
 remaining=end-Date.now()
 if(remaining<=0)return finish()
 const clock=main.querySelector('output')
 clock.textContent=Math.ceil(remaining/1000)+'s'
 clock.style.color=remaining<=10000?'#b41639':''
 main.querySelector('b').textContent=hits+' pts'
}
function next(ok){
 if(Date.now()>=end)return finish()
 ok?hits++:passed++
 bag.pop();draw();tick()
}
function stop(){clearInterval(timer);wake?.release();wake=null}
function pause(){
 stop();remaining=end-Date.now()
 if(remaining<=0)return finish()
 show('<h2>Paused</h2><button class="primary" onclick="countdown()">Resume</button><button onclick="finish()">End round</button>','center')
}
function finish(){
 stop()
 const word=bag.pop()
 rounds.push({name:decks[selected][0],time:seconds,hits,passed})
 show(`<h2>${remaining<=0?"Time’s up!":"Round over"}</h2><div style="font-size:64px">🏆</div><h2>${hits} correct · ${passed} passed</h2><p>Last word<br><strong></strong></p><button class="primary" onclick="start()">Next round ▶</button><button onclick="scores()">View scores</button>${back}`,'center')
 main.querySelector('strong').textContent=word
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&main.classList.contains('play'))pause()})
window.onresize=()=>{if(main.classList.contains('play'))draw()}
home()
if('serviceWorker' in navigator && location.protocol!=='file:') navigator.serviceWorker.register('./sw.js')

