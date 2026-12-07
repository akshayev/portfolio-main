import * as THREE from "three";
import type { Tier } from "./quality";
import { createPortrait } from "./portrait";
import type { Actor, Frame } from "./shared";
import { createDust } from "./dust";
import { createStations } from "./stations";

/**
 * One fixed full-screen canvas for the whole page.
 * World units are CSS pixels: (0,0) is the viewport centre, +y is up, and the camera distance is chosen so that
 * the z = 0 plane maps 1:1 onto the screen. Every 3D object is anchored to a DOM element's rect, so layout stays
 * in CSS (responsive, accessible) and the 3D simply follows it.
 */
export function startStage(tier: Tier) {
  const host = document.getElementById("gl")!;
  const renderer = new THREE.WebGLRenderer({ antialias: tier === 2, alpha: true, powerPreference: "high-performance" });
  let dprCap = tier === 2 ? 2 : 1.5;
  renderer.setPixelRatio(Math.min(devicePixelRatio, dprCap));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const FOV = 30;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 10000);
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x0b0d12, 1.4));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(0.4, 1, 0.8);
  scene.add(sun);

  let vw = 0, vh = 0;
  function resize() {
    vw = host.clientWidth; vh = host.clientHeight;
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh;
    camera.position.set(0, 0, vh / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    camera.near = camera.position.z * 0.1;
    camera.far = camera.position.z * 4;
    camera.updateProjectionMatrix();
  }
  resize();
  // Phones fire resize when the URL bar shows/hides; only real width changes need a hard resize.
  new ResizeObserver(resize).observe(host);

  const pointer = { x: -9999, y: -9999, moved: 0 };
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { pointer.x = e.clientX; pointer.y = e.clientY; pointer.moved = performance.now(); } }, { passive: true });

  const frame: Frame = { t: 0, dt: 0, vw, vh, pointer, tier, dpr: 1, camZ: 1 };
  const actors: Actor[] = [];
  actors.push(createDust(scene, tier));
  const portrait = createPortrait(scene, tier, () => document.documentElement.classList.add("gl-on"));
  if (portrait) actors.push(portrait);
  actors.push(...createStations(scene, tier));

  let last = performance.now();
  let slow = 0, frames = 0;
  function loop(now: number) {
    requestAnimationFrame(loop);
    if (document.hidden) { last = now; return; }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    frame.t = now / 1000; frame.dt = dt; frame.vw = vw; frame.vh = vh;
    frame.dpr = renderer.getPixelRatio(); frame.camZ = camera.position.z;
    for (const a of actors) a.update(frame);
    renderer.render(scene, camera);

    // Frame-time probe: if the first ~2 s run slow, drop resolution once.
    if (frames < 120) {
      frames++;
      if (dt > 1 / 40) slow++;
      if (frames === 120 && slow > 50 && dprCap > 1) {
        dprCap = 1;
        renderer.setPixelRatio(1);
        resize();
      }
    }
  }
  requestAnimationFrame(loop);
}
