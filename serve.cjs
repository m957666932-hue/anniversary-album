const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { networkInterfaces } = require('node:os');
const port = Number(process.env.PORT || 4188);
const host = process.env.HOST || '127.0.0.1';
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.webmanifest':'application/manifest+json','.ourrings':'application/octet-stream','.zip':'application/zip'};
const server = http.createServer((request,response)=>{
  let pathname;
  try { pathname = decodeURIComponent(new URL(request.url,'http://localhost').pathname); }
  catch { response.writeHead(400);response.end();return; }
  const file = path.resolve(__dirname,'.'+(pathname==='/'?'/index.html':pathname));
  if(!file.startsWith(__dirname+path.sep)){response.writeHead(403);response.end();return;}
  if(!types[path.extname(file)]){response.writeHead(404);response.end();return;}
  fs.readFile(file,(error,data)=>{
    response.writeHead(error?404:200,{'Content-Type':types[path.extname(file)],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    response.end(error?'Not found':data);
  });
});
server.on('error',error=>{console.error(error.code==='EADDRINUSE'?`Port ${port} is occupied. Set PORT to another port.`:error.message);process.exitCode=1;});
server.listen(port,host,()=>{
  console.log(`Our Rings: http://127.0.0.1:${port}/`);
  if(host==='0.0.0.0')for(const entries of Object.values(networkInterfaces()))for(const address of entries||[]){if(address.family==='IPv4'&&!address.internal)console.log(`iPad / same Wi-Fi: http://${address.address}:${port}/`);}
  console.log('Photos are saved only in each browser. Keep this process running.');
});
