# Akshay E V – Portfolio (v3, "Signal Observatory")

Scroll-driven 3D portfolio. Content is plain, crawlable HTML; motion and 3D are progressive layers on top.

- **Hero:** my photo rebuilt from ~14–30k points that assemble into the portrait, get scanned and stamped VERIFIED, ripple under the cursor, and dissolve into the page as you scroll.
- **Selected work:** four sticky 3D stations, each a procedural model of what the project does: deletion-audit ghosts, a Bronze/Silver/Gold city pipeline, a theatre ordering flow, and a 10 ms edge CPU budget. Each has a live readout.
- **One WebGL canvas** for the whole page. World units are CSS pixels, so every 3D object is anchored to a DOM element's rect.

## Stack
Vite + TypeScript · Three.js · GSAP (ScrollTrigger, SplitText) · Lenis · self-hosted Bricolage Grotesque, Geist, JetBrains Mono.

## Mobile and fallbacks
- Quality tiers (`src/gl/quality.ts`) set point counts and pixel ratio. A frame-time probe drops resolution on slow devices.
- Phones: native touch scroll, a bottom dock nav, and full-bleed scenes followed by the case study.
- `prefers-reduced-motion`, Save-Data, low-memory devices, or no WebGL: no 3D or smooth scroll; the full content and layout still work.

## Develop
```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + build to dist/
npm run preview    # serve dist/ on http://localhost:4173
```

## Deploy (Vercel)
`vercel.json` sets the Vite framework, `npm run build` and `dist`. Live at https://portfolio-main-akshay.vercel.app (Vercel project `portfolio-main-akshay`). Social-card and canonical URLs default to it; set `SITE_URL` in Vercel if a custom domain is added.

The previous Next.js version is on the `legacy-nextjs` branch.
