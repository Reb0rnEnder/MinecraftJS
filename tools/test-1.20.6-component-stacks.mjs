// BASE-04: every 1.20.6 data component type, removals and nested stacks decode from the native jar's exact wire bytes
// and re-encode byte-identically (fixture: tools/port-1.20.6/component-stack-fixtures.mjs).
import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {readSlot766,writeSlot766,COMPONENT_NAMES} from '../client/js/net/item-components-1.20.6.js';
import {Reader766,Writer766} from '../client/js/net/configuration-1.20.6.js';
const data=JSON.parse(readFileSync(new URL('./fixtures/component-stacks-1.20.6.json',import.meta.url)));
test('every component type has a native customised stack',()=>{
  const covered=new Set(data.fixtures.flatMap(f=>f.added));
  assert.deepEqual(COMPONENT_NAMES.filter(n=>!covered.has(n)),[]);
});
for(const f of data.fixtures)test('native stack round-trips: '+f.name,()=>{
  const bytes=Buffer.from(f.wire,'base64'),item=readSlot766(new Reader766(new Uint8Array(bytes)));
  const w=new Writer766();writeSlot766(w,item);
  assert.equal(Buffer.from(w.build()).toString('hex'),bytes.toString('hex'));
  assert.deepEqual(item.componentPatch.added.map(c=>c.type).sort(),f.added);
  assert.deepEqual([...item.componentPatch.removed].sort(),f.removed);
});
