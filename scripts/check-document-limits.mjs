import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readDocxXml } from '../vergelijking/document-limits.mjs';
const require = createRequire(import.meta.url);
const JSZip = require('../vergelijking/vendor/jszip.min.js');
async function entry(text) {
  const zip = new JSZip();
  zip.file('word/document.xml', text);
  const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  return (await JSZip.loadAsync(bytes)).file('word/document.xml');
}
test('normal UTF-8 Word text is decoded without extracting other files', async () => {
  const text = '<w:document>Verkeer, cafés en ideeën</w:document>';
  assert.equal(await readDocxXml(await entry(text)), text);
});
test('oversized declared and actual inflated content are rejected', async () => {
  const file = await entry('x'.repeat(200000));
  await assert.rejects(readDocxXml(file, 128), /te groot/);
  // Simulate a forged size declaration; streamed bytes must still be bounded.
  const actual = file.internalStream.bind(file);
  await assert.rejects(readDocxXml({ _data: { uncompressedSize: 1 }, internalStream: actual }, 128), /te groot/);
});
test('entity declarations and missing Word entries are rejected', async () => {
  await assert.rejects(readDocxXml(await entry('<!DOCTYPE x [<!ENTITY a "test">]><x>&a;</x>')), /XML/);
  await assert.rejects(readDocxXml(null), /DOCX/);
});
