const http=require('node:http'), fs=require('node:fs'),path=require('node:path')
const ace='http://127.0.0.1:8001'
http.createServer(async(req,res)=>{
try{
 const u=new URL(req.url,'http://localhost')
 res.setHeader('Cross-Origin-Opener-Policy','same-origin')
 res.setHeader('Cross-Origin-Embedder-Policy','require-corp')
 if(u.pathname.startsWith('/youtube/'))return require('./youtube.cjs')(req,res,u.pathname.slice(9))
 if(u.pathname.startsWith('/ai/')){
 if(!process.argv.includes('--ia')||req.method!=='POST'||req.headers['x-surco']!=='1'||req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!=='127.0.0.1:4267')return res.writeHead(403).end()
 const parts=[];for await(const chunk of req)parts.push(chunk)
 const route=u.pathname.slice(3)
 if(!['/release_task','/query_result','/v1/audio','/plan'].includes(route))return res.writeHead(404).end()
 const audio=route==='/v1/audio'
 const r=await fetch(route==='/plan'?'http://127.0.0.1:11434/api/generate':ace+route+(audio?u.search:''),audio?{}:{method:'POST',headers:{'Content-Type':req.headers['content-type']},body:Buffer.concat(parts)})
 return res.writeHead(r.status).end(Buffer.from(await r.arrayBuffer()))
 }
 const f=u.pathname==='/'?'index.html':u.pathname.slice(1)
 if(!/^(index\.html|studio\.png|style\.css|app\.js|model\.onnx|lib\/(src\/)?[\w.-]+\.(m?js|wasm))$/.test(f)||!fs.existsSync(path.join(__dirname,f)))return res.writeHead(404).end()
 const file=path.join(__dirname,f)
 res.writeHead(200,{'Content-Length':fs.statSync(file).size,'Content-Type':({png:'image/png',html:'text/html',css:'text/css',js:'text/javascript',mjs:'text/javascript',wasm:'application/wasm'})[f.split('.').pop()]||'application/octet-stream'})
 fs.createReadStream(file).pipe(res)
}catch{res.writeHead(502).end()}
}).listen(process.argv.includes('--red')?4268:4267,process.argv.includes('--red')?'0.0.0.0':'127.0.0.1',()=>{
console.log('Surco http://127.0.0.1:'+(process.argv.includes('--red')?4268:4267))
if(process.argv.includes('--red'))for(let a of Object.values(require('node:os').networkInterfaces()).flat())if(!a.internal&&a.family==='IPv4')console.log('Movil http://'+a.address+':4268')
})



