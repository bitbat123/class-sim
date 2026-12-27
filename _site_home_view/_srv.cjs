const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=process.argv[2],PORT=+process.argv[3];
const MIME={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff'};
http.createServer((req,res)=>{const p=decodeURIComponent(req.url.split('?')[0]);let f=path.join(ROOT,p);
try{if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
if(!fs.existsSync(f)){res.writeHead(404);res.end('404');return;}
res.writeHead(200,{'Content-Type':MIME[path.extname(f).toLowerCase()]||'application/octet-stream'});
fs.createReadStream(f).pipe(res);}catch(e){res.writeHead(500);res.end('500');}}).listen(PORT,'127.0.0.1');
