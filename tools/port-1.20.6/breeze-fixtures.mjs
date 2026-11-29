// Regenerates client/js/render/animations-breeze-1.20.6.js from the pinned jar's BreezeAnimation definitions.
// Run tools/port-1.20.6/paws-fixtures.mjs first (it compiles the keyframe extractor into cache/port-1.20.6/paws-audit).
import {execFileSync} from 'node:child_process';import {readFileSync,writeFileSync} from 'node:fs';import {join,delimiter} from 'node:path';import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';
const root=fileURLToPath(new URL('../../',import.meta.url)),cache=join(root,'cache/port-1.20.6'),{nativeClasspath}=createRequire(import.meta.url)(join(root,'lib/native-classpath.js'));
const cp=nativeClasspath(cache).split(delimiter);cp[0]=join(cache,'client-model-oracle.jar');const out=join(cache,'paws-audit','breeze-animations.json');
execFileSync(process.env.JAVA||'java',['-cp',[join(cache,'paws-audit','classes'),...cp].join(delimiter),'ExtractPawsAnimations1206',out,join(cache,'client.txt'),'Breeze'],{stdio:'pipe'});
const data=JSON.parse(readFileSync(out,'utf8')).breeze;
writeFileSync(join(root,'client/js/render/animations-breeze-1.20.6.js'),'// Native BreezeAnimation keyframes extracted from the pinned 1.20.6 jar (tools/port-1.20.6/breeze-fixtures.mjs).\nexport const BREEZE_ANIMATIONS_766='+JSON.stringify(data)+';\n');
console.log('breeze clips',Object.keys(data).join(','));
