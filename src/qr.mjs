// QR codes as crisp SVG, using the MIT-licensed QR encoder by Kazuhiko Arase
// (vendored in ./vendor/qr). No outside service or install needed.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const QRCode = require("./vendor/qr/index.js");
const ECL = require("./vendor/qr/QRErrorCorrectLevel.js");

export function qrSvg(text, { dark = "#1c2126", light = "#ffffff", margin = 2 } = {}) {
  const qr = new QRCode(-1, ECL.M);
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const size = n + margin * 2;
  let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + margin} ${r + margin}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="${light}"/><path d="${d}" fill="${dark}"/></svg>`;
}

export function qrMatrix(text) {
  const qr = new QRCode(-1, ECL.M);
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)));
}
