const $=id=>document.getElementById(id),R=44100,ctx=new AudioContext({sampleRate:R}),icon=n=>'<i data-lucide="'+n+'"></i>',icons=()=>lucide.createIcons(),msg=s=>$('status').textContent=s
const colors=['#ff815e','#74d9bd','#baa0ff','#ffc467','#82c7ff'],parts=['Todo','Instrumental','Voces','Bajo','Batería','Otros'],keys=['','','vocals','bass','drums','other']
let tracks=[],demo=true,creating=false,serial=1,pos=0,start=null,nodes=[],bus,loop=false,busy=false
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),duration=()=>Math.max(.01,...tracks.map(t=>t.offset+t.audio.duration)),fmt=x=>[Math.floor(x/60),Math.floor(x%60)].map(n=>String(n).padStart(2,'0')).join(':')
function track(name,a,voice=false){tracks.push({name,original:a,audio:a,vol:80,mute:false,voice,offset:0,pitch:0,part:0,fx:voice})}
function compose(text,ref){
 const bpm=clamp(+(text.match(/(\d+)\s*bpm/i)?.[1]||(/house|techno/.test(text)?124:/lofi|lo-fi/.test(text)?78:96)),55,180),beat=60/bpm,N=Math.round(R*beat*32)
 if(!projectInfo.bpm)projectInfo.bpm=String(bpm)
 let seed=Array.from(text).reduce((a,c)=>a*31+c.charCodeAt(0)|0,9),rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const buffers=Array.from({length:3},()=>ctx.createBuffer(1,N,R)),[drums,chords,bass]=buffers.map(b=>b.getChannelData(0)),S=Math.sin,T=Math.PI*2
 const note=(a,time,len,f,type,v)=>{let k=Math.round(time*beat*R)
 for(let i=0;i<len*R&&k+i<N;i++){let t=i/R,x=T*f*t
 a[k+i]+=v*Math.min(1,(len-t)*60,t*500)*(type===0?S(x+24*(1-Math.exp(-36*t)))*Math.exp(-10*t):type===1?(rand()-.5)*Math.exp(-30*t):type===2?(S(x)+.23*S(2*x))*Math.exp(-2*t):(S(x+.6*S(x*2))+.28*S(x*1.003))*Math.exp(-3*t))}}
 let root=ref?keyOf(ref):Math.floor(rand()*7),house=/house|techno/.test(text)
 for(let j=0;j<32;j++){
 if(house||[0,2].includes(j%4))note(drums,j,.38,48,0,.8)
 if(j%2)note(drums,j,.2,0,1,.77)
 for(let h of [.0,.5,.75])note(drums,j+h,.07,0,1,h===.5?.28:.12)
 let c=Math.floor(j/4)%4,f=55*2**((root+[0,-4,3,-2][c])/12)
 if(j%4!==3)note(bass,j+(house?.5:0),beat*.84,f,2,.42)
 if(j%4===3)note(bass,j+.5,beat*.48,f*1.5,2,.35)
 let notes=[0,c===0?3:4,7,10]
 if(j%2===0)for(let n of notes)note(chords,j,beat*1.99,4*f*2**(n/12),3,.095)
 if(rand()>.26)note(chords,j+.5,.5,8*f*2**(notes[Math.floor(rand()*4)]/12),3,.15)
 }
 ;['Ritmo','Teclas','Bajo'].forEach((n,i)=>{if(!(i===2&&/sin bajo/.test(text)||!i&&/sin bateria/.test(text)))track(n+' · '+bpm,buffers[i])})
}
function keyOf(a){
 let scores=Array(12).fill(0),d=a.getChannelData(0)
 for(let k=0;k<36;k++){let c=2*Math.cos(2*Math.PI*55*2**(k/12)/R)
 for(let j=0;j<12;j++){let x=0,y=0,i=Math.floor(j*d.length/12)
 for(let l=0;l<8192&&i<d.length;l++,i++){let z=d[i]+c*x-y;y=x;x=z}
 scores[k%12]+=Math.sqrt(Math.abs(x*x+y*y-c*x*y))}}
 return scores.indexOf(Math.max(...scores))
}
function shifted(a,n){
 if(!n)return a
 let b=ctx.createBuffer(a.numberOfChannels,a.length,R),ratio=2**(n/12)
 for(let c=0;c<a.numberOfChannels;c++){let d=a.getChannelData(c),o=b.getChannelData(c)
 for(let i=0;i<o.length;i+=1024)for(let j=0;j<2048&&i+j<o.length;j++){
 let p=i+j*ratio,k=Math.floor(p);if(k+1<d.length)o[i+j]+=(d[k]+(d[k+1]-d[k])*(p-k))*(.5-.5*Math.cos(Math.PI*j/1024))
 }}return b
}
function graph(c,p){
 let master=c.createGain(),lim=c.createDynamicsCompressor()
 master.gain.value=$('master').value/100;lim.threshold.value=-6;lim.ratio.value=12;lim.knee.value=5;master.connect(lim).connect(c.destination)
 let list=[]
 for(let t of tracks){
 let s=c.createBufferSource(),g=c.createGain();s.buffer=t.audio;g.gain.value=t.mute?0:t.vol/100
 if(t.fx){let hp=c.createBiquadFilter(),comp=c.createDynamicsCompressor();hp.type='highpass';hp.frequency.value=95;comp.threshold.value=-20;comp.ratio.value=3;s.connect(hp).connect(comp).connect(g)}else s.connect(g)
 g.connect(master);if(p-t.offset<t.audio.duration)s.start(c.currentTime+Math.max(0,t.offset-p),Math.max(0,p-t.offset))
 list.push({s,g})
 }return [list,master]
}
function stop(){if(start!==null){pos=clamp(ctx.currentTime-start,0,duration());nodes.forEach(n=>{try{n.s.stop()}catch{}});nodes=[];start=null}playIcon()}
function play(){if(!tracks.length)return msg('Importa una pista para empezar.');ctx.resume();if(pos>=duration())pos=0;start=ctx.currentTime-pos;[nodes,bus]=graph(ctx,pos);playIcon()}
function playIcon(){$('play').innerHTML=icon(start===null?'play':'pause');icons()}
function seek(x){let run=start!==null;stop();pos=x;if(run)play()}
$('play').onclick=()=>start===null?play():stop()
$('home').onclick=()=>seek(0)
$('loop').onclick=()=>$('loop').classList.toggle('on',loop=!loop)
$('master').oninput=e=>{if(bus)bus.gain.value=e.target.value/100}
let lastTime=''
function tick(){
 if(start!==null){pos=ctx.currentTime-start;if(pos>=duration()){stop();pos=0;if(loop)play()}}
 const current=fmt(pos)+' <span>/ '+fmt(duration())+'</span>';if(current!==lastTime){lastTime=current;$('time').innerHTML=current}
 let r=document.querySelector('.ruler');if(r)$('cursor').style.left=(r.offsetLeft+r.offsetWidth*pos/duration())+'px'
 requestAnimationFrame(tick)
}
function wave(c,t){
 let w=c.width=1600,h=c.height=160,g=c.getContext('2d'),d=t.audio.getChannelData(0),scale=d.length/w,peaks=[],max=.001
 for(let x=0;x<w;x+=4){let v=0;for(let i=Math.floor(x*scale);i<(x+4)*scale;i+=Math.max(1,Math.floor(scale/80)))v=Math.max(v,Math.abs(d[i]||0));peaks.push(v);max=Math.max(max,v)}
 g.fillStyle=getComputedStyle(c).getPropertyValue('--c')
 peaks.forEach((v,i)=>{let y=1+74*(v/max)**.68;g.fillRect(i*4,80-y,3,2*y)})
}
function render(){
 $('empty').hidden=!!tracks.length;let el=$('tracks'),D=duration();pos=Math.min(pos,D)
 el.innerHTML='<div class="row"><div class="count">'+tracks.length+' PISTAS</div><div class="ruler">'+Array.from({length:9},(_,i)=>'<span>'+fmt(i*D/8)+'</span>').join('')+'</div></div><div id="cursor"></div>'
 tracks.forEach((t,i)=>{
 let r=document.createElement('div');r.className='row';r.style.setProperty('--c',colors[i%colors.length])
 r.innerHTML='<div class="info"><div class="name"><div class="dot"></div><span></span><button aria-label="Editar pista">'+icon('ellipsis')+'</button></div><div class="tools"><select aria-label="Separar con Demucs">'+parts.map(x=>'<option>'+x+'</option>').join('')+'</select><button aria-label="Silenciar">'+icon(t.mute?'volume-x':'volume-2')+'</button><input aria-label="Nivel de pista" type="range" max="150" value="'+t.vol+'"></div></div><div class="wave"><canvas></canvas></div>'
 el.append(r);let q=s=>r.querySelector(s)
 q('span').textContent=t.name
 q('.tools button').setAttribute('aria-pressed',String(t.mute))
 q('.tools button').setAttribute('aria-label',t.mute?'Activar sonido':'Silenciar')
 q('select').title='Parte de la pista · '+t.name;q('select').selectedIndex=t.part;q('select').onchange=e=>run(async()=>{stop();await separate(t,e.target.selectedIndex)})
 paintFader(q('input'));q('input').oninput=e=>{t.vol=+e.target.value;if(nodes[i]&&!t.mute)nodes[i].g.gain.value=t.vol/100}
 q('.tools button').onclick=()=>{t.mute=!t.mute;if(nodes[i])nodes[i].g.gain.value=t.mute?0:t.vol/100;render()}
 q('.name button').onclick=()=>editTrack(t)
 let c=q('canvas');c.style.width=t.audio.duration/D*100+'%';c.style.left=t.offset/D*100+'%';c.style.opacity=t.mute?.25:1;wave(c,t)
 })
 el.querySelectorAll('.wave,.ruler').forEach(r=>r.onclick=e=>seek(D*(e.clientX-r.getBoundingClientRect().left)/r.offsetWidth));icons()
}
async function run(fn){
 if(busy||saving)return;busy=true;$('studio').inert=document.querySelector('.assistant').inert=true
 try{await fn()}catch(e){console.error(e);msg(e.message)}finally{busy=false;$('studio').inert=document.querySelector('.assistant').inert=false;render()}
}
function modal(title,html){$('subject').textContent=title;$('body').innerHTML=html;$('modal').showModal()}
function editTrack(t){
 modal(t.name,'<label>Inicio en segundos<input id="offset" type="number" min="0" max="600" step=".1" value="'+t.offset+'"></label><label>Semitonos<input type="number" min="-12" max="12" id="pitch" value="'+t.pitch+'"></label><label>Filtro y compresión vocal<input type="checkbox" id="fx" '+(t.fx?'checked':'')+'></label><button id="match" class="line">Estimar tono con otra pista</button><button id="save" class="dark">Aplicar cambios</button><button id="remove">Eliminar pista</button>')
 $('body').insertAdjacentHTML('beforeend','<button class="line" id="splitThis">Separar en pistas</button>');$('splitThis').onclick=()=>splitMenu(t)
 $('match').onclick=()=>{let ref=tracks.find(x=>x!==t&&!x.mute&&!/ritmo/i.test(x.name));if(!ref)return $('match').textContent='Falta una referencia activa'
 $('pitch').value=(keyOf(ref.audio)-keyOf(t.base||t.original)+18)%12-6;$('match').textContent='Referencia · '+ref.name}
 $('save').onclick=()=>{stop();t.offset=clamp(+$('offset').value,0,600);t.pitch=clamp(+$('pitch').value,-12,12);t.fx=$('fx').checked;t.audio=shifted(t.base||t.original,t.pitch);$('modal').close();render()}
 $('remove').onclick=()=>{stop();tracks.splice(tracks.indexOf(t),1);$('modal').close();render()}
}
let vocal=false
function choose(v){if(busy)return;vocal=v;$('files').click()}
$('add').onclick=()=>choose(false);$('voice').onclick=()=>choose(true)
$('files').onchange=e=>{let files=[...e.target.files];e.target.value='';importFiles(files,vocal)}
function reset(){stop();tracks=[];demo=false;pos=0}
function importFiles(files,v){run(async()=>{
 stop();for(let f of files){msg('Leyendo '+f.name);let a=await ctx.decodeAudioData(await f.arrayBuffer());if(demo&&!v){let voices=tracks.filter(t=>t.voice);reset();tracks=voices};track(f.name,a,v);msg(v?'Voz con filtro y compresor · Ajusta el tono en los tres puntos.':'Audio importado · '+tracks.length+' pistas')}
})}
window.ondragover=e=>e.preventDefault();window.ondrop=e=>{e.preventDefault();if(!document.body.classList.contains('editing')||document.body.classList.contains('landing'))return;importFiles([...e.dataTransfer.files],false)}
$('edit').onclick=()=>{$('title').focus();getSelection().selectAllChildren($('title'))}
$('title').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.target.blur()}}
$('title').onblur=e=>e.target.textContent=e.target.textContent.trim().slice(0,55)||'Mi sesión'
function stats(a){let d=a.getChannelData(0),sum=0,peak=0;for(let i=0;i<d.length;i+=4){sum+=d[i]*d[i];peak=Math.max(peak,Math.abs(d[i]))}return {rms:Math.sqrt(sum*4/d.length),peak}}
$('tips').onclick=()=>run(async()=>{
 if(!tracks.length)return msg('Añade audio primero.')
 let a=await renderAudio(),{rms,peak}=stats(a),db=v=>(20*Math.log10(v||.000001)).toFixed(1)
 modal('Análisis de la mezcla','Pico estimado de canal izquierdo · '+db(peak)+' dBFS<br>Nivel RMS · '+db(rms)+' dBFS<p>'+(peak>.94?'Baja el volumen general para dejar margen.':rms<.06?'Se oye bajo. Revisa los silencios y sube el nivel gradualmente.':'Hay margen en el pico. Compara los niveles con auriculares.')+'</p>'+(tracks.filter(t=>!t.mute).length>3?'Silencia las pistas una a una para detectar sonidos que se tapan.':''))
})
function mode(v){
 creating=v;$('mix').classList.toggle('active',!v);$('create').classList.toggle('active',v)
 $('label').textContent=v?'Crear instrumental':'Mezcla automática'
 $('engine').innerHTML=v?'<option>Secuenciador</option><option>ACE-Step · IA</option>':'<option>Reglas locales</option><option>Ollama · IA</option>'
 $('prompt').value='';$('prompt').placeholder=v?'Ej. House a 120 BPM sin bajo…':'Ej. Sube el bajo y suaviza la batería…'
 $('apply').innerHTML=(v?'Crear base':'Mezclar')+icon('arrow-up-right')
 $('chips').replaceChildren()
 for(let text of v?['Lo-fi a 80 BPM','House a 124 BPM','Sin batería a 95 BPM']:['Equilibrar niveles','Resaltar voz','Más graves','Una tras otra']){
 let b=document.createElement('button');b.textContent=text;b.onclick=()=>$('prompt').value=text;$('chips').append(b)}
 icons()
}
$('mix').onclick=()=>mode(false);$('create').onclick=()=>mode(true)
async function request(path,data){
 let form=data instanceof FormData,r=await fetch('/ai/'+path,{method:'POST',headers:{'X-Surco':'1',...form?{}:{'Content-Type':'application/json'}},body:form?data:JSON.stringify(data)})
 if(!r.ok)throw Error('Motor no disponible. Revisa la guía y el servidor local de IA.')
 return r
}
async function generate(text){
 let ref=!demo&&tracks.find(t=>!t.mute&&!t.voice),data=new FormData()
 for(let [k,v] of Object.entries({prompt:text,instrumental:true,audio_duration:30,thinking:false,audio_format:'wav'}))data.append(k,v)
 if(ref)data.append('reference_audio',wav(ref.audio),'ref.wav')
 let job=(await (await request('release_task',data)).json()).data?.task_id
 if(!job)throw Error('ACE-Step no aceptó la solicitud.')
 for(let i=0;i<300;i++){
 await new Promise(ok=>setTimeout(ok,3000))
 let item=(await (await request('query_result',{task_id_list:[job]})).json()).data?.[0]
 if(item?.status===2)break
 if(item?.status===1){
 let file=JSON.parse(item.result)[0].file,url=new URL(file,location.href)
 let r=await request('v1/audio'+(url.search||'?path='+encodeURIComponent(file)),{})
 return ctx.decodeAudioData(await r.arrayBuffer())
 }}
 throw Error('ACE-Step no devolvió audio.')
}
const simplify=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
$('apply').onclick=async()=>{if(busy||saving)return;const input=$('prompt').value.trim();conversation(input||'Equilibrar niveles');await run(async()=>{
 stop();let text=simplify($('prompt').value),ai=$('engine').selectedIndex
 if(creating){
 if(!text)return msg('Describe una instrumental.')
 msg('Creando instrumental…')
 let a=ai?await generate(text):null,ref=!demo&&tracks.find(t=>!t.mute&&!t.voice)
 if(demo){let voices=tracks.filter(t=>t.voice);reset();tracks=voices}
 if(a)track('ACE-Step',a);else compose(text,ref?.audio)
 pos=0;return msg(a?'Instrumental generada con ACE-Step.':'Base de 8 compases · Secuenciador'+(ref?' · Tono estimado de '+ref.name:''))
 }
 if(!tracks.length)return msg('Importa una canción primero.')
 if(ai){
 msg('Consultando a Ollama…')
 let r=await request('plan',{model:'qwen2.5:3b',stream:false,format:'json',prompt:'Devuelve solo JSON {"pistas":[{"nivel":80,"inicio":0,"parte":0}]} para cada pista en orden. Nivel 0 a 150, inicio en segundos, parte índice desde 0 de '+parts.join(', ')+'. Conserva lo no solicitado. '+JSON.stringify(tracks.map(t=>[t.name,t.vol,t.offset,t.part,t.audio.duration]))+' Pedido: '+text})
 let plan=JSON.parse((await r.json()).response).pistas
 if(!Array.isArray(plan)||plan.length!==tracks.length)throw Error('Plan inválido. Prueba otra instrucción.')
 for(let [i,t] of tracks.entries()){let p=plan[i];if(Number.isInteger(p.parte)&&parts[p.parte]&&p.parte!==t.part)await separate(t,p.parte);if(Number.isFinite(p.nivel))t.vol=clamp(p.nivel,0,150);if(Number.isFinite(p.inicio))t.offset=clamp(p.inicio,0,600)}
 }else{
 let end=0,hit=false
 for(let [i,t] of tracks.entries()){
 let id=simplify(t.name+' '+parts[t.part]+(t.voice?' voz':'')),v=t.vol
 if(!text||/equilibr|normaliz/.test(text)){v=clamp(Math.round(9/(stats(t.audio).rms||1)/Math.sqrt(tracks.length)),5,150);hit=true}
 if(/una tras otra|en cadena/.test(text)){t.offset=end;end+=t.audio.duration;hit=true}
 if(/superpon/.test(text)){t.offset=0;hit=true}
 for(let s of text.split(/ y |,|\n/)){
 if(s.includes('pista '+(i+1))||[/bajo|grave/,/voz|voces/,/bateria|ritmo/,/tecla|melodia|otros/].some(re=>re.test(s)&&re.test(id))){
 hit=true;v=/silencia|quita/.test(s)?0:/suaviza|reduce|menos|bajar? (la|el|pista)/.test(s)?v-20:v+20
 }}
 t.vol=clamp(v,0,150)
 }
 if(!hit)return msg('No encontré esa pista o instrucción. Prueba «sube pista 1» o selecciona una parte.')
 }
 pos=0;msg('Mezcla aplicada · '+$('engine').value)
});conversation('Surco / '+$('status').textContent)}


async function renderAudio(){let c=new OfflineAudioContext(2,Math.ceil(duration()*R),R);graph(c,0);return c.startRendering()}
const pcm=x=>Math.round(clamp(x,-1,1)*32767)
function wav(a){
 let b=new ArrayBuffer(44+a.length*4),d=new DataView(b),str=(p,s)=>[...s].forEach((x,i)=>d.setUint8(p+i,x.charCodeAt(0))),u=(i,v)=>d.setUint32(i,v,true)
 str(0,'RIFF');u(4,b.byteLength-8);str(8,'WAVEfmt ');u(16,16);u(20,131073);u(24,R);u(28,R*4);u(32,1048580);str(36,'data');u(40,b.byteLength-44)
 for(let j=0;j<2;j++){let v=a.getChannelData(Math.min(j,a.numberOfChannels-1));for(let i=0;i<v.length;i++)d.setInt16(44+4*i+2*j,pcm(v[i]),true)}
 return new Blob([b],{type:'audio/wav'})
}
async function mp3(a,progress=msg){
 let e=new lamejs.Mp3Encoder(2,R,192),chunks=[]
 for(let i=0;i<a.length;i+=1152){let block=j=>Int16Array.from(a.getChannelData(Math.min(j,a.numberOfChannels-1)).subarray(i,i+1152),pcm)
 chunks.push(e.encodeBuffer(block(0),block(1)))
 if(i%230400===0){progress('Comprimiendo · '+Math.floor(100*i/a.length)+' %');await new Promise(ok=>setTimeout(ok,1))}}
 chunks.push(e.flush());return new Blob(chunks,{type:'audio/mpeg'})
}
$('export').onclick=()=>{
 if(!tracks.length||busy)return msg('Necesitas pistas disponibles.')
 modal('Exportar mezcla','Estéreo · 44,1 kHz · '+fmt(duration())+'<button class="dark" id="mp3">MP3 · 192 kbps</button><button class="line" id="wav">WAV · 16 bits</button>')
 for(let ext of ['mp3','wav'])$(ext).onclick=()=>run(async()=>{
 $('modal').close();msg('Procesando audio…')
 let a=await renderAudio(),link=document.createElement('a')
 link.href=URL.createObjectURL(ext==='wav'?wav(a):await mp3(a));link.download=$('title').textContent+'.'+ext;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000);msg('Archivo preparado · '+link.download)
 })
}
$('help').onclick=()=>modal('Guía de Surco','<p>Al importar canciones se sustituye la demo. Añadir voz conserva la base. Pulsa Guardar antes de recargar. Recupera la sesión desde Mezcla o Creación.</p><p>En Todo elige una parte para ejecutar Demucs. Otros agrupa melodías y acompañamiento. Puede tardar varios minutos. Usa los tres puntos para ajustar el inicio y el tono.</p><p>Las reglas entienden órdenes como «sube pista 2» o «una tras otra». El secuenciador usa BPM, patrones y el tono de la primera pista activa.</p><p>La IA opcional requiere Ollama con qwen2.5:3b o ACE-Step 1.5 en el ordenador. Consulta LEEME.</p>')
window.onkeydown=e=>{if(document.body.classList.contains('editing')&&!document.body.classList.contains('landing')&&e.code==='Space'&&document.activeElement===document.body&&!$('modal').open&&!busy){e.preventDefault();$('play').click()}}
mode(false);render();playIcon();tick();
const page=document.body,compact=matchMedia('(max-width:1000px)')
function getPref(key,def){try{return JSON.parse(localStorage.getItem('surco-'+key))??def}catch{return def}}
function putPref(key,value){try{localStorage.setItem('surco-'+key,JSON.stringify(value));return true}catch{return false}}
function theme(dark){
 page.classList.toggle('night',dark)
 document.querySelectorAll('.theme').forEach((el,i)=>{
 const text=dark?'Modo claro':'Modo oscuro'
 el.innerHTML=icon(dark?'sun':'moon')+(i?text:'')
 el.title=text;el.setAttribute('aria-label',text)
 el.onclick=()=>{putPref('dark',!dark);theme(!dark)}
 })
 icons()
}
theme(getPref('dark',false))
function drawer(show){$('hamburger').setAttribute('aria-expanded',show);page.classList.toggle('drawer',show);$('menu').setAttribute('aria-expanded',show)}
function parseLink(raw){
 let u
 try{u=new URL(raw.trim())}catch{return null}
 if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.port)return null
 let h=u.hostname.replace(/^(www|m|music)\./,''),p=u.pathname.split('/').filter(Boolean)
 if(['youtube.com','youtu.be','youtube-nocookie.com'].includes(h)){
 const id=h==='youtu.be'?p[0]:p[0]==='watch'?u.searchParams.get('v'):['shorts','live','embed'].includes(p[0])?p[1]:''
 if(/^[\w-]{11}$/.test(id))return {name:'YouTube',url:'https://www.youtube.com/watch?v='+id,src:'https://www.youtube-nocookie.com/embed/'+id}
 }
 if(h==='open.spotify.com'){
 if(/^intl-/.test(p[0]))p.shift()
 if(p[0]==='embed')p.shift()
 if(['track','album','playlist','artist','episode','show'].includes(p[0])&&/^[a-zA-Z0-9]{22}$/.test(p[1])){
 const path=p[0]+'/'+p[1];return {name:'Spotify',url:'https://open.spotify.com/'+path,src:'https://open.spotify.com/embed/'+path}
 }}
 if(h==='soundcloud.com'&&p.length>=2){
 let url='https://soundcloud.com/'+p.join('/')
 return {name:'SoundCloud',url,src:'https://w.soundcloud.com/player/?color=%23ff582c&auto_play=false&url='+encodeURIComponent(url)}
 }
 if(['on.soundcloud.com','spotify.link','spotify.app.link'].includes(h)&&p.length)return {name:h.includes('spotify')?'Spotify':'SoundCloud',url:u.href}
 return null
}
function watchYouTube(frame,row,r){
 const caption=document.createElement('p'),external=document.createElement('a')
 external.href=r.url;external.target='_blank';external.rel='noopener';external.textContent='Abrir en YouTube ↗'
 const hint=document.createElement('span')
 caption.append(hint,external);row.append(caption)
 const host=new URL(r.src).origin
 let ready=false,attempts=0
 const receive=e=>{
 if(e.origin!==host||e.source!==frame.contentWindow)return
 let m;try{m=JSON.parse(e.data)}catch{return}
 if(m.event==='onReady'||m.event==='initialDelivery'){
 ready=true;hint.textContent='Si no empieza, pulsa ▶ en el vídeo. '
 for(let event of ['onError','onStateChange'])frame.contentWindow.postMessage(JSON.stringify({event:'command',func:'addEventListener',args:[event]}),host)
 }
 if(m.event==='onStateChange'&&m.info===1)hint.textContent=''
 if(m.event==='onError')hint.textContent='YouTube no permite reproducir aquí este vídeo ('+m.info+'). '
 }
 window.addEventListener('message',receive)
 const timer=setInterval(()=>{
 if(!frame.isConnected){clearInterval(timer);window.removeEventListener('message',receive);caption.remove();return}
 if(!ready&&++attempts<=24)frame.contentWindow.postMessage(JSON.stringify({event:'listening',id:1}),host)
 if(!ready&&attempts===24)hint.textContent='El reproductor tarda en responder. '
 },450)
}
function downloadYoutube(r,library){
 const id=new URL(r.url).searchParams.get('v')
 stop()
 modal('Descargar audio','<p>Usa vídeos propios o con permiso de descarga. Solo vídeos públicos de hasta 30 minutos y 80 MB de audio de origen.</p><label>Formato<select id="codec"><option value="mp3">MP3 · 192 kbps</option><option value="wav">WAV · 16 bits</option></select></label><p id="result" role="status"></p><button class="full orange" id="convert">Descargar e importar</button><button id="back" class="full line">Volver</button>')
 const convert=$('convert'),back=$('back'),result=$('result'),format=$('codec')
 back.onclick=()=>importMenu(library)
 convert.onclick=async()=>{
 if(busy)return
 const abort=new AbortController(),ext=format.value
 const cancel=()=>abort.abort()
 $('modal').addEventListener('close',cancel,{once:true})
 busy=true;convert.disabled=format.disabled=true;back.textContent='Cancelar';back.onclick=()=>$('modal').close()
 const progress=s=>{abort.signal.throwIfAborted();result.textContent=s}
 try{
 progress('Obteniendo el audio de YouTube…')
 const response=await fetch('/youtube/'+id,{method:'POST',headers:{'X-Surco':'1'},signal:abort.signal})
 if(!response.ok)throw Error((await response.json().catch(()=>({}))).error||'Actualiza el servidor de Surco e inténtalo de nuevo.')
 progress('Decodificando audio…')
 let audio=await ctx.decodeAudioData(await response.arrayBuffer())
 progress('Convirtiendo…')
 const blob=ext==='wav'?wav(audio):await mp3(audio,progress)
 progress('Preparando archivo…')
 let link=document.createElement('a')
 link.href=URL.createObjectURL(blob);link.download=(r.title?'Surco - '+r.title.replace(/[^\p{L}\p{N} ()_-]/gu,' ').trim().slice(0,100):'Surco-'+id)+'.'+ext
 setTimeout(()=>URL.revokeObjectURL(link.href),300000)
 link.textContent='Guardar otra vez · '+link.download;link.className='saveAgain'
 result.replaceChildren('Pista importada. Si no empezó la descarga, usa este enlace. ',link)
 link.click()
 if(demo){const voices=tracks.filter(t=>t.voice);reset();tracks=voices}
 track(r.title||'YouTube · '+id,audio);render();msg('Audio importado · '+link.download)
 convert.remove();back.textContent='Volver al estudio';back.onclick=()=>$('modal').close()
 }catch(err){
 result.textContent=err.name==='EncodingError'?'No se pudo leer el audio. Prueba otro vídeo.':err.message
 back.textContent='Volver';back.onclick=()=>importMenu(library)
 }finally{
 busy=false;convert.disabled=format.disabled=false;$('modal').removeEventListener('close',cancel)
 }
 }
}


