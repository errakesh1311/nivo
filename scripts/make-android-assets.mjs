// Source images for the Android app icon, splash screen and notification icon.
// Run: node scripts/make-android-assets.mjs && npx capacitor-assets generate --android (see README).
import { mkdirSync } from "node:fs";
import sharp from "sharp";

// Same artwork as the web icons (scripts/make-icons.mjs), on a 512 box.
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
// The artwork spans roughly x 100..430, y 110..420 of the 512 box: centre it, then scale.
const placed = (scale) => `<g transform="translate(256 256) scale(${scale}) translate(-265 -265)">${art}</g>`;
const svg = (body, bg = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${defs}${bg}${body}</svg>`;
const BG = `<rect width="512" height="512" fill="url(#g)"/>`;

mkdirSync("assets", { recursive: true });
const png = (s, size, file) => sharp(Buffer.from(s)).resize(size, size).png({ compressionLevel: 9 }).toFile(file);

// Full icon (legacy launchers) and adaptive icon layers. capacitor-assets already insets the
// foreground to the adaptive safe zone, so the artwork fills its own canvas.
await png(svg(placed(1.05), BG), 1024, "assets/icon-only.png");
await png(svg(placed(1.05)), 1024, "assets/icon-foreground.png");
await png(svg("", BG), 1024, "assets/icon-background.png");
const splash = (size) =>
  sharp({ create: { width: size, height: size, channels: 4, background: "#09090b" } })
    .composite([{ input: Buffer.from(svg(placed(0.9))), top: Math.round(size / 2 - 300), left: Math.round(size / 2 - 300), density: 72 * (600 / 512) }])
    .png({ compressionLevel: 9 });
await splash(2732).toFile("assets/splash.png");
await splash(2732).toFile("assets/splash-dark.png");

// Android 12+ splash icon: shown on a 288dp canvas and cropped to its central 192dp circle.
mkdirSync("android/app/src/main/res/drawable-nodpi", { recursive: true });
await png(svg(placed(0.62)), 576, "android/app/src/main/res/drawable-nodpi/ic_splash_nivo.png");

// Notification status-bar icon: white "N" on transparent, per density.
const stat = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M7 18V6l10 12V6" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
for (const [dir, px] of [["mdpi", 24], ["hdpi", 36], ["xhdpi", 48], ["xxhdpi", 72], ["xxxhdpi", 96]]) {
  const out = `android/app/src/main/res/drawable-${dir}`;
  mkdirSync(out, { recursive: true });
  await png(stat, px, `${out}/ic_stat_nivo.png`);
}
console.log("android assets written");
