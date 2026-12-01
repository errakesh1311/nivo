const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const inr1 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

export const rupee = (v) => "₹" + inr.format(Math.round(v || 0));
export const rupeeFine = (v) => "₹" + (Math.abs(v) < 100 ? inr1 : inr).format(v || 0);
export const compact = (v) => {
  const a = Math.abs(v || 0);
  const t = (n) => n.toFixed(1).replace(/\.0$/, "");
  if (a >= 1e7) return "₹" + t(v / 1e7) + "Cr";
  if (a >= 1e5) return "₹" + t(v / 1e5) + "L";
  if (a >= 1e4) return "₹" + t(v / 1e3) + "k";
  return rupee(v);
};
export const n0 = (v) => Math.round(v || 0).toLocaleString("en-IN");
export const pct = (r) => `${+(+r).toFixed(2)}%`;
export const fmtD = (d) => d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
export const fmtS = (d) => d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
export const fmtL = (d) => d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
export const fmtMonth = (mk, long = false) => {
  const [y, m] = mk.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-IN", long ? { month: "long", year: "numeric" } : { month: "short" });
};
export const leftText = (n) => (n <= 0 ? "Due today" : n === 1 ? "Due tomorrow" : `${n} days left`);
export const days = (n) => `${n} ${n === 1 ? "day" : "days"}`;
export const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
export const hello = () => {
  const h = new Date().getHours();
  return h < 5 ? "Hello" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};
export const initials = (name) => (String(name || "").trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "N");
export { ord } from "./core.js";
