const fs=require('fs')
const copy=(from,to)=>fs.cpSync(from,to,{recursive:true,filter:f=>!f.endsWith('.exe')&&!f.endsWith('.onnx')&&!f.endsWith('.git')})
const site='dist/',repo='./'
fs.mkdirSync('dist',{recursive:true})
for(let f of ['lib','index.html','studio.png','style.css','app.js'])copy(repo+f,site+f)
let app=fs.readFileSync(site+'app.js','utf8').replace(/\$\('engine'\).innerHTML=v\?.*\n/,"$('engine').innerHTML=v?'<option>Secuenciador</option>':'<option>Reglas locales</option>'\n").replace('La IA opcional requiere Ollama con qwen2.5:3b o ACE-Step 1.5 en el ordenador. Consulta LEEME.', 'Esta versión web procesa el audio en tu navegador. Demucs descarga el modelo de 181 MB al primer uso. Los motores externos y las descargas de YouTube requieren la versión local.')
fs.writeFileSync(site+'app.js',app)
fs.writeFileSync(site+'lib/references.js',fs.readFileSync(site+'lib/references.js','utf8').replace("sessionId&&r.name==='YouTube'&&location.hostname==='127.0.0.1'","false"))
fs.writeFileSync(site+'lib/workbench.js',fs.readFileSync(site+'lib/workbench.js','utf8').replace('Cargando Demucs','Cargando Demucs · 181 MB'))


