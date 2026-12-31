// CAIcon dashboard. No dependencies.
//   node dashboard/dashboard.mjs --serve [--port 4747] [--host 127.0.0.1]  -> live, refresh 3 s
//   node dashboard/dashboard.mjs                                            -> static snapshot dashboard/index.html
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)), root=path.resolve(here,'..');
const p=(...a)=>path.join(root,...a);
const THEMES='garis neon pensil krayon kertas piksel isometrik boneka dot-bulat dot-kotak'.split(' ');
const STYLES='thin light regular bold solid duotone sharp'.split(' ');
// Target = jumlah ikon katalog terkunci (catalog/LOCK.json). Varian target = TARGET x 70 (10 tema x 7 gaya).
const TARGET=2450, STALE_MIN=10;
const read=f=>{try{return fs.readFileSync(p(f),'utf8')}catch{return ''}};
const errors=new Set();
const json=(f,d)=>{const s=read(f); if(!s.trim())return d; try{return JSON.parse(s)??d}catch{errors.add('JSON rusak: '+f);return d}};
const list=d=>{try{return fs.readdirSync(p(d))}catch{return []}};
const mtime=f=>{try{return fs.statSync(p(f)).mtimeMs}catch{return 0}};
// directory listing cache: 140k files must not be re-read every 3 s
const cache=new Map();
function svgs(d){const m=mtime(d), c=cache.get(d); if(c&&c.m===m&&Date.now()-c.t<60000)return c.v;
  const v=list(d).filter(n=>n.endsWith('.svg')).filter(n=>{try{return fs.statSync(p(d,n)).size>0}catch{return false}}).map(n=>n.slice(0,-4));
  cache.set(d,{m,t:Date.now(),v}); return v}
export function collect(){
  errors.clear();
  const masters=svgs('icons/master'), set=new Set(masters);
  const val=json('build/validate.json',{}), passed=new Set(val.passed||[]);
  const tasks=[]; let phase='';
  for(const line of read('TASKS.md').split(/\r?\n/)){
    const h=line.match(/^## (.*)/); if(h){phase=h[1];continue}
    const m=line.match(/^- \[([ xX])\] (T\d+) (.*)$/); if(!m)continue;
    const proof=read(`bukti/${m[2]}.txt`).trim().length>0;
    tasks.push({id:m[2],title:m[3],phase,state:m[1]===' '?'belum':proof?'selesai':'TANPA BUKTI'})}
  const matrix=THEMES.map(t=>STYLES.map(s=>svgs(`dist/${t}/${s}`).filter(n=>set.has(n)).length));
  const lanes=list('status').filter(n=>n.endsWith('.json')&&n!=='questions.json').map(n=>{
    const s=json('status/'+n,null); if(!s)return null;
    const at=Date.parse(s.updated)||mtime('status/'+n), age=Math.max(0,Math.round((Date.now()-at)/60000));
    return {lane:String(s.lane||n.slice(0,-5)),agent:s.agent||'-',task:s.task||'-',detail:s.detail||'',status:s.status||'idle',blocker:s.blocker||'',age,
      stale:age>=STALE_MIN&&['working','pause','qa'].includes(s.status)}}).filter(Boolean).sort((a,b)=>a.lane.localeCompare(b.lane));
  const approved=(json('approvals.json',{}).batches||[]).map(Number);
  const batches=list('review').map(n=>n.match(/^batch-(\d+)\.png$/)).filter(Boolean).map(m=>+m[1]).sort((a,b)=>a-b);
  const activity=list('bukti').map(n=>({name:n,at:mtime('bukti/'+n)})).sort((a,b)=>b.at-a.at).slice(0,8);
  const q=json('status/questions.json',[]);
  return {now:Date.now(),target:TARGET,themes:THEMES,styles:STYLES,
    masters:masters.length,valid:masters.filter(n=>passed.has(n)).length,failed:Object.keys(val.failed||{}).length,
    variants:matrix.flat().reduce((a,b)=>a+b,0),matrix,tasks,lanes,
    batches:batches.map(n=>({n,approved:approved.includes(n)})),activity,
    questions:(Array.isArray(q)?q:[]).map(String),errors:[...errors]};
}
const template=fs.readFileSync(path.join(here,'template.html'),'utf8');
const page=d=>template.replace('/*DATA*/null',()=>d?JSON.stringify(d).replace(/</g,'\\u003c'):'null');
const arg=(n,d)=>{const i=process.argv.indexOf(n);return i>0&&process.argv[i+1]?process.argv[i+1]:d};
if(process.argv.includes('--serve')){
  const port=+arg('--port',4747), host=arg('--host','127.0.0.1');
  http.createServer((req,res)=>{
    const send=(code,type,body)=>{res.writeHead(code,{'content-type':type,'cache-control':'no-store'});res.end(body)};
    const url=req.url.split('?')[0], sheet=url.match(/^\/review\/batch-(\d+)\.png$/);
    try{
      if(url==='/')return send(200,'text/html; charset=utf-8',page(null));
      if(url==='/data.json')return send(200,'application/json',JSON.stringify(collect()));
      if(sheet&&fs.existsSync(p('review',`batch-${sheet[1]}.png`)))return send(200,'image/png',fs.readFileSync(p('review',`batch-${sheet[1]}.png`)));
      send(404,'text/plain','tidak ada');
    }catch(e){send(500,'text/plain',String(e.message))}
  }).listen(port,host,()=>console.log(`Dashboard: http://${host}:${port}  (Ctrl+C untuk berhenti)`));
}else{
  const d=collect(); fs.writeFileSync(path.join(here,'index.html'),page(d));
  console.log(JSON.stringify({master:d.masters,valid:d.valid,varian:d.variants,taskBerbukti:d.tasks.filter(t=>t.state==='selesai').length,task:d.tasks.length,tanpaBukti:d.tasks.filter(t=>t.state==='TANPA BUKTI').length,lane:d.lanes.length}));
}
