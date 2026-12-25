const cacheName='henyo-v52'
const assets=['./assets/audio/correct.mp3','./assets/audio/expired.mp3','./','./index.html','./css/style.css','./js/config.js','./js/engine.js','./js/app.js','./assets/images/logo.png','./manifest.webmanifest','./assets/icons/icon.png']
if(['localhost','127.0.0.1'].includes(location.hostname))assets.push('./sample.json')
self.oninstall=e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(assets)).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(Promise.all(['henyo-v1','henyo-v2','henyo-v3','henyo-v4','henyo-v5','henyo-v6','henyo-v7','henyo-v8','henyo-v9','henyo-v10','henyo-v11','henyo-v12','henyo-v13','henyo-v14','henyo-v15','henyo-v16','henyo-v17','henyo-v18','henyo-v19','henyo-v20','henyo-v21','henyo-v22','henyo-v23','henyo-v24','henyo-v25','henyo-v26','henyo-v27','henyo-v28','henyo-v29','henyo-v30','henyo-v31','henyo-v32','henyo-v33','henyo-v34','henyo-v35','henyo-v36','henyo-v37','henyo-v38','henyo-v39','henyo-v40','henyo-v41','henyo-v42','henyo-v43','henyo-v44','henyo-v45','henyo-v46','henyo-v47','henyo-v48','henyo-v49','henyo-v50','henyo-v51'].map(name=>caches.delete(name))).then(()=>self.clients.claim()))
self.onfetch=e=>{
 const r=e.request
 if(r.method!=='GET'||!r.url.startsWith(self.registration.scope))return
 e.respondWith(fetch(r).then(async res=>{
 if(res.ok&&assets.some(a=>new URL(a,self.registration.scope).href===r.url))await (await caches.open(cacheName)).put(r,res.clone())
 return res
 }).catch(async()=> (await caches.open(cacheName)).match(r,{ignoreSearch:true})))
}
