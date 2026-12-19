import { GLTFLoader, MeshoptDecoder } from 'three-stdlib';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder());
async function load(file) {
  const buf = await readFile(file);
  const { scene } = await loader.parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), '');
  const meshes = [];
  scene.traverse(node => {
    if (!node.isMesh) return;
    const { index, attributes } = node.geometry;
    meshes.push({
      name: node.name, matrix: node.matrix.elements, index: index.array,
      attributes: Object.fromEntries(Object.entries(attributes).map(([key, a]) => [key, a.array])),
    });
  });
  return meshes;
}
for (const name of ['P01', 'P02', 'P03']) {
  const source = await load(new URL('../public/models/' + name + '.glb', import.meta.url));
  const output = await load(new URL('../../public/hero/models/' + name + '.glb', import.meta.url));
  assert.deepEqual(output, source);
  console.log(name, source.length, 'meshes match');
}
