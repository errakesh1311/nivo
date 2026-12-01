// Generates the app icons in public/icons from one SVG design.
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const art = `
  <g transform="rotate(-10 256 250)">
    <rect x="112" y="150" width="288" height="184" rx="32" fill="url(#c)" stroke="#55555f" stroke-width="4"/>
    <rect x="146" y="198" width="56" height="42" rx="10" fill="#d9b45c"/>
    <rect x="146" y="280" width="128" height="18" rx="9" fill="#f5f4ef" opacity=".55"/>
    <rect x="290" y="280" width="62" height="18" rx="9" fill="#f5f4ef" opacity=".3"/>
  </g>
  <circle cx="352" cy="340" r="70" fill="url(#coin)" stroke="#09090b" stroke-width="12"/>
  <path d="M328 366 V316 L376 366 V316" fill="none" stroke="#5c430c" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>`;

const defs = `
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1c1c21"/><stop offset="1" stop-color="#050506"/></linearGradient>
    <linearGradient id="c" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a3a44"/><stop offset="1" stop-color="#16161a"/></linearGradient>
    <radialGradient id="coin" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#FFF1C2"/><stop offset=".55" stop-color="#E9C46A"/><stop offset="1" stop-color="#9C7726"/></radialGradient>
  </defs>`;

const svg = ({ radius = 0, scale = 1 } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${defs}
  <rect width="512" height="512" rx="${radius}" fill="url(#g)"/>
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)">${art}</g>
</svg>`;

const badge = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
  <path d="M30 68 V28 L66 68 V28" fill="none" stroke="#FFFFFF" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

mkdirSync("public/icons", { recursive: true });
const png = (s, size, file) => sharp(Buffer.from(s)).resize(size, size).png({ compressionLevel: 9 }).toFile(`public/icons/${file}`);

writeFileSync("public/icons/favicon.svg", svg({ radius: 112 }));
await png(svg({ radius: 112 }), 192, "icon-192.png");
await png(svg({ radius: 112 }), 512, "icon-512.png");
await png(svg({ scale: 0.78 }), 512, "maskable-512.png");
await png(svg({ scale: 0.92 }), 180, "apple-touch-icon.png");
await png(badge, 96, "badge-96.png");
console.log("icons written to public/icons");
