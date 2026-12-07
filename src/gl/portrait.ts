import * as THREE from "three";
import type { Tier } from "./quality";
import { type Actor, type Frame, PALETTE, rectToWorld } from "./shared";

/*
 * The hero portrait, built from the real photo:
 *  1. points sampled from the photo fly in from a data cloud and assemble into the face
 *  2. a lime scan beam sweeps down and reveals the crisp photo (with a slight depth bulge), then stamps VERIFIED
 *  3. the cursor ripples the points; a tap or click re-runs the scan
 *  4. scrolling away dissolves the face back into particles that drift down into the page
 */

// Shared depth model so the points and the photo mesh bulge identically. u, v in [-0.5, 0.5].
const DEPTH_GLSL = /* glsl */ `
float depthAt(vec2 uv, float lum) {
  float face = exp(-(pow(uv.x / 0.26, 2.0) + pow((uv.y - 0.14) / 0.30, 2.0)));
  float body = 0.35 * (1.0 - min(1.0, abs(uv.x) * 2.0)) * step(uv.y, -0.12);
  return face * 0.13 + body * 0.06 + lum * 0.025;
}`;

export function createPortrait(scene: THREE.Scene, tier: Tier, onReady: () => void): Actor | null {
  const fig = document.getElementById("portrait");
  const img = fig?.querySelector("img");
  const hero = document.getElementById("top");
  const stamp = document.getElementById("stamp");
  if (!fig || !img || !hero) return null;

  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  const U = {
    uTime: { value: 0 },
    uAssemble: { value: 0 },
    uScan: { value: 0 },
    uDissolve: { value: 0 },
    uSize: { value: new THREE.Vector2(1, 1) },
    uMouse: { value: new THREE.Vector3(0, 0, 0) },
    uPointSize: { value: 2 },
    uCamZ: { value: 1000 },
    uPass: { value: PALETTE.pass.clone() },
    uFail: { value: PALETTE.fail.clone() },
    map: { value: null as THREE.Texture | null },
  };

  let points: THREE.Points | null = null;
  let photo: THREE.Mesh | null = null;
  let cols = 1;
  let readyAt = -1;

  const build = () => {
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const target = tier === 2 ? 30000 : 14000;
    const cells = target / 0.62; // ~62% of the cutout is opaque
    cols = Math.round(Math.sqrt(cells * (iw / ih)));
    const rows = Math.round(cols * (ih / iw));
    const cv = document.createElement("canvas");
    cv.width = cols; cv.height = rows;
    const ctx = cv.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, cols, rows);
    const px = ctx.getImageData(0, 0, cols, rows).data;

    const pos: number[] = [], col: number[] = [], rnd: number[] = [];
    const lin = new THREE.Color();
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = (y * cols + x) * 4;
        if (px[i + 3] < 140) continue;
        const r = px[i] / 255, g = px[i + 1] / 255, b = px[i + 2] / 255;
        pos.push((x + 0.5) / cols - 0.5, 0.5 - (y + 0.5) / rows, 0.2126 * r + 0.7152 * g + 0.0722 * b);
        lin.setRGB(r, g, b, THREE.SRGBColorSpace);
        col.push(lin.r, lin.g, lin.b);
        rnd.push(Math.random(), Math.random(), Math.random(), Math.random());
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); // xy = uv, z = luminance
    geo.setAttribute("aColor", new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute("aRand", new THREE.Float32BufferAttribute(rnd, 4));

    const pmat = new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        uniform float uTime, uAssemble, uScan, uDissolve, uPointSize, uCamZ;
        uniform vec2 uSize; uniform vec3 uMouse, uPass;
        attribute vec3 aColor; attribute vec4 aRand;
        varying vec3 vColor; varying float vAlpha;
        ${DEPTH_GLSL}
        void main() {
          vec2 uv = position.xy; float lum = position.z;
          vec3 target = vec3(uv * uSize, depthAt(uv, lum) * uSize.x);
          vec3 start = (aRand.xyz - 0.5) * vec3(uSize.x * 3.2, uSize.y * 2.4, uSize.x * 2.4);
          float k = clamp(uAssemble * 1.7 - aRand.w * 0.7, 0.0, 1.0);
          k = 1.0 - pow(1.0 - k, 3.0);
          vec3 p = mix(start, target, k);
          p.z += sin(uTime * 1.6 + aRand.w * 40.0) * 1.5;

          vec2 dm = p.xy - uMouse.xy;
          float push = uMouse.z * exp(-dot(dm, dm) / (uSize.x * uSize.x * 0.018));
          p.xy += normalize(dm + 0.0001) * push * uSize.x * 0.07;
          p.z += push * uSize.x * 0.12;

          float d = clamp(uDissolve * 1.6 - aRand.w * 0.6, 0.0, 1.0);
          d = d * d;
          p += vec3((aRand.x - 0.5) * uSize.x * 1.6, -uSize.y * (0.35 + aRand.y * 0.9), (aRand.z - 0.3) * uSize.x * 1.4) * d;

          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uPointSize * (1.0 + push * 1.2 + d * 0.8) * (uCamZ / -mv.z);

          // Dark pixels (the black shirt, hair) become a lime hologram so they still read on a black page.
          vec3 c = mix(aColor, uPass * 0.55, smoothstep(0.22, 0.02, lum) * 0.7);
          vColor = mix(uPass, c, k);
          float scanned = step(0.5 - uScan, uv.y); // rows the beam has passed (it moves top to bottom)
          float settle = mix(1.0, 0.1, scanned * k);  // once the photo shows, points fade to a faint shimmer
          float frame = smoothstep(-0.5, -0.26, uv.y) * smoothstep(-0.5, -0.42, uv.x) * smoothstep(0.5, 0.42, uv.x);
          vAlpha = mix(settle, 1.0, max(push, d)) * (1.0 - d * 0.85) * (0.35 + 0.65 * k) * mix(frame, 1.0, d);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vColor; varying float vAlpha;
        void main() {
          vec2 c = gl_PointCoord - 0.5; float r = dot(c, c);
          if (r > 0.25) discard;
          gl_FragColor = vec4(vColor, vAlpha * smoothstep(0.25, 0.05, r));
          #include <colorspace_fragment>
        }`,
    });
    points = new THREE.Points(geo, pmat);
    points.frustumCulled = false;

    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    U.map.value = tex;
    const mmat = new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `
        uniform vec2 uSize; varying vec2 vUv;
        ${DEPTH_GLSL}
        void main() {
          vUv = uv; vec2 c = uv - 0.5;
          vec3 p = vec3(c * uSize, depthAt(c, 0.3) * uSize.x - 2.0);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D map; uniform float uScan, uDissolve, uTime; uniform vec3 uPass;
        varying vec2 vUv;
        void main() {
          vec4 c = texture2D(map, vUv);
          float line = 1.0 - uScan;               // beam position in uv.y (1 = top)
          float shown = smoothstep(line - 0.004, line + 0.004, vUv.y);
          float beam = smoothstep(0.018, 0.0, abs(vUv.y - line)) * step(0.001, uScan) * step(uScan, 0.999);
          // fine horizontal scanlines + a lime edge glow on the silhouette
          float scan = 0.94 + 0.06 * sin(vUv.y * 900.0 + uTime * 6.0);
          vec3 rgb = c.rgb * scan;
          float edge = smoothstep(0.9, 0.2, c.a) * c.a;
          rgb += uPass * (edge * 0.9 + beam * 1.4);
          float fade = 1.0 - smoothstep(0.02, 0.3, uDissolve);
          float frame = smoothstep(0.0, 0.24, vUv.y) * smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
          gl_FragColor = vec4(rgb, (c.a * shown + beam * c.a) * fade * frame);
          #include <colorspace_fragment>
        }`,
    });
    photo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 48, 48), mmat);
    photo.frustumCulled = false;
    group.add(photo, points);
    group.visible = true;
    readyAt = performance.now() / 1000;
    onReady();
  };

  (img.decode ? img.decode() : Promise.resolve()).then(build, build);

  // tap / click re-runs the scan and ripples where you touched
  let tapAt = -10;
  const tap = { x: 0, y: 0 };
  fig.addEventListener("click", (e) => {
    tap.x = e.clientX; tap.y = e.clientY; tapAt = performance.now() / 1000;
    if (readyAt > 0) { readyAt = performance.now() / 1000 - 1.9; stamp?.classList.remove("on"); }
  });

  const box = { x: 0, y: 0, w: 1, h: 1 };
  let mouseStr = 0, rotY = 0, rotX = 0;

  return {
    update(f: Frame) {
      if (!points) return;
      const heroRect = hero.getBoundingClientRect();
      const dissolve = THREE.MathUtils.clamp(-heroRect.top / (heroRect.height * 0.75), 0, 1);
      group.visible = dissolve < 1 && heroRect.bottom > -f.vh * 0.2;
      if (!group.visible) return;

      // fit the photo inside the figure the way object-fit: contain + bottom does
      const r = fig.getBoundingClientRect();
      const ar = img.naturalWidth / img.naturalHeight;
      let w = r.width, h = r.width / ar;
      if (h > r.height) { h = r.height; w = h * ar; }
      const wr = rectToWorld(r, f.vw, f.vh);
      box.x = wr.x; box.y = wr.y - (r.height - h) / 2; box.w = w; box.h = h;
      group.position.set(box.x, box.y, 0);
      U.uSize.value.set(w, h);
      U.uCamZ.value = f.camZ;
      U.uPointSize.value = (w / cols) * 1.6 * f.dpr;

      const age = f.t - readyAt;
      U.uTime.value = f.t;
      U.uAssemble.value = Math.min(1, age / 2.2);
      U.uScan.value = THREE.MathUtils.clamp((age - 1.9) / 1.6, 0, 1);
      if (age > 3.5) stamp?.classList.add("on");
      U.uDissolve.value = dissolve;

      // cursor (or the last tap) ripples the points, in the group's local space
      const recentMouse = performance.now() - f.pointer.moved < 1200;
      const tapped = f.t - tapAt < 0.9;
      const px = tapped ? tap.x : f.pointer.x, py = tapped ? tap.y : f.pointer.y;
      const lx = px - f.vw / 2 - box.x, ly = f.vh / 2 - py - box.y;
      const inside = Math.abs(lx) < w * 0.7 && Math.abs(ly) < h * 0.6;
      const goal = (recentMouse || tapped) && inside ? 1 : 0;
      mouseStr += (goal - mouseStr) * Math.min(1, f.dt * 6);
      U.uMouse.value.set(lx, ly, mouseStr);

      // gentle tilt toward the cursor; phones get a slow idle sway
      const fine = f.pointer.moved > 0;
      const ty = fine ? ((f.pointer.x / f.vw) - 0.5) * 0.4 : Math.sin(f.t * 0.5) * 0.12;
      const tx = fine ? ((f.pointer.y / f.vh) - 0.5) * 0.18 : Math.sin(f.t * 0.37) * 0.04;
      rotY += (ty - rotY) * Math.min(1, f.dt * 3);
      rotX += (tx - rotX) * Math.min(1, f.dt * 3);
      group.rotation.set(rotX, rotY + dissolve * 0.5, 0);
    },
  };
}
