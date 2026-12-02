# Akshay E V – Portfolio

Interactive 3D portfolio: a scanned 3D portrait in the hero and a live verifier pipeline (Bronze → Silver → Gold gates with a dead-letter queue).

- Static site: `index.html` + `assets/`. No build step.
- 3D: Three.js r128 from cdnjs.
- Works in light and dark mode, respects reduced motion.

## Deploy (Vercel)
Import this repo in Vercel → Framework preset **Other** → no build command → output directory: project root → Deploy.

The previous Next.js version is kept on the `legacy-nextjs` branch.
