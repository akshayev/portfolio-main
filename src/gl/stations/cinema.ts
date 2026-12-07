import * as THREE from "three";
import type { Emblem } from "./index";
import { PALETTE, edges } from "../shared";

/** Theatre ordering: curved seat rows face a glowing screen. Orders travel from a seat to the counter and food
 *  travels back to that seat. Four app nodes (customer, theatre, admin, delivery) orbit the room. */
export function cinema(): Emblem {
  const root = new THREE.Group();
  const room = new THREE.Group();
  room.position.set(0, -0.1, 0.25);
  root.add(room);

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.78), new THREE.MeshBasicMaterial({ color: 0xc8ff4d, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false }));
  screen.position.set(0, 0.62, -1.15);
  const frameLine = edges(screen.geometry, 0xc8ff4d, 0.9);
  frameLine.position.copy(screen.position);
  room.add(screen, frameLine);

  const ROWS = 5, PER = 13;
  const seatGeo = new THREE.BoxGeometry(0.1, 0.09, 0.09);
  const seats = new THREE.InstancedMesh(seatGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), ROWS * PER);
  const seatPos: THREE.Vector3[] = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), e = new THREE.Euler();
  const focus = new THREE.Vector3(0, 0, -2.2);
  for (let r = 0; r < ROWS; r++) {
    const R = 1.45 + r * 0.27;
    for (let i = 0; i < PER; i++) {
      const a = (i / (PER - 1) - 0.5) * 1.05;
      const p = new THREE.Vector3(focus.x + Math.sin(a) * R, -0.5 + r * 0.13, focus.z + Math.cos(a) * R);
      seatPos.push(p);
      m.compose(p, q.setFromEuler(e.set(0, a, 0)), s);
      seats.setMatrixAt(r * PER + i, m);
      seats.setColorAt(r * PER + i, new THREE.Color(0x2a3444));
    }
  }
  room.add(seats);

  const counterGeo = new THREE.BoxGeometry(0.3, 0.22, 0.3);
  const counter = new THREE.Group();
  counter.add(new THREE.Mesh(counterGeo, new THREE.MeshStandardMaterial({ color: 0x10151d, emissive: PALETTE.pass, emissiveIntensity: 0.15 })), edges(counterGeo, PALETTE.pass));
  counter.position.set(1.35, -0.38, -0.55);
  room.add(counter);

  // orders: seat -> counter (lime ticket), counter -> seat (warm food)
  const NO = 9;
  const pulses = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 1), new THREE.MeshBasicMaterial(), NO);
  const orders = Array.from({ length: NO }, (_, k) => ({ seat: Math.floor(Math.random() * seatPos.length), t: k / NO }));
  const food = new THREE.Color("#ffb547");
  room.add(pulses);
  const lit = new Float32Array(seatPos.length);

  // the four apps as orbiting nodes
  const apps = new THREE.Group();
  const oct = new THREE.OctahedronGeometry(0.08);
  for (let i = 0; i < 4; i++) {
    const node = edges(oct, i === 0 ? PALETTE.pass : PALETTE.ink, 0.9);
    node.userData.a = (i / 4) * Math.PI * 2;
    apps.add(node);
  }
  apps.position.y = 0.95;
  root.add(apps);

  const a = new THREE.Vector3(), b = new THREE.Vector3(), mid = new THREE.Vector3();
  const dim = new THREE.Color(0x2a3444), c = new THREE.Color();
  let served = 0, placed = 0;

  return {
    root,
    update(p, t, dt) {
      root.rotation.set(0.62, -0.5 + p * 1.0 + Math.sin(t * 0.2) * 0.04, 0);
      apps.children.forEach((n, i) => {
        const ang = n.userData.a + t * 0.35;
        n.position.set(Math.cos(ang) * 1.65, Math.sin(t + i) * 0.06, Math.sin(ang) * 1.0);
        n.rotation.y = t + i;
      });
      for (let i = 0; i < lit.length; i++) lit[i] = Math.max(0, lit[i] - dt * 0.6);
      orders.forEach((o, i) => {
        const before = o.t;
        o.t += dt * 0.22;
        if (before < 0.5 && o.t >= 0.5) placed++;
        if (o.t >= 1) { o.t -= 1; served++; lit[o.seat] = 1; o.seat = Math.floor(Math.random() * seatPos.length); }
        const going = o.t < 0.5, k = going ? o.t * 2 : (o.t - 0.5) * 2;
        a.copy(going ? seatPos[o.seat] : counter.position);
        b.copy(going ? counter.position : seatPos[o.seat]);
        mid.lerpVectors(a, b, 0.5).y += 0.55;
        // quadratic bezier arc
        v.copy(a).multiplyScalar((1 - k) * (1 - k)).addScaledVector(mid, 2 * (1 - k) * k).addScaledVector(b, k * k);
        m.compose(v, q.identity(), s.setScalar(1));
        pulses.setMatrixAt(i, m);
        pulses.setColorAt(i, going ? PALETTE.pass : food);
      });
      for (let i = 0; i < lit.length; i++) seats.setColorAt(i, c.copy(dim).lerp(PALETTE.pass, lit[i]));
      pulses.instanceMatrix.needsUpdate = true;
      if (pulses.instanceColor) pulses.instanceColor.needsUpdate = true;
      if (seats.instanceColor) seats.instanceColor.needsUpdate = true;
    },
    readout() {
      return `ORDERS PLACED ${placed} · DELIVERED TO SEAT ${served}`;
    },
  };
}
