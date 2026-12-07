import * as THREE from "three";
import type { Tier } from "./quality";
import { type Actor, type Frame, PALETTE } from "./shared";

/** Ambient "data dust": a slow field of points that parallaxes against the page as you scroll. */
export function createDust(scene: THREE.Scene, tier: Tier): Actor {
  const N = tier === 2 ? 900 : 420;
  const pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = Math.random() - 0.5;
    pos[i * 3 + 1] = Math.random();
    pos[i * 3 + 2] = Math.random();
    seed[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const U = {
    uView: { value: new THREE.Vector2(1, 1) }, uScroll: { value: 0 }, uTime: { value: 0 },
    uDpr: { value: 1 }, uCamZ: { value: 1000 }, uPass: { value: PALETTE.pass }, uInk: { value: PALETTE.soft },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform vec2 uView; uniform float uScroll, uTime, uDpr, uCamZ; uniform vec3 uPass, uInk;
      attribute float aSeed; varying vec3 vC; varying float vA;
      void main() {
        float depth = position.z;                         // 0 far .. 1 near
        float speed = mix(0.05, 0.35, depth);            // nearer dust moves faster: parallax
        float y = fract(position.y + uScroll * speed / uView.y + uTime * 0.004 * (0.5 + aSeed));
        vec3 p = vec3(position.x * uView.x * 1.3 + sin(uTime * 0.2 + aSeed * 20.0) * 12.0,
                      (0.5 - y) * uView.y * 1.4, mix(-uCamZ * 0.9, uCamZ * 0.25, depth));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = mix(1.0, 2.6, depth) * uDpr * (uCamZ / -mv.z);
        vC = aSeed > 0.86 ? uPass : uInk;
        vA = mix(0.15, 0.55, depth) * (0.6 + 0.4 * sin(uTime * 1.5 + aSeed * 50.0));
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vC; varying float vA;
      void main() { vec2 c = gl_PointCoord - 0.5; if (dot(c, c) > 0.25) discard; gl_FragColor = vec4(vC, vA);
        #include <colorspace_fragment>
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = -1;
  scene.add(pts);
  return {
    update(f: Frame) {
      U.uView.value.set(f.vw, f.vh);
      U.uScroll.value = scrollY;
      U.uTime.value = f.t;
      U.uDpr.value = f.dpr;
      U.uCamZ.value = f.camZ;
    },
  };
}
