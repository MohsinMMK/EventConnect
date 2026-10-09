import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import test from 'node:test';
import { gzipSync, strFromU8, strToU8 } from 'fflate';

// PostHog uses these three APIs for compressed replay/event payloads.
for (const payload of ['', '{}', 'Hello 👋 اردو 日本語', JSON.stringify({ events: Array.from({ length: 1500 }, (_, id) => ({ id, text: 'replay payload 👋'.repeat(4) })) })]) {
  test(`PostHog compression remains interoperable (${payload.length} characters)`, () => {
    const compressed = gzipSync(strToU8(payload), { mtime: 0 });
    assert.equal(gunzipSync(compressed).toString('utf8'), payload);
    const binary = strFromU8(compressed, true);
    assert.deepEqual(Buffer.from(binary, 'latin1'), Buffer.from(compressed));
    assert.equal(Buffer.from(compressed).readUInt32LE(4), 0);
  });
}
