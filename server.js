const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript'};
const server=http.createServer((req,res)=>{
  const name=req.url.split('?')[0]==='/'?'index.html':path.basename(req.url.split('?')[0]);
  fs.readFile(path.join(__dirname,'public',name),(e,data)=>{
    if(e){res.writeHead(404);return res.end('Not found')}
    res.writeHead(200,{'Content-Type':types[path.extname(name)]||'application/octet-stream'});res.end(data)})});
// One shared room: the server relays messages and remembers each body's condition for late joiners
const wss=new WebSocketServer({server,maxPayload:4096}),peers=new Map(),conds=new Map();let next=0;
const send=(ws,m)=>ws.readyState===1&&ws.send(JSON.stringify(m));
const others=(id,m)=>{for(const[k,ws]of peers)if(k!==id)send(ws,m)};
wss.on('connection',ws=>{
  let id=0;while(peers.has(id))id++;
  if(id>5)return ws.close(1013,'Room full');
  send(ws,{t:'hi',id,peers:[...peers.keys()],conds:[...conds]});peers.set(id,ws);others(id,{t:'join',id});
  ws.on('message',raw=>{let m;try{m=JSON.parse(raw)}catch{return}
    if(m.t==='cond'&&typeof m.b==='string')conds.set(m.b,m.c);
    if(m.t==='cond'||m.t==='pose')others(id,m)});
  ws.on('close',()=>{peers.delete(id);conds.delete('p'+id);others(id,{t:'bye',id});if(!peers.size)conds.clear()})});
server.listen(process.env.PORT||3000,()=>console.log('Pop-Off server running'));
