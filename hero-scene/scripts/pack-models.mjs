// Keep Blender exports intact. Compress only the generated GLBs, without
// welding/reordering vertices or quantizing the physics and deformation inputs.
import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { MeshoptEncoder as encoder, MeshoptDecoder as decoder } from 'meshoptimizer';

const ext = 'EXT_meshopt_compression';
const align = n => Math.ceil(n / 4) * 4;
await Promise.all([encoder.ready, decoder.ready]);
for (const name of ['P01', 'P02', 'P03']) {
  const file = await readFile(new URL('../public/models/' + name + '.glb', import.meta.url));
  const end = 20 + file.readUInt32LE(12);
  const json = JSON.parse(file.subarray(20, end));
  const bin = file.subarray(end + 8);
  assert.equal(json.buffers.length, 1);
  const chunks = [];
  let offset = 0;
  for (const [index, view] of json.bufferViews.entries()) {
    // These models have one tightly packed accessor per buffer view.
    const accessors = json.accessors.filter(a => a.bufferView === index);
    assert.equal(accessors.length, 1);
    const [{ count, byteOffset = 0 }] = accessors;
    assert.equal(byteOffset, 0);
    const byteStride = view.byteLength / count;
    const mode = view.target === 34963 ? 'INDICES' : 'ATTRIBUTES';
    const start = view.byteOffset ?? 0;
    const raw = bin.subarray(start, start + view.byteLength);
    const packed = encoder.encodeGltfBuffer(raw, count, byteStride, mode);
    if (packed.length >= raw.length) {
      view.byteOffset = offset;
      chunks.push(raw);
    } else {
      const check = Buffer.alloc(raw.length);
      decoder.decodeGltfBuffer(check, count, byteStride, packed, mode);
      assert.ok(check.equals(raw), name + ' view ' + index);
      view.buffer = 1;
      view.extensions = { [ext]: { buffer: 0, byteOffset: offset, byteLength: packed.length, byteStride, count, mode } };
      chunks.push(packed);
    }
    const length = chunks.at(-1).length;
    chunks.push(Buffer.alloc(align(length) - length));
    offset += align(length);
  }
  json.extensionsUsed = json.extensionsRequired = [ext];
  json.buffers = [{ byteLength: offset }, { byteLength: bin.length, extensions: { [ext]: { fallback: true } } }];
  const text = Buffer.from(JSON.stringify(json));
  const size = align(text.length);
  const header = Buffer.from(file.subarray(0, 20));
  header.writeUInt32LE(28 + size + offset, 8);
  header.writeUInt32LE(size, 12);
  const binaryHeader = Buffer.from(file.subarray(end, end + 8));
  binaryHeader.writeUInt32LE(offset);
  const output = Buffer.concat([header, text, Buffer.alloc(size - text.length, 32), binaryHeader, ...chunks]);
  assert.ok(output.length < file.length);
  await writeFile(new URL('../../public/hero/models/' + name + '.glb', import.meta.url), output);
  console.log(name, file.length, '->', output.length);
}
