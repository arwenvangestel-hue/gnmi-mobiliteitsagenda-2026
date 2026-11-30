export const MAX_DOCUMENT_TEXT = 1500000;
const MAX_DOCX_XML = 8 * 1024 * 1024;

// Count bytes while inflating: a ZIP header can lie about its unpacked size.
export async function readDocxXml(entry, maxBytes = MAX_DOCX_XML) {
  if (!entry) throw new Error('Dit is geen geldig DOCX-bestand.');
  const tooLarge = () => new Error('De uitgepakte documenttekst is te groot. Gebruik een PDF of TXT.');
  if (entry._data?.uncompressedSize > maxBytes) throw tooLarge();
  const bytes = await new Promise((resolve, reject) => {
    const stream = entry.internalStream('uint8array');
    let size = 0, chunks = [], settled = false;
    const stop = error => {
      if (settled) return;
      settled = true;
      stream.pause();
      chunks = [];
      reject(error);
    };
    stream.on('data', chunk => {
      if (settled) return;
      size += chunk.byteLength;
      if (size > maxBytes) return stop(tooLarge());
      chunks.push(chunk);
    }).on('error', stop).on('end', () => {
      if (settled) return;
      settled = true;
      const result = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.byteLength; }
      resolve(result);
    }).resume();
  });
  const xml = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  if (/<!\s*(DOCTYPE|ENTITY)\b/i.test(xml)) throw new Error('Dit document bevat niet-ondersteunde XML. Gebruik een PDF of TXT.');
  return xml;
}
