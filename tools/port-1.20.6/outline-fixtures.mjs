// Native 1.20.6 outline shapes per block state (BlockState.getShape): the boxes used for picking and the
// VoxelShape.forAllEdges lines LevelRenderer.renderHitOutline draws, extracted from the pinned jar
// (tools/port-1.20.6/ExtractOutlines1206.java) into client/data/blockCollisionShapes.json as `outline`.
// node tools/port-1.20.6/outline-fixtures.mjs   (javac/java on PATH, e.g. cache/port-1.20.6/review-session/bin)
import {execFileSync} from 'node:child_process';import {mkdir,readFile,writeFile} from 'node:fs/promises';import {join,delimiter} from 'node:path';import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('../../',import.meta.url)),cache=join(root,'cache/port-1.20.6'),folder=join(cache,'outline-audit'),classes=join(folder,'classes');
const {nativeClasspath}=createRequire(import.meta.url)(join(root,'lib/native-classpath.js'));
const blocks=JSON.parse(await readFile(join(root,'client/data/blocks.json'))),count=blocks.reduce((m,b)=>Math.max(m,b.maxStateId),0)+1;
await mkdir(classes,{recursive:true});const out=join(folder,'native.json');
const cp=nativeClasspath(cache).split(delimiter);cp[0]=join(cache,'client-model-oracle.jar');
execFileSync(process.env.JAVAC||'javac',['-cp',cp.join(delimiter),'-d',classes,join(root,'tools/port-1.20.6/ExtractOutlines1206.java')],{stdio:'pipe'});
execFileSync(process.env.JAVA||'java',['-cp',[classes,...cp].join(delimiter),'ExtractOutlines1206',out,join(cache,'client.txt'),String(count)],{stdio:'pipe',maxBuffer:64*1024*1024});
const native=JSON.parse(await readFile(out));if(native.length!==count)throw Error('Incomplete native outlines');
const r=v=>+v.toFixed(6),shapes=[null],keys=new Map([['null',0]]),states=[];
for(const o of native){const v=o&&{boxes:o.boxes.map(b=>b.map(r)),edges:o.edges.map(e=>e.map(r))},k=JSON.stringify(v);if(!keys.has(k)){keys.set(k,shapes.length);shapes.push(v);}states.push(keys.get(k));}
const path=join(root,'client/data/blockCollisionShapes.json'),data=JSON.parse(await readFile(path));
data.outline={source:{version:'1.20.6',clientJarSha1:createHash('sha1').update(await readFile(join(cache,'client.jar'))).digest('hex')},shapes,states};
await writeFile(path,JSON.stringify(data)+'\n');console.log('Native outline shapes: '+shapes.length+' for '+states.length+' states');
