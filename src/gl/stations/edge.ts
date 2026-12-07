import * as THREE from "three";
import type { Emblem } from "./index";
import { PALETTE, smooth } from "../shared";

/** Edge budget: a globe of edge locations inside a CPU gauge with a hard 10 ms limit.
 *  First half of the scroll replays the spike: server rendering blows the limit and requests get killed (coral).
 *  Second half: static pages, the Worker barely runs and every request passes (lime). Real measured numbers. */
export function edge(): Emblem {
  const root = new THREE.Group();
  const globe = new THREE.Group();
  root.add(globe);
  globe.add(new THREE.Mesh(new THREE.SphereGeometry(0.78, 32, 24), new THREE.MeshBasicMaterial({ color: 0x07080b })));
  globe.add(new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(0.8, 2)), new THREE.LineBasicMaterial({ color: PALETTE.soft, transparent: true, opacity: 0.28 })));

  const NODES = 16;
  const nodes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: PALETTE.pass }), NODES);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
  const nodeDirs = Array.from({ length: NODES }, () => new THREE.Vector3().randomDirection());
  globe.add(nodes);

  // gauge: 0..12 ms around the circle, the 10 ms limit marked in coral
  const MAX = 12, LIMIT = 10;
  const gauge = new THREE.Group();
  gauge.rotation.z = -Math.PI / 2;
  gauge.scale.x = -1; // run clockwise from the top
  root.add(gauge);
  gauge.add(new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.01, 6, 160), new THREE.MeshBasicMaterial({ color: PALETTE.soft, transparent: true, opacity: 0.35 })));
  const U = { uFill: { value: 0 }, uColor: { value: PALETTE.pass.clone() } };
  gauge.add(new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.03, 8, 200), new THREE.ShaderMaterial({
    uniforms: U, transparent: true,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uFill; uniform vec3 uColor; varying vec2 vUv;
      void main(){ if (vUv.x > uFill) discard; gl_FragColor = vec4(uColor, 0.95);
      #include <colorspace_fragment>
      }`,
  })));
  const tick = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.03), new THREE.MeshBasicMaterial({ color: PALETTE.fail }));
  const la = (LIMIT / MAX) * Math.PI * 2;
  tick.position.set(Math.cos(la) * 1.15, Math.sin(la) * 1.15, 0);
  tick.rotation.z = la;
  gauge.add(tick);

  // incoming requests
  const NR = 14;
  const reqs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.035, 0.035, 0.16), new THREE.MeshBasicMaterial(), NR);
  const flights = Array.from({ length: NR }, (_, i) => ({ dir: new THREE.Vector3().randomDirection(), t: i / NR }));
  root.add(reqs);

  let cpu = 0, killed = 0, mode: "ssr" | "static" = "ssr";
  const c = new THREE.Color();
  const look = new THREE.Object3D();

  return {
    root,
    update(p, t, dt) {
      globe.rotation.set(0.3, t * 0.15, 0);
      mode = p < 0.5 ? "ssr" : "static";
      // SSR: a homepage-weight page measured 15 ms median, 42 ms with middleware. Static: Worker not invoked; API ~0-3 ms.
      const goal = mode === "ssr" ? 8 + smooth(0.08, 0.38, p) * 34 + Math.sin(t * 9) * 1.5 : 1.5 + Math.abs(Math.sin(t * 3)) * 1.5;
      cpu += (goal - cpu) * Math.min(1, dt * 4);
      killed = mode === "ssr" ? Math.round(smooth(0.18, 0.42, p) * 30) : 0;
      const over = cpu > LIMIT;
      U.uFill.value = Math.min(1, cpu / MAX);
      U.uColor.value.copy(over ? PALETTE.fail : PALETTE.pass);
      if (over) U.uColor.value.multiplyScalar(0.8 + 0.2 * Math.sin(t * 20));

      nodeDirs.forEach((d, i) => {
        v.copy(d).multiplyScalar(0.81);
        m.compose(v, q, s.setScalar(1 + 0.4 * Math.sin(t * 3 + i)));
        nodes.setMatrixAt(i, m);
      });
      nodes.instanceMatrix.needsUpdate = true;

      flights.forEach((f, i) => {
        f.t += dt * 0.45;
        if (f.t > 1) { f.t -= 1; f.dir.randomDirection(); }
        const k = f.t;
        let dist: number, scale = 1;
        if (mode === "ssr") {
          dist = 2.4 - Math.min(k, 0.7) * (1.55 / 0.7); // stops at the surface
          if (k > 0.7) scale = 1 + (k - 0.7) * 10;     // ...and bursts: killed
          c.copy(k > 0.7 ? PALETTE.fail : PALETTE.ink);
        } else {
          dist = 2.4 - k * 2.4;                         // flies straight through
          c.copy(PALETTE.pass);
        }
        v.copy(f.dir).multiplyScalar(dist);
        look.position.copy(v);
        look.lookAt(0, 0, 0);
        look.scale.setScalar(k > 0.95 ? 0.0001 : scale);
        look.updateMatrix();
        reqs.setMatrixAt(i, look.matrix);
        reqs.setColorAt(i, c);
      });
      reqs.instanceMatrix.needsUpdate = true;
      if (reqs.instanceColor) reqs.instanceColor.needsUpdate = true;
    },
    readout() {
      return mode === "ssr"
        ? `SERVER-RENDERED · CPU ${cpu.toFixed(0)} ms / 10 · KILLED ${killed}/30`
        : `STATIC-FIRST · PAGES SKIP THE WORKER · API ${cpu.toFixed(0)} ms · KILLED 0`;
    },
  };
}
