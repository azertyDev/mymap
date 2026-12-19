// Usage: node scripts/permalink.test.mjs
import assert from 'node:assert/strict';
import { parsePermalink } from '../src/ui/Permalink.ts';

const samarkand = { zoom: 13, center: { lng: 66.9597, lat: 39.6542 } };
assert.deepEqual(parsePermalink('#13.00/39.65420/66.95970/satellite'), { ...samarkand, style: 'satellite' });
assert.deepEqual(parsePermalink('#13/39.6542/66.9597'), { ...samarkand, style: undefined });
assert.equal(parsePermalink('#13/39.6542/66.9597/nope').style, undefined);
assert.equal(parsePermalink('#13/39.6542/66.9597/toString').style, undefined);
assert.deepEqual(parsePermalink('#5/-1.5/-2.5').center, { lng: -2.5, lat: -1.5 });
for (const bad of ['', '#', '#//', '#about', '#13/39.6', '#NaN/1/2', '#13/1/2/dark/extra']) {
  assert.equal(parsePermalink(bad), null, bad);
}
console.log('permalink: ok');
