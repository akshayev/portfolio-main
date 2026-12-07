import "./styles/fonts.css";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/sections.css";

import { initNav } from "./ui/nav";
import { initCards } from "./ui/cards";
import { qualityTier, prefersReducedMotion, hasWebGL } from "./gl/quality";

initNav();
initCards();

const reduce = prefersReducedMotion();

const idle = (fn: () => void) =>
  "requestIdleCallback" in window ? requestIdleCallback(fn, { timeout: 1200 }) : setTimeout(fn, 200);

function boot() {
  // Content is fully usable before this point. Motion and 3D are progressive layers on top.
  if (!reduce) {
    import("./motion/scroll").then((m) => m.initMotion()).catch((e) => console.warn("[motion]", e));
  }
  const tier = qualityTier();
  if (!reduce && tier > 0 && hasWebGL()) {
    idle(() => {
      import("./gl/stage")
        .then((m) => m.startStage(tier))
        .catch((e) => console.warn("[gl] 3D layer disabled:", e));
    });
  }
}

if (document.readyState === "complete") boot();
else addEventListener("load", boot, { once: true });
