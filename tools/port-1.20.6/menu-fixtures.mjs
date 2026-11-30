// Native slot lists (position, container, container index, slot class) for every 1.20.6 MenuType, built by the
// pinned jar's MenuType.create (tools/port-1.20.6/ExtractMenus1206.java).
// node tools/port-1.20.6/menu-fixtures.mjs [--check]   (javac/java on PATH, e.g. cache/port-1.20.6/review-session/bin)
import {execFileSync} from 'node:child_process';import {mkdir,readFile,writeFile} from 'node:fs/promises';import {join,delimiter} from 'node:path';import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';import {createHash} from 'node:crypto';
import {KNOWN_PACK_766} from '../../client/js/net/known-pack-1.20.6.js';
const root=fileURLToPath(new URL('../../',import.meta.url)),cache=join(root,'cache/port-1.20.6'),folder=join(cache,'menu-audit'),classes=join(folder,'classes');
const {nativeClasspath}=createRequire(import.meta.url)(join(root,'lib/native-classpath.js'));
const java=join(root,'tools/port-1.20.6/ExtractMenus1206.java'),out=join(folder,'native.json'),order=join(folder,'registry-order.json');
await mkdir(classes,{recursive:true});await writeFile(order,JSON.stringify(Object.fromEntries(Object.entries(KNOWN_PACK_766.registries).map(([k,e])=>[k,e.map(x=>x.key)]))));
const cp=nativeClasspath(cache).split(delimiter);cp[0]=join(cache,'client-model-oracle.jar');
execFileSync(process.env.JAVAC||'javac',['-cp',cp.join(delimiter),'-d',classes,join(root,'tools/port-1.20.6/ExtractCreative1206.java'),java],{stdio:'pipe'});
execFileSync(process.env.JAVA||'java',['-cp',[classes,...cp].join(delimiter),'ExtractMenus1206',out,join(cache,'client.txt'),order],{stdio:'pipe',maxBuffer:16*1024*1024});
const menus=JSON.parse(await readFile(out,'utf8'));const failed=Object.entries(menus).filter(([,v])=>v.error);
if(failed.length)throw Error('Native menus failed: '+failed.map(([k,v])=>k+': '+v.error).join('; '));
const text=JSON.stringify({minecraftVersion:'1.20.6',extractorSha256:createHash('sha256').update(await readFile(java)).digest('hex'),menus},null,1)+'\n',target=join(root,'tools/fixtures/menus-1.20.6.json');
if(process.argv.includes('--check')){if(await readFile(target,'utf8')!==text)throw Error('Stale native menus: rerun menu-fixtures.mjs');}else await writeFile(target,text);
console.log('Native menus: '+Object.keys(menus).length);
