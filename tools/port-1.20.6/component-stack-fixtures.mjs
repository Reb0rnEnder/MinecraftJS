// Native wire bytes for one customised stack per data component (plus removals and nested stacks), from the
// pinned jar: ItemStack.CODEC parses each case in component-stack-cases.json and ItemStack.STREAM_CODEC encodes it.
// node tools/port-1.20.6/component-stack-fixtures.mjs [--check]   (javac/java on PATH, e.g. cache/port-1.20.6/review-session/bin)
import {execFileSync} from 'node:child_process';import {mkdir,readFile,writeFile} from 'node:fs/promises';import {join,delimiter} from 'node:path';import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';import {createHash} from 'node:crypto';
import {KNOWN_PACK_766} from '../../client/js/net/known-pack-1.20.6.js';
const root=fileURLToPath(new URL('../../',import.meta.url)),cache=join(root,'cache/port-1.20.6'),folder=join(cache,'component-stack-audit'),classes=join(folder,'classes');
const {nativeClasspath}=createRequire(import.meta.url)(join(root,'lib/native-classpath.js'));
const casesPath=join(root,'tools/port-1.20.6/component-stack-cases.json'),java=join(root,'tools/port-1.20.6/ExtractComponentStacks1206.java'),out=join(folder,'native.json'),order=join(folder,'registry-order.json');
await mkdir(classes,{recursive:true});await writeFile(order,JSON.stringify(Object.fromEntries(Object.entries(KNOWN_PACK_766.registries).map(([k,e])=>[k,e.map(x=>x.key)]))));
const cp=nativeClasspath(cache).split(delimiter);cp[0]=join(cache,'client-model-oracle.jar');
execFileSync(process.env.JAVAC||'javac',['-cp',cp.join(delimiter),'-d',classes,...['ExtractCreative1206','ExtractItemUx1206','ExtractAdventure1206'].map(n=>join(root,'tools/port-1.20.6',n+'.java')),java],{stdio:'pipe'});
execFileSync(process.env.JAVA||'java',['-cp',[classes,...cp].join(delimiter),'ExtractComponentStacks1206',out,join(cache,'client.txt'),order,casesPath],{stdio:'pipe',maxBuffer:16*1024*1024});
const cases=JSON.parse(await readFile(casesPath,'utf8')),native=JSON.parse(await readFile(out,'utf8')).cases;
const failed=native.filter(c=>c.error);if(failed.length)throw Error('Native codec rejected: '+failed.map(c=>c.name+': '+c.error).join('; '));
const fixtures=cases.map((c,i)=>{const comps=Object.keys(c.stack.components||{});return {name:c.name,wire:native[i].wire,added:[...comps.filter(k=>!k.startsWith('!')).map(k=>k.slice(10)),...(c.set?[c.set]:[])].sort(),removed:comps.filter(k=>k.startsWith('!')).map(k=>k.slice(11)).sort()};});
const text=JSON.stringify({minecraftVersion:'1.20.6',extractorSha256:createHash('sha256').update(await readFile(java)).digest('hex'),fixtures},null,1)+'\n',target=join(root,'tools/fixtures/component-stacks-1.20.6.json');
if(process.argv.includes('--check')){if(await readFile(target,'utf8')!==text)throw Error('Stale native component stacks: rerun component-stack-fixtures.mjs');}else await writeFile(target,text);
console.log('Native component stacks: '+fixtures.length);
