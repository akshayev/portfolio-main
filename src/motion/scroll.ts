import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger, SplitText);

export let lenis: Lenis | null = null;

export function initMotion() {
  document.documentElement.classList.add("motion");

  // Smooth wheel scrolling on desktop; phones keep native touch scrolling (syncTouch off).
  lenis = new Lenis({ anchors: { offset: -60 }, lerp: 0.11, wheelMultiplier: 1 });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => lenis!.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  heroIntro();
  headings();
  reveals();
  counters();
  stepsLine();
  railPin();

  // Fonts change line breaks, and the 3D layer makes the project stations taller once it starts:
  // re-measure every trigger (pins included) whenever the page height changes.
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
  let lastH = document.body.scrollHeight;
  let tid = 0;
  new ResizeObserver(() => {
    const h = document.body.scrollHeight;
    if (Math.abs(h - lastH) < 40) return;
    lastH = h;
    clearTimeout(tid);
    tid = window.setTimeout(() => ScrollTrigger.refresh(), 120);
  }).observe(document.getElementById("main")!);
}

function heroIntro() {
  const title = document.querySelector<HTMLElement>(".title");
  if (!title) return;
  const split = SplitText.create(title, { type: "chars", mask: "chars" });
  const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
  tl.from(split.chars, { yPercent: 110, duration: 1.3, stagger: 0.045 }, 0.1)
    .from(".eyebrow", { opacity: 0, y: 14, duration: 0.8 }, 0.2)
    .from([".pitch", ".cta", ".where"], { opacity: 0, y: 24, duration: 1, stagger: 0.08 }, 0.45)
    .from(".hud", { opacity: 0, scale: 0.9, duration: 0.6, stagger: 0.12 }, 0.9);

  // If WebGL is not drawing the portrait, the stamp lands on its own.
  setTimeout(() => {
    if (!document.documentElement.classList.contains("gl-on")) document.getElementById("stamp")?.classList.add("on");
  }, 1600);

  // The hero copy drifts up and fades as the portrait dissolves.
  gsap.to(".hero-copy", {
    yPercent: -12, opacity: 0.15, ease: "none",
    scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true },
  });
}

function headings() {
  for (const h of document.querySelectorAll<HTMLElement>("h2")) {
    const split = SplitText.create(h, { type: "words,lines", mask: "lines", linesClass: "ln" });
    gsap.from(split.lines, {
      yPercent: 105, duration: 1.1, ease: "expo.out", stagger: 0.09,
      scrollTrigger: { trigger: h, start: "top 85%", once: true },
    });
  }
}

function reveals() {
  const groups: [string, gsap.TweenVars][] = [
    [".sec-lede, .kicker, .method .dim", { y: 24, opacity: 0 }],
    [".panel", { y: 60, opacity: 0 }],
    [".proof-grid > div", { y: 30, opacity: 0 }],
    [".timeline li, .skills > div, .edu", { y: 24, opacity: 0 }],
    [".contact-links, .fine", { y: 20, opacity: 0 }],
  ];
  for (const [sel, vars] of groups) {
    const els = gsap.utils.toArray<HTMLElement>(sel);
    ScrollTrigger.batch(els, {
      start: "top 88%",
      once: true,
      onEnter: (batch) => gsap.fromTo(batch, vars, { y: 0, opacity: 1, duration: 0.9, ease: "power3.out", stagger: 0.08, clearProps: "transform" }),
    });
    gsap.set(els, vars);
  }
  // cards in the rail: fade only (their transform belongs to the hover tilt)
  ScrollTrigger.batch(".card", {
    start: "top 92%", once: true,
    onEnter: (b) => gsap.fromTo(b, { opacity: 0 }, { opacity: 1, duration: 0.8, stagger: 0.07 }),
  });
  gsap.set(".card", { opacity: 0 });
}

function counters() {
  for (const el of document.querySelectorAll<HTMLElement>(".num[data-count]")) {
    const end = Number(el.dataset.count);
    if (!(end > 10)) continue; // "Top 1%" just reveals
    const fmt = new Intl.NumberFormat("en-IN");
    const o = { v: 0 };
    el.textContent = "0";
    gsap.to(o, {
      v: end, duration: 1.8, ease: "power2.out",
      onUpdate: () => { el.textContent = fmt.format(Math.round(o.v)); },
      scrollTrigger: { trigger: el, start: "top 90%", once: true },
    });
  }
}

function stepsLine() {
  const steps = document.getElementById("steps");
  if (!steps) return;
  steps.style.setProperty("--p", "0");
  ScrollTrigger.create({
    trigger: steps, start: "top 75%", end: "bottom 60%", scrub: true,
    onUpdate: (s) => steps.style.setProperty("--p", s.progress.toFixed(3)),
  });
  for (const li of steps.querySelectorAll("li")) {
    gsap.from(li, { opacity: 0.25, duration: 0.6, scrollTrigger: { trigger: li, start: "top 72%", toggleActions: "play none none reverse" } });
  }
}

function railPin() {
  const mm = gsap.matchMedia();
  // Desktop: vertical scroll drives the rail sideways. Phones keep a native swipe carousel.
  mm.add("(min-width: 821px) and (hover: hover)", () => {
    const rail = document.getElementById("rail")!;
    rail.classList.add("pinned");
    const dist = () => Math.max(0, rail.scrollWidth - rail.clientWidth);
    const tween = gsap.to(rail, {
      x: () => -dist(), ease: "none",
      scrollTrigger: { trigger: ".more-pin", start: "center center", end: () => `+=${dist()}`, pin: true, scrub: 0.6, invalidateOnRefresh: true },
    });
    return () => { rail.classList.remove("pinned"); tween.scrollTrigger?.kill(); tween.kill(); gsap.set(rail, { x: 0 }); };
  });
}
