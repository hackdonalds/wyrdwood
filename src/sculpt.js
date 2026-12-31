// A figure made of simple shapes, such as Claude describes one, as a .glb file.
const num = Number.isFinite, HEX = /^#[0-9a-f]{6}$/i, rad = d => d * Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export async function sculpt(parts) {
  if (!Array.isArray(parts) || !parts.length || parts.length > 80) throw new Error('Give 1 to 80 parts.'); const T = await import('three'), { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js'), g = new T.Scene(), three = (l, d) => Array.isArray(l) && l.length === 3 && l.every(num) ? l.map(v => clamp(v, -1e3, 1e3)) : d;
  const MAKE = { box: () => new T.BoxGeometry(1, 1, 1), sphere: () => new T.SphereGeometry(0.5, 18, 12), cylinder: () => new T.CylinderGeometry(0.5, 0.5, 1, 18), cone: () => new T.ConeGeometry(0.5, 1, 18), capsule: () => new T.CapsuleGeometry(0.25, 0.5, 5, 14).scale(2, 1, 2), torus: () => new T.TorusGeometry(0.4, 0.1, 8, 20) };
  parts.forEach((q, i) => { const at = three(q?.at), size = three(q?.size); if (!at || !size || !Object.hasOwn(MAKE, q.shape)) throw new Error(`Part ${i + 1} needs a shape, at [x, y, z] and size [w, h, d].`); const m = new T.Mesh(MAKE[q.shape](), new T.MeshStandardMaterial({ color: HEX.test(q.colour) ? q.colour : '#9a8468' })); m.position.set(...at); m.scale.set(...size.map(v => Math.max(1e-3, Math.abs(v)))); m.rotation.set(...three(q.turn, [0, 0, 0]).map(rad)); g.add(m); });
  try { return new Blob([await new GLTFExporter().parseAsync(g, { binary: true })]); } finally { g.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); }
}
