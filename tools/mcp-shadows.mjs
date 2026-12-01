// Static native shadow sizes for MCP versions (1.8.9 / 1.12.2): evaluates RenderManager's `new RenderX(this, ...)`
// registrations through each renderer's constructor chain (super(...) arguments and this.shadowSize assignments).
// node mcp-shadows.mjs <decompiled renderer dir> <out.json>
import fs from 'node:fs';import path from 'node:path';
const [dir,outFile]=process.argv.slice(2);
const src=Object.fromEntries(fs.readdirSync(dir).filter(f=>f.endsWith('.java')).map(f=>[f.slice(0,-5),fs.readFileSync(path.join(dir,f),'utf8')]));
const split=s=>{const out=[];let d=0,cur='';for(const ch of s){if('(<['.includes(ch))d++;if(')>]'.includes(ch))d--;if(ch===','&&d===0){out.push(cur.trim());cur='';}else cur+=ch;}if(cur.trim())out.push(cur.trim());return out;};
const body=(s,i)=>{let d=0,j=s.indexOf('{',i);const st=j;for(;j<s.length;j++){if(s[j]==='{')d++;if(s[j]==='}'){d--;if(!d)break;}}return s.slice(st+1,j);};
function evalExpr(e,env){
  e=e.replace(/\(float\)|\(double\)|\(int\)/g,'').trim();
  if(/^new |^this$|\.class$/.test(e))return {obj:e};
  const js=e.replace(/\b([A-Za-z_$][\w$]*)\b/g,(m)=>{if(m in env)return typeof env[m]==='number'?String(env[m]):'NaN';if(/^\d/.test(m))return m;return 'NaN';}).replace(/(\d+(?:\.\d+)?)[fFdD]\b/g,'$1');
  try{const v=Function('return ('+js+')')();return Number.isFinite(v)?v:null;}catch{return null;}
}
function shadow(cls,args){
  const s=src[cls];if(!s)return cls==='Render'||cls==='Object'?0:null;
  const sup=(s.match(new RegExp('class '+cls+'(?:<[^{]*?>)?\\s+extends\\s+([A-Za-z]+)'))||[])[1]||'Object';
  const ctorRe=new RegExp('(?:public|protected|private)\\s+'+cls+'\\(([^)]*)\\)\\s*\\{','g');let m,chosen=null;
  while((m=ctorRe.exec(s))){const ps=m[1].trim()?split(m[1]).map(p=>p.trim().split(/\s+/).pop()):[];if(ps.length===args.length){chosen={ps,b:body(s,m.index)};break;}}
  if(!chosen)return null;
  const env={};chosen.ps.forEach((p,i)=>env[p]=args[i]);
  let val;const sc=chosen.b.match(/super\(([^;]*)\);/);
  if(sc){val=shadow(sup,split(sc[1]).map(a=>{const v=evalExpr(a,env);return v&&typeof v==='object'?v:v;}));}
  else{const tc=chosen.b.match(/this\(([^;]*)\);/);val=tc?shadow(cls,split(tc[1]).map(a=>evalExpr(a,env))):shadow(sup,[]);}
  for(const st of chosen.b.matchAll(/this\.shadowSize\s*(\*?=)\s*([^;]+);/g)){const v=evalExpr(st[2],env);if(v==null){val=null;break;}val=st[1]==='='?v:(val==null?null:val*v);}
  return val;
}
const rm=src.RenderManager,out={};
for(const m of rm.matchAll(/entityRenderMap\.put\(([A-Za-z]+)\.class,\s*(?:\(Object\))?(?:this\.\w+\s*=\s*)?new ([A-Za-z]+)\(([^;]*)\)\);/g)){
  const args=split(m[3]).map(a=>a==='this'?{obj:'this'}:evalExpr(a,{}));out[m[1]]=[shadow(m[2],args),m[2]];
}
for(const m of rm.matchAll(/(\w+)\s*=\s*new (RenderPlayer)\(([^;]*)\);/g))out['player:'+m[1]]=[shadow(m[2],split(m[3]).map(a=>a==='this'?{obj:'this'}:evalExpr(a,{}))),m[2]];
fs.writeFileSync(outFile,JSON.stringify(out,null,0));
console.log(Object.keys(out).length,'registrations;',Object.entries(out).filter(([,v])=>v[0]==null).map(([k,v])=>k+'('+v[1]+')').join(' ')||'all resolved');
