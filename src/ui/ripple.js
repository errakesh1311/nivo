// Material ripple: a circle that grows from the touch point on buttons, list rows and cards.
const SEL = "button:not(:disabled), a.li, a.link, a.pop, a.btn";

export function installRipple() {
  if (typeof document === "undefined") return;
  document.addEventListener(
    "pointerdown",
    (e) => {
      let el = e.target.closest(SEL);
      if (!el) return;
      if (el.classList.contains("tb")) el = el.querySelector(".ind") || el;
      if (getComputedStyle(el).position === "static") return;
      const r = el.getBoundingClientRect();
      const size = Math.max(r.width, r.height) * 2.2;
      const s = document.createElement("span");
      s.className = "ripple";
      s.setAttribute("aria-hidden", "true");
      s.style.width = s.style.height = `${size}px`;
      s.style.left = `${e.clientX - r.left - size / 2}px`;
      s.style.top = `${e.clientY - r.top - size / 2}px`;
      el.appendChild(s);
      setTimeout(() => s.remove(), 550);
    },
    { passive: true },
  );
}
