import * as THREE from "three";
import type { Tier } from "../quality";
import { type Actor, type Frame, onScreen, rectToWorld } from "../shared";
import { ghost } from "./ghost";
import { city } from "./city";
import { cinema } from "./cinema";
import { edge } from "./edge";

/** A station emblem lives in unit space (roughly radius 1.6) and is told its scroll progress p in [0, 1]. */
export interface Emblem {
  root: THREE.Object3D;
  update(p: number, t: number, dt: number): void;
  readout?(): string;
}

const BUILDERS: ((tier: Tier) => Emblem)[] = [ghost, city, cinema, edge];

export function createStations(scene: THREE.Scene, tier: Tier): Actor[] {
  const actors: Actor[] = [];
  for (const station of document.querySelectorAll<HTMLElement>(".station[data-station]")) {
    const fig = station.querySelector<HTMLElement>(".station-fig");
    const make = BUILDERS[Number(station.dataset.station)];
    if (!fig || !make) continue;

    const emblem = make(tier);
    const holder = new THREE.Group();
    holder.add(emblem.root);
    holder.visible = false;
    scene.add(holder);

    const out = document.createElement("span");
    out.className = "fig-readout";
    fig.appendChild(out);
    let lastText = "";
    let shown = 0;
    let sticky = false, stickyTop = 0, padBottom = 0;
    const measure = () => {
      const cs = getComputedStyle(fig);
      sticky = cs.position === "sticky";
      stickyTop = parseFloat(cs.top) || 0;
      padBottom = parseFloat(getComputedStyle(station).paddingBottom) || 0;
    };
    measure();
    addEventListener("resize", measure);
    new MutationObserver(measure).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    actors.push({
      update(f: Frame) {
        const fr = fig.getBoundingClientRect();
        // hidden figure (no-GL layout on phones) or off-screen: skip all work
        if (fr.height === 0 || !onScreen(fr, f.vh, 80)) { holder.visible = false; shown = 0; return; }
        // Desktop: the figure is sticky, so progress runs while it is pinned.
        // Phones: the figure scrolls normally, so progress runs while it crosses the screen.
        let p: number;
        if (sticky) {
          const sr = station.getBoundingClientRect();
          p = (stickyTop - sr.top) / Math.max(1, sr.height - padBottom - fr.height);
        } else {
          p = (f.vh - fr.top) / (f.vh + fr.height);
        }
        p = THREE.MathUtils.clamp(p, 0, 1);
        const w = rectToWorld(fr, f.vw, f.vh);
        shown += (1 - shown) * Math.min(1, f.dt * 3);
        const s = Math.min(w.w, w.h) * (w.w < 560 ? 0.25 : 0.3) * (0.85 + 0.15 * shown);
        holder.visible = true;
        holder.position.set(w.x, w.y, 0);
        holder.scale.setScalar(s);
        emblem.update(p, f.t, f.dt);
        const text = emblem.readout?.() ?? "";
        if (text !== lastText) { out.textContent = text; lastText = text; }
      },
    });
  }
  return actors;
}

