import * as THREE from "three";
import type { Emblem } from "./index";
import { PALETTE, edges, smooth } from "../shared";

/** Ghost Audit: a record and its ghost copies (replicas, logs, exports, backups). A scan sweeps down:
 *  properly deleted copies vanish, surviving copies are caught and turn coral. */
export function ghost(): Emblem {
  const root = new THREE.Group();
  const core = new THREE.Group();
  const cube = new THREE.BoxGeometry(0.42, 0.42, 0.42);
  core.add(new THREE.Mesh(cube, new THREE.MeshStandardMaterial({ color: 0x10151d, emissive: PALETTE.pass, emissiveIntensity: 0.12, roughness: 0.4 })));
  core.add(edges(cube, PALETTE.pass));
  root.add(core);

  const RINGS = [
    { r: 0.78, n: 6, tilt: [0.5, 0, 0.2], speed: 0.5 },
    { r: 1.02, n: 8, tilt: [-0.35, 0, -0.4], speed: -0.35 },
    { r: 1.26, n: 10, tilt: [0.15, 0, 0.6], speed: 0.25 },
    { r: 1.5, n: 12, tilt: [-0.6, 0, 0.1], speed: -0.18 },
  ];
  const total = RINGS.reduce((a, r) => a + r.n, 0);
  const ghosts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75, depthWrite: false }), total);
  const ringLines = new THREE.Group();
  const items: { ring: number; a: number; survivor: boolean; life: number; caught: boolean }[] = [];
  RINGS.forEach((rg, ri) => {
    const line = new THREE.Mesh(new THREE.TorusGeometry(rg.r, 0.003, 4, 96), new THREE.MeshBasicMaterial({ color: PALETTE.soft, transparent: true, opacity: 0.35 }));
    line.rotation.set(Math.PI / 2 + rg.tilt[0], rg.tilt[1], rg.tilt[2]);
    ringLines.add(line);
    for (let i = 0; i < rg.n; i++) items.push({ ring: ri, a: (i / rg.n) * Math.PI * 2, survivor: Math.random() < 0.26, life: 1, caught: false });
  });
  root.add(ghosts, ringLines);

  const scanner = new THREE.Group();
  scanner.add(new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.006, 4, 128), new THREE.MeshBasicMaterial({ color: PALETTE.pass })));
  scanner.add(new THREE.Mesh(new THREE.CircleGeometry(1.6, 64), new THREE.MeshBasicMaterial({ color: PALETTE.pass, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false })));
  scanner.rotation.x = Math.PI / 2;
  root.add(scanner);

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  const white = new THREE.Color(0xdfe6ef);
  let spin = 0, found = 0, sweep = 0;

  return {
    root,
    update(p, t, dt) {
      spin += dt;
      root.rotation.set(0.32, t * 0.12 + p * 1.4, 0);
      core.rotation.set(t * 0.4, t * 0.6, 0);
      sweep = smooth(0.22, 0.62, p);
      const scanY = 1.7 - sweep * 3.4;
      scanner.position.y = scanY;
      scanner.visible = sweep > 0 && sweep < 1;
      found = 0;
      items.forEach((it, i) => {
        const rg = RINGS[it.ring];
        const a = it.a + spin * rg.speed;
        v.set(Math.cos(a) * rg.r, 0, Math.sin(a) * rg.r).applyEuler(e.set(rg.tilt[0], rg.tilt[1], rg.tilt[2]));
        const passed = v.y > scanY && sweep > 0;
        // scrolling back up un-deletes, so the effect is reversible
        it.caught = passed && it.survivor;
        const target = passed && !it.survivor ? 0 : 1;
        it.life += (target - it.life) * Math.min(1, dt * 5);
        if (it.caught) found++;
        const pulse = it.caught ? 1.25 + Math.sin(t * 6 + i) * 0.15 : 1;
        s.setScalar(it.life * pulse);
        q.setFromEuler(e.set(t * 0.7 + i, t * 0.5, 0));
        m.compose(v, q, s);
        ghosts.setMatrixAt(i, m);
        ghosts.setColorAt(i, it.caught ? PALETTE.fail : c.copy(white).multiplyScalar(0.55 + 0.45 * it.life));
      });
      ghosts.instanceMatrix.needsUpdate = true;
      if (ghosts.instanceColor) ghosts.instanceColor.needsUpdate = true;
    },
    readout() {
      if (sweep <= 0) return `AUDIT · ${total} COPIES IN 4 STORES`;
      if (sweep >= 1) return `DONE · ${found} SURVIVORS FLAGGED · CITED`;
      return `SCANNING ${Math.round(sweep * 100)}% · ${found} SURVIVING`;
    },
  };
}
