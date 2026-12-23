// node tools/shrink-minis.mjs <in.glb> <out.glb> [triangles=7000] [texture=512]  Cuts a GLB down to phone size.
// Minis stand still and show only their colour picture, so bones, animations and the other maps go.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, dedup, prune, quantize, textureCompress, flatten, join } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(process.argv[2]), most = +process.argv[4] || 7000, px = +process.argv[5] || 512, root = doc.getRoot();
for (const a of root.listAnimations()) a.dispose(); for (const n of root.listNodes()) n.setSkin(null); for (const s of root.listSkins()) s.dispose();
for (const m of root.listMaterials()) m.setNormalTexture(null).setOcclusionTexture(null).setMetallicRoughnessTexture(null).setEmissiveTexture(null);
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) for (const a of ['NORMAL', 'TANGENT', 'JOINTS_0', 'WEIGHTS_0']) p.setAttribute(a, null);
const tris = () => doc.getRoot().listMeshes().flatMap(m => m.listPrimitives()).reduce((s, p) => s + p.getIndices().getCount() / 3, 0);
await doc.transform(dedup(), flatten(), join(), weld());
const n = tris();
await doc.transform(...n > most ? [simplify({ simplifier: MeshoptSimplifier, ratio: most / n, error: 0.03 })] : [], textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [px, px], quality: 82 }), prune(), quantize());
await io.write(process.argv[3], doc); console.log(process.argv[3], n, '->', tris());
