// node tools/shrink-minis.mjs <in.glb> <out.glb>  Cuts a Meshy GLB down to phone size.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, dedup, prune, quantize, textureCompress, flatten, join } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(process.argv[2]);
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) for (const a of ['NORMAL', 'TANGENT']) p.setAttribute(a, null);
const tris = () => doc.getRoot().listMeshes().flatMap(m => m.listPrimitives()).reduce((s, p) => s + p.getIndices().getCount() / 3, 0);
await doc.transform(dedup(), flatten(), join(), weld());
const n = tris();
await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: 7000 / n, error: 0.03 }), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 82 }), prune(), quantize());
await io.write(process.argv[3], doc); console.log(process.argv[3], n, '->', tris());
