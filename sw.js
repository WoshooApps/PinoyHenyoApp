const cacheName='henyo-v1'
self.oninstall=e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(['./','./index.html','./app.js','./manifest.webmanifest','./icon.png'])))
self.onactivate=e=>e.waitUntil(self.clients.claim())
self.onfetch=e=>{
 if(e.request.method==='GET' && e.request.url.startsWith(self.registration.scope))
 e.respondWith(caches.open(cacheName).then(async c=>{
 try{
 const res=await fetch(e.request)
 if(res.ok)await c.put(e.request,res.clone())
 return res
 }catch{return await c.match(e.request,{ignoreSearch:true})||Response.error()}
 }))
}
