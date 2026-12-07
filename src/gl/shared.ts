import * as THREE from "three";
import type { Tier } from "./quality";

export interface Frame {
  t: number;
  dt: number;
  vw: number;
  vh: number;
  pointer: { x: number; y: number; moved: number };
  tier: Tier;
  dpr: number;
  camZ: number;
}
export interface Actor {
  update(f: Frame): void;
}

export const PALETTE = {
  pass: new THREE.Color("#c8ff4d"),
  fail: new THREE.Color("#ff5a3c"),
  ink: new THREE.Color("#ece8df"),
  soft: new THREE.Color("#7d8794"),
  fog: new THREE.Color("#0e1422"),
};

/** DOM rect -> world-space centre and size (px). */
export function rectToWorld(r: DOMRect, vw: number, vh: number) {
  return { x: r.left + r.width / 2 - vw / 2, y: vh / 2 - (r.top + r.height / 2), w: r.width, h: r.height };
}
export const onScreen = (r: DOMRect, vh: number, margin = 0) => r.bottom > -margin && r.top < vh + margin;

/* small helpers for the station emblems */
export const smooth = (a: number, b: number, x: number) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export function edges(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, opacity = 1) {
  return new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }));
}
