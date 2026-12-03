import sharp from "sharp";
import { mkdirSync } from "fs";

const OUT = "/home/z/my-project/public/icons";
mkdirSync(OUT, { recursive: true });

// Lucide "package-open" paths (24x24)
const PATHS = [
  "M12 22v-9",
  "M15.17 2.21a1.67 1.67 0 0 1 1.63 0L21 4.57a1.93 1.93 0 0 1 0 3.36L8.82 14.79a1.655 1.655 0 0 1-1.64 0L3 12.43a1.93 1.93 0 0 1 0-3.36z",
  "M20 13v3.87a2.06 2.06 0 0 1-1.11 1.83l-6 3.08a1.93 1.93 0 0 1-1.78 0l-6-3.08A2.06 2.06 0 0 1 4 16.87V13",
  "M21 12.43a1.93 1.93 0 0 0 0-3.36L8.83 2.2a1.64 1.64 0 0 0-1.63 0L3 4.57a1.93 1.93 0 0 0 0 3.36l12.18 6.86a1.636 1.636 0 0 0 1.63 0z",
];

function boxGroup(scale, sw, cx, cy) {
  return `<g transform="translate(${cx},${cy}) scale(${scale}) translate(-12,-12)" fill="none" stroke="#FFFFFF" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">
${PATHS.map((d) => `  <path d="${d}"/>`).join("\n")}
</g>`;
}

// "any" icon: rounded square with transparent corners
function anySvg(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#1DB65B"/><stop offset="1" stop-color="#149449"/>
</linearGradient></defs>
<rect width="512" height="512" rx="118" fill="url(#g)"/>
${boxGroup(13.5, 1.7, 256, 262)}
</svg>`;
}

// "maskable" icon: full-bleed square, content inside safe zone
function maskableSvg(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#1DB65B"/><stop offset="1" stop-color="#149449"/>
</linearGradient></defs>
<rect width="512" height="512" fill="url(#g)"/>
${boxGroup(10.5, 1.8, 256, 258)}
</svg>`;
}

const jobs = [
  ["icon-512.png", anySvg(512), 512],
  ["icon-192.png", anySvg(512), 192],
  ["maskable-512.png", maskableSvg(512), 512],
  ["maskable-192.png", maskableSvg(512), 192],
  ["apple-touch-icon.png", maskableSvg(512), 180],
  ["favicon-64.png", anySvg(512), 64],
];

for (const [name, svg, size] of jobs) {
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(`${OUT}/${name}`);
  console.log("wrote", name, size);
}
console.log("icons done");
