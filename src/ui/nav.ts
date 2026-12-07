/** Solid nav after the hero, scroll-progress spine, and active-section highlighting (desktop links + mobile dock). */
export function initNav() {
  const nav = document.getElementById("nav")!;
  const spine = document.getElementById("spine")!;
  const doc = document.documentElement;
  let ticking = false;

  const update = () => {
    ticking = false;
    const max = doc.scrollHeight - doc.clientHeight;
    const y = window.scrollY;
    spine.style.transform = `scaleY(${max > 0 ? y / max : 0})`;
    nav.classList.toggle("solid", y > 40);
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();

  const links = [...document.querySelectorAll<HTMLAnchorElement>(".links a, .dock a")];
  const ids = ["work", "more", "method", "experience", "contact"];
  const sections = ids.map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const id = e.target.id;
        for (const a of links) {
          const href = a.getAttribute("href")!.slice(1);
          // the mobile dock folds Method into About (#experience)
          const match = href === id || (href === "experience" && id === "method" && a.closest(".dock"));
          a.classList.toggle("on", !!match);
          if (match) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
        }
      }
    },
    { rootMargin: "-45% 0px -50% 0px" },
  );
  sections.forEach((s) => io.observe(s));
}
