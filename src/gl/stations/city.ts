import * as THREE from "three";
import type { Tier } from "../quality";
import type { Emblem } from "./index";
import { PALETTE, edges, smooth } from "../shared";

/** CityPulse: a low-poly city whose leads rise as heat pins (hot / warm / cold). Underneath, scraped rows fall
 *  through Bronze, Silver and Gold layers; rows that fail validation are kicked out to the dead-letter queue. */
export function city(tier: Tier): Emblem {
  const root = new THREE.Group();
  const world = new THREE.Group();
  world.position.y = 0.35;
  root.add(world);

  const G = 9, step = 0.2, half = ((G - 1) * step) / 2;
  const blds = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x1a2230, roughness: 0.75, emissive: 0x0e1422 }), G * G);
  const heights: number[] = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
  for (let i = 0; i < G * G; i++) {
    const x = (i % G) * step - half, z = Math.floor(i / G) * step - half;
    const edgeFall = 1 - Math.hypot(x, z) / (half * 1.6);
    const h = 0.05 + Math.pow(Math.random(), 2) * 0.55 * Math.max(0.2, edgeFall);
    heights.push(h);
    m.compose(v.set(x, h / 2, z), q, s.set(0.15, h, 0.15));
    blds.setMatrixAt(i, m);
  }
  world.add(blds);
  const plate = new THREE.PlaneGeometry(G * step + 0.1, G * step + 0.1);
  const base = edges(plate, PALETTE.soft, 0.5);
  base.rotation.x = -Math.PI / 2;
  world.add(base);

  // heat pins on a dozen buildings
  const HEAT = [PALETTE.fail, new THREE.Color("#ffb547"), new THREE.Color("#6fa8c9")];
  const pins = Array.from({ length: 12 }, (_, k) => ({ b: Math.floor(Math.random() * G * G), heat: k < 4 ? 0 : k < 8 ? 1 : 2, delay: Math.random() * 0.25 }));
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 4), new THREE.MeshBasicMaterial({ color: PALETTE.soft }), pins.length);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 12, 8), new THREE.MeshBasicMaterial(), pins.length);
  pins.forEach((pn, i) => heads.setColorAt(i, HEAT[pn.heat]));
  world.add(stems, heads);

  // medallion layers below the city
  const LAYERS = [
    { y: -0.3, color: new THREE.Color("#b0793f") },
    { y: -0.62, color: new THREE.Color("#b8c0c8") },
    { y: -0.94, color: new THREE.Color("#e8c547") },
  ];
  for (const L of LAYERS) {
    const g = new THREE.PlaneGeometry(1.7, 1.7);
    const fill = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: L.color, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false }));
    const line = edges(g, L.color, 0.7);
    for (const o of [fill, line]) { o.rotation.x = -Math.PI / 2; o.position.y = L.y; world.add(o); }
  }

  // rows falling through the layers
  const N = tier === 2 ? 70 : 40;
  const rows = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, vx: 0, bad: false, t: Math.random() }));
  const reset = (r: (typeof rows)[number]) => { r.x = (Math.random() - 0.5) * 1.5; r.z = (Math.random() - 0.5) * 1.5; r.y = -0.05; r.vx = 0; r.bad = Math.random() < 0.15; };
  rows.forEach(reset);
  rows.forEach((r) => (r.y = -0.05 - Math.random() * 0.9));
  const pg = new THREE.BufferGeometry();
  const pp = new Float32Array(N * 3), pc = new Float32Array(N * 3);
  pg.setAttribute("position", new THREE.BufferAttribute(pp, 3));
  pg.setAttribute("color", new THREE.BufferAttribute(pc, 3));
  const dots = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.045, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false }));
  world.add(dots);

  const counts = { bronze: 0, silver: 0, gold: 0, dlq: 0 };
  const c = new THREE.Color();

  return {
    root,
    update(p, t, dt) {
      root.rotation.set(0.5 + p * 0.15, -0.6 + t * 0.06 + p * 1.3, 0);
      pins.forEach((pn, i) => {
        const k = smooth(0.15 + pn.delay, 0.45 + pn.delay, p);
        const bx = (pn.b % G) * step - half, bz = Math.floor(pn.b / G) * step - half, top = heights[pn.b];
        const len = 0.05 + k * (0.3 + (2 - pn.heat) * 0.12);
        m.compose(v.set(bx, top + len / 2, bz), q, s.set(1, len, 1));
        stems.setMatrixAt(i, m);
        const pulse = pn.heat === 0 ? 1 + Math.sin(t * 5 + i) * 0.2 : 1;
        m.compose(v.set(bx, top + len, bz), q, s.setScalar(k * pulse + 0.0001));
        heads.setMatrixAt(i, m);
      });
      stems.instanceMatrix.needsUpdate = true;
      heads.instanceMatrix.needsUpdate = true;

      rows.forEach((r, i) => {
        r.y -= dt * 0.32;
        if (r.bad && r.y < LAYERS[1].y + 0.02) { r.vx += dt * 3.2; r.x += r.vx * dt; }
        let col: THREE.Color;
        if (r.bad && r.y < LAYERS[1].y + 0.02) col = PALETTE.fail;
        else if (r.y > LAYERS[0].y) col = PALETTE.ink;
        else if (r.y > LAYERS[1].y) col = LAYERS[0].color;
        else if (r.y > LAYERS[2].y) col = LAYERS[1].color;
        else col = PALETTE.pass;
        if (r.y < -1.15 || r.x > 1.4) {
          if (r.bad) counts.dlq++; else counts.gold++;
          counts.bronze++; if (!r.bad) counts.silver++;
          reset(r);
        }
        pp[i * 3] = r.x; pp[i * 3 + 1] = r.y; pp[i * 3 + 2] = r.z;
        c.copy(col); pc[i * 3] = c.r; pc[i * 3 + 1] = c.g; pc[i * 3 + 2] = c.b;
      });
      pg.attributes.position.needsUpdate = true;
      pg.attributes.color.needsUpdate = true;
    },
    readout() {
      return `BRONZE ${counts.bronze} → SILVER ${counts.silver} → GOLD ${counts.gold} · DLQ ${counts.dlq}`;
    },
  };
}
