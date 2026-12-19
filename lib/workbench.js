// Demucs uses 7.8 s windows with 25% overlap. Crossfade only the shared samples.
async function isolate(input,targets){
 const size=343980,step=Math.floor(size*.75),overlap=size-step
 const count=Math.max(1,1+Math.ceil((input.length-size)/step))
 if(innerWidth<=1050)panel(false)
 const worker=new Worker('lib/split.js')
 const job=$('job'),meter=$('meter'),text=$('progressText')
 job.hidden=false;job.scrollIntoView({block:'nearest'});meter.value=0
 const started=Date.now()
 let stage='Cargando Demucs',timer
 const paint=()=>text.textContent=stage+' · '+fmt((Date.now()-started)/1000)
 paint();timer=setInterval(paint,1000)
 try{
 return await new Promise((resolve,reject)=>{
 let i=0,outputs=[]
 const fail=reason=>reject(new Error(reason))
 $('cancelJob').onclick=()=>fail('Separación cancelada. Se conserva la pista original.')
 worker.onerror=()=>fail('Demucs se detuvo. Cierra otras pestañas o prueba con un fragmento más corto.')
 worker.onmessage=({data})=>{
 try{
 if(data.error)return fail('Demucs · '+data.error)
 if(data.ready)outputs=targets.map(()=>ctx.createBuffer(2,input.length,R))
 else{
 const at=i*step
 data.result.forEach((channels,k)=>channels.forEach((d,c)=>{
 let dst=outputs[k].getChannelData(c)
 if(i)for(let j=0;j<Math.min(overlap,d.length);j++)d[j]=dst[at+j]+(d[j]-dst[at+j])*j/overlap
 dst.set(d,at)
 }))
 meter.value=++i/count
 if(i===count)return resolve(outputs)
 }
 stage='Separando · bloque '+(i+1)+' de '+count;paint()
 const at=i*step,end=Math.min(input.length,at+size)
 const left=input.getChannelData(0).slice(at,end),right=input.getChannelData(input.numberOfChannels-1).slice(at,end)
 worker.postMessage({left,right,targets},[left.buffer,right.buffer])
 }catch(e){reject(e)}
 }
 worker.postMessage({})
 })
 }finally{$('cancelJob').onclick=null;worker.terminate();clearInterval(timer);job.hidden=true}
}
async function separate(t,k){
 if(k===t.part)return
 let a=t.original
 if(k){
 const [out]=await isolate(a,[k===1?'vocals':keys[k]])
 if(k===1)for(let c=0;c<2;c++){
 const d=out.getChannelData(c),raw=a.getChannelData(Math.min(c,a.numberOfChannels-1))
 for(let i=0;i<d.length;i++)d[i]=raw[i]-d[i]
 }
 a=out
 }
 t.part=k;t.base=a;t.audio=shifted(a,t.pitch);msg(parts[k]+' · '+t.name)
}
function splitMenu(selected){
 if(busy)return
 if(!tracks.length)return $('add').click()
 modal('Separar en pistas','<p>Demucs creará cuatro pistas independientes de voz, bajo, batería y otros instrumentos. La original quedará silenciada. Puedes cancelar durante el proceso.</p><select class="url" aria-label="Canción para separar" id="source"></select><p id="estimate"></p><button id="splitNow" class="orange full">Separar en 4 pistas</button>')
 const select=$('source')
 tracks.forEach((t,i)=>select.add(new Option(t.name,i)))
 select.selectedIndex=Math.max(0,tracks.indexOf(selected))
 select.onchange=()=>{$('estimate').textContent='Duración '+fmt(tracks[select.selectedIndex].audio.duration)+' · El proceso puede tardar varios minutos.'}
 select.onchange()
 $('splitNow').onclick=()=>{
 const t=tracks[select.selectedIndex];$('modal').close()
 run(async()=>{
 stop()
 const results=await isolate(t.audio,keys.slice(2))
 const added=results.map((audio,i)=>({name:parts[i+2]+' / '+t.name,original:audio,audio,vol:t.vol,mute:false,voice:i===0,offset:t.offset,pitch:0,part:0,fx:t.fx,stem:i+2}))
 t.mute=true;tracks.splice(tracks.indexOf(t)+1,0,...added)
 msg('4 pistas listas · Original silenciada')
 })
 }
}
// Store each channel separately, outside the session catalogue.
const database=new Promise((resolve,reject)=>{
 const req=indexedDB.open('surco-studio',1)
 req.onupgradeneeded=()=>{for(const key of ['sessions','audio'])req.result.createObjectStore(key)}
 req.onsuccess=()=>resolve(req.result)
 req.onerror=()=>reject(req.error)
})
const readRequest=req=>new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})
const loadRecord=async(store,id)=>{let db=await database;return readRequest(db.transaction(store).objectStore(store).get(id))}
let sessionId=null,category=false,historyLines=[],saving=false
const uid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)
function conversation(line){
 if(line)historyLines.push(line)
 const box=$('conversation');box.replaceChildren()
 for(let item of historyLines){
 let p=document.createElement('p');p.textContent=item;box.append(p)
 }
 box.scrollTop=box.scrollHeight
}
const storedBuffers=new WeakMap()
async function persist(){
 if(saving||busy||!sessionId)return false
 saving=true
 $('store').disabled=true;msg('Guardando sesión…')
 try{
 const db=await database,old=await loadRecord('sessions',sessionId)
 const record={...projectInfo,id:sessionId,createdMode:creating,title:$('title').textContent.trim()||'Sin título',time:Date.now(),master:$('master').value,loop,historyLines,prompt:$('prompt').value,engine:$('engine').selectedIndex,tracks:[],demo}
 const buffers=new Map(),storage=[],used=[]
 function encode(a){
 if(buffers.has(a))return buffers.get(a)
 const id=storedBuffers.get(a)||sessionId+'/'+uid()
 const descriptor={id,length:a.length,channels:a.numberOfChannels}
 buffers.set(a,descriptor)
 for(let c=0;c<a.numberOfChannels;c++){const key=id+'/'+c;used.push(key);if(!old?.keys.includes(key))storage.push([key,new Blob([a.getChannelData(c)])])}
 return descriptor
 }
 for(let {audio,original,base,stems,...props} of tracks)record.tracks.push({...props,original:encode(original),base:base&&base!==original?encode(base):null})
 record.keys=used
 const tx=db.transaction(['sessions','audio'],'readwrite')
 const done=new Promise((ok,no)=>{tx.oncomplete=ok;tx.onabort=()=>no(tx.error)})
 const assets=tx.objectStore('audio')
 for(let key of old?.keys||[])if(!record.keys.includes(key))assets.delete(key)
 for(let [key,data] of storage)assets.put(data,key)
 tx.objectStore('sessions').put(record,sessionId)
 await done
 for(const [a,descriptor] of buffers)storedBuffers.set(a,descriptor.id)
 msg('Guardada en este navegador · '+new Date().toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'}))
 return true
 }catch(e){console.error(e);msg('No se pudo guardar. Comprueba el espacio disponible.');return false}
 finally{saving=false;$('store').disabled=false}
}
async function decode(desc){
 const a=ctx.createBuffer(desc.channels,desc.length,R)
 for(let i=0;i<desc.channels;i++){
 const blob=await loadRecord('audio',desc.id+'/'+i)
 a.copyToChannel(new Float32Array(await blob.arrayBuffer()),i)
 }
 storedBuffers.set(a,desc.id);return a
}
function panel(show){page.classList.toggle('ai-open',show);$('assistantToggle').setAttribute('aria-expanded',show)}
function openEditor(){paintFader(document.getElementById('master'))
 page.classList.add('editing');drawer(false);panel(creating&&innerWidth>1050);$('modal').close()
 $('modeName').textContent=creating?'Creación':'Mezcla'
 $('loop').classList.toggle('on',loop);render();window.scrollTo(0,0)
}
async function restore(record){
 if(busy||saving)return
 busy=true;$('catalogue').inert=true
 try{
 const next=[]
 for(const item of record.tracks){
 let original=await decode(item.original),base=item.base?await decode(item.base):original
 next.push({...item,original,base,audio:shifted(base,item.pitch)})
 }
 reset();projectInfo=infoFor(record);tracks=next;sessionId=record.id;demo=record.demo;mode(record.createdMode)
 $('title').textContent=record.title;$('master').value=record.master;loop=record.loop
 historyLines=record.historyLines;conversation();$('prompt').value=record.prompt;$('engine').selectedIndex=record.engine
 openEditor();msg('Sesión recuperada')
 }catch(e){$('catalogNote').textContent='No se pudo recuperar el audio de esta sesión.'}
 finally{busy=false;$('catalogue').inert=false}
}
async function library(v){
 if(busy||saving)return
 if(sessionId&&!await persist())return
 stop();drawer(false);panel(false);page.classList.remove('editing')
 if(category!==v)selectedFolder=null
 category=v;sessionId=null;reset();render()
 $('mix').classList.toggle('active',!v);$('create').classList.toggle('active',v)
 $('mixTab').classList.toggle('active',!v);$('createTab').classList.toggle('active',v)
 $('collection').textContent=v?'Creación':'Mezcla'
 $('catalogNote').textContent='Las sesiones se guardan en este navegador.'
 const list=$('sessions');list.replaceChildren()
 try{
 let db=await database
 await loadLibrary(v)
 }catch{$('catalogNote').textContent='Almacenamiento no disponible en este navegador.'}
}
async function newProject(v,sample=false){
 if(busy||saving)return
 if(sessionId&&!await persist())return
 busy=true
 let number
 try{number=await nextSerial(v)}catch{number=uid().toUpperCase()}finally{busy=false}
 projectInfo={number,genre:'',bpm:'',folder:''}
 if(selectedFolder&&view!=='all')projectInfo[view]=selectedFolder
 if(sample)projectInfo.bpm='96'
 reset();sessionId=uid();mode(v);category=v;loop=false;$('master').value=85
 historyLines=[];conversation()
 $('title').textContent=(v?'Creación':'Mezcla')+' '+serialLabel(number)
 if(sample){compose('sesion 96 bpm');demo=true}
 openEditor();await persist()
}


$('store').onclick=persist
$('split').onclick=()=>splitMenu()
$('assistantToggle').onclick=()=>panel(!page.classList.contains('ai-open'))
$('closeAI').onclick=()=>panel(false)
$('clear').onclick=()=>newProject(creating)
$('newSession').onclick=()=>newProject(category)
$('demo').onclick=()=>newProject(category,true)
$('modeName').onclick=()=>library(creating)
for(const id of ['mix','mixTab','create','createTab'])$(id).onclick=()=>library(id.startsWith('create'))
for(const id of ['menu','hamburger'])$(id).onclick=()=>drawer(true)
$('fold').onclick=$('shade').onclick=()=>drawer(false)
for(let [id,label] of Object.entries({menu:'Abrir menú',fold:'Cerrar menú',send:'Nueva sesión'}))$(id).setAttribute('aria-label',label)
for(let [a,b] of Object.entries({vocals:'voice',analysis:'tips',bounce:'export',drop:'add',import:'add',send:'newSession'}))$(a).onclick=()=>$(b).click()
for(let b of document.querySelectorAll('aside nav button'))b.addEventListener('click',()=>drawer(false))
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!e.target.closest('select,option')){drawer(false);if(!$('modal').open)panel(false)}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'&&sessionId){e.preventDefault();persist()}
})
function route(){
 const landing=location.hash!=='#estudio'
 drawer(false);$('modal').close();page.classList.toggle('landing',landing)
 if(landing)stop()
 else if(!sessionId)library(category)
 document.title=landing?'Surco · Estudio musical':'Sesiones · Surco'
 window.scrollTo(0,0)
}
window.onhashchange=route;route()





