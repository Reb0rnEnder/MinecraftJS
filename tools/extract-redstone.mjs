// Native redstone tables: isRedstoneConductor bits per state (client/js/game/redstone-conductors.js) and random
// neighbourhoods whose Level.hasNeighborSignal comes from the native block code (tools/fixtures/redstone-native.json).
import { readFileSync, writeFileSync } from 'node:fs'; import { join } from 'node:path'; import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
import { existsSync } from 'node:fs'; import { delimiter } from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
// 1.18+ servers are bundlers (lib/native-classpath.js); before that the server jar carries the libraries
const nativeClasspath = existsSync(join(root, 'lib/native-classpath.js')) ? createRequire(import.meta.url)('../lib/native-classpath.js').nativeClasspath : (cache) => [join(cache, 'client.jar'), join(cache, 'server.jar')].join(delimiter);
const shapes = JSON.parse(readFileSync(join(root, 'client/data/blockCollisionShapes.json'))), version = shapes.render.source.version;
const cache = join(root, 'cache/port-' + version), jar = join(cache, 'client.jar'), sha = createHash('sha1').update(readFileSync(jar)).digest('hex');
if (shapes.render.source.clientJarSha1 !== sha) throw Error('Wrong native jar');
const minor = +version.split('.')[1], bits = join(cache, 'redstone-conductors.b64'), vec = join(cache, 'redstone-vectors.json');
execFileSync(process.env.JAVA || 'java', ['-cp', nativeClasspath(cache), join(root, 'tools/ExtractRedstone.java'), bits, join(cache, 'client.txt'), String(shapes.render.states.length), minor >= 16 ? 'max' : 'plain', vec, '1234', '400'], { stdio: 'pipe' });
writeFileSync(join(root, 'client/js/game/redstone-conductors.js'), `// BlockState.isRedstoneConductor per state id (bit i), executed from the native ${version} jar by tools/ExtractRedstone.java\nexport const CONDUCTOR_BITS = '${readFileSync(bits, 'utf8').trim()}';\n`);
writeFileSync(join(root, 'tools/fixtures/redstone-native.json'), JSON.stringify({ source: { version, clientJarSha1: sha }, cases: JSON.parse(readFileSync(vec)) }) + '\n');
console.log(version + ': native redstone conductors and 400 neighbourhoods');
