// THE WORLD TODAY — v2
// Sum up 3 December's world news in one image.
// Pure Node 22 stdlib. Hand-written PNG encoder. Fully deterministic:
// no clock, no randomness, no network. Two runs = byte-identical output.
//
// Facts verified by fresh research on 3 Dec 2026 (afternoon, WIB):
// - HERO: Kim leaves Beijing; summit outcome published 3 Dec. Xi pledges
//   closer party ties; denuclearisation absent from both sides' statements.
// - Kyiv mall: 4 killed, 7 hurt (Reuters, updated figure, 3 Dec).
// - Riyadh: Houthi cruise missile intercepted, debris hits Olaya tower,
//   4 hurt (2 Saudi, 2 Egyptian), 3 Dec.
// - Nizhnekamsk: massive drone attack on industrial zone, mayor says, 3 Dec.
// - Odesa: Russia says it hit two cargo vessels (unverified), 3 Dec.
// - Kharkiv: 9 hurt in overnight strike (Reuters, 3 Dec).
// - Nvidia: Jensen Huang faces Senate Banking Committee hearing, 3 Dec;
//   written testimony dated 3 Dec 2026.
// - LA floods: third body found in submerged car on the morning of 3 Dec;
//   100+ rescues; 10 in. rain in Thousand Oaks.
// - India: Rajya Sabha votes 3 Dec on delimitation + 33% women's quota;
//   Lok Sabha 543 -> 850 seats.
// - Israel: Bennett rules out a minority government backed by Arab parties
//   on 3 Dec; Eisenkot's path narrows; deadline Sunday 6 Dec.
// - Sudan: UAE quit the Quad (announced 2 Dec); Rubio urges a 60-90 day
//   humanitarian ceasefire in Brussels, 3 Dec.
// - Oil: Brent near $96, third day up as Gulf shipping attacks mount, 3 Dec.
// - Chess: match at halfway on 3 Dec; Sindarov leads 4.5-2.5; Game 8 today.
// Items first reported before 3 Dec are marked with their date in the grid.

import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || "out";

// ---------------------------------------------------------------- canvas
const img = Buffer.alloc(W * H * 4);
type RGB = [number, number, number];
const C = {
  paper: [247, 242, 231] as RGB,
  ink: [20, 24, 31] as RGB,
  navy: [14, 42, 71] as RGB,
  navy2: [23, 63, 102] as RGB,
  red: [179, 32, 44] as RGB,
  gold: [201, 162, 39] as RGB,
  grey: [110, 108, 100] as RGB,
  line: [201, 194, 174] as RGB,
  white: [255, 255, 255] as RGB,
  skyDay: [168, 205, 227] as RGB,
  skyDusk: [247, 183, 110] as RGB,
  skyNight: [24, 34, 58] as RGB,
};

function px(x: number, y: number, c: RGB): void {
  const xi = x | 0, yi = y | 0;
  if (xi < 0 || yi < 0 || xi >= W || yi >= H) return;
  const o = (yi * W + xi) * 4;
  img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2]; img[o + 3] = 255;
}
function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, c);
}
function hline(x: number, y: number, w: number, c: RGB): void { rect(x, y, w, 1, c); }
function vline(x: number, y: number, h: number, c: RGB): void { rect(x, y, 1, h, c); }
function line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, x = x0, y = y0;
  for (;;) {
    px(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}
function circle(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = -r; y <= r; y++) {
    const half = Math.floor(Math.sqrt(r * r - y * y));
    for (let x = -half; x <= half; x++) px(cx + x, cy + y, c);
  }
}
function ring(cx: number, cy: number, r: number, c: RGB): void {
  for (let a = 0; a < 360; a += 4) {
    const rad = (a * Math.PI) / 180;
    px(cx + Math.round(Math.cos(rad) * r), cy + Math.round(Math.sin(rad) * r), c);
  }
}
function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
  const minY = Math.min(y0, y1, y2), maxY = Math.max(y0, y1, y2);
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    const edges: [number, number, number, number][] = [[x0, y0, x1, y1], [x1, y1, x2, y2], [x2, y2, x0, y0]];
    for (const [ax, ay, bx, by] of edges) {
      if ((ay <= y && by > y) || (by <= y && ay > y)) {
        xs.push(ax + ((y - ay) * (bx - ax)) / (by - ay));
      }
    }
    if (xs.length >= 2) {
      const a = Math.min(...xs), b = Math.max(...xs);
      for (let x = Math.ceil(a); x <= Math.floor(b); x++) px(x, y, c);
    }
  }
}
function lerp(a: RGB, b: RGB, t: number): RGB {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}
function sky(x: number, y: number, w: number, h: number, top: RGB, bot: RGB): void {
  for (let j = 0; j < h; j++) rect(x, y + j, w, 1, lerp(top, bot, j / Math.max(1, h - 1)));
}
function sun(x: number, y: number, r: number, c: RGB): void { circle(x, y, r, c); ring(x, y, r + 2, c); }
function cloud(x: number, y: number, s: number, c: RGB): void {
  circle(x, y, s, c); circle(x + s, y - 2, Math.round(s * 0.8), c);
  circle(x + s * 2, y, s, c); circle(x + s, y + 2, Math.round(s * 0.9), c);
}
function smoke(x: number, y: number, s: number, c: RGB): void {
  circle(x, y, s, c); circle(x + s, y - s, Math.round(s * 0.8), c);
  circle(x + s * 2, y - s * 2, Math.round(s * 0.7), c);
}
function waves(x: number, y: number, w: number, c1: RGB, c2: RGB): void {
  rect(x, y, w, 14, c1);
  for (let i = 0; i < w; i += 12) {
    line(x + i, y + 4, x + i + 6, y + 4, c2);
    line(x + i + 3, y + 9, x + i + 9, y + 9, c2);
  }
}
function building(x: number, y: number, w: number, h: number, c: RGB, win: RGB, lit: number): void {
  rect(x, y, w, h, c);
  const cols = Math.max(1, Math.floor(w / 10)), rows = Math.max(1, Math.floor(h / 12));
  for (let r = 0; r < rows; r++) for (let col = 0; col < cols; col++) {
    const wx = x + 3 + col * 10, wy = y + 4 + r * 12;
    if ((r * 7 + col * 3 + lit) % 3 !== 0) rect(wx, wy, 5, 7, win);
  }
}
function person(x: number, y: number, s: number, shirt: RGB, skin: RGB, pants: RGB): void {
  circle(x, y, Math.round(3 * s), skin);
  rect(x - Math.round(3 * s), y + Math.round(3 * s), Math.round(6 * s), Math.round(7 * s), shirt);
  rect(x - Math.round(3 * s), y + Math.round(10 * s), Math.round(6 * s), Math.round(7 * s), pants);
}
function flagPole(x: number, y: number, h: number): void { vline(x, y, h, C.ink); }
function flagNK(x: number, y: number, w: number, h: number): void {
  // North Korea: blue-white-red-white-blue bands, red star
  const b = Math.max(1, Math.round(h / 6));
  rect(x, y, w, b, [0, 47, 108]); rect(x, y + b, w, b, C.white);
  rect(x, y + 2 * b, w, 2 * b, [206, 17, 38]); rect(x, y + 4 * b, w, b, C.white);
  rect(x, y + 5 * b, w, b, [0, 47, 108]);
  circle(x + Math.round(w * 0.32), y + Math.round(h / 2), Math.max(2, Math.round(h * 0.16)), C.white);
}
function flagCN(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [222, 41, 16]);
  const s = Math.max(2, Math.round(h * 0.22));
  circle(x + Math.round(w * 0.22), y + Math.round(h * 0.28), s, [255, 222, 0]);
  circle(x + Math.round(w * 0.55), y + Math.round(h * 0.2), Math.max(1, Math.round(s * 0.4)), [255, 222, 0]);
  circle(x + Math.round(w * 0.62), y + Math.round(h * 0.42), Math.max(1, Math.round(s * 0.4)), [255, 222, 0]);
}

// ---------------------------------------------------------------- 5x7 font
// Rows are 5-bit values, bit 4 = leftmost pixel. ALL CAPS + digits + punctuation.
const FONT: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
  "0": [14, 17, 19, 21, 25, 17, 14], "1": [4, 12, 4, 4, 4, 4, 14],
  "2": [14, 17, 1, 2, 4, 8, 31], "3": [31, 2, 4, 2, 1, 17, 14],
  "4": [2, 6, 10, 18, 31, 2, 2], "5": [31, 16, 30, 1, 1, 17, 14],
  "6": [6, 8, 16, 30, 17, 17, 14], "7": [31, 1, 2, 4, 8, 8, 8],
  "8": [14, 17, 17, 14, 17, 17, 14], "9": [14, 17, 17, 15, 1, 2, 12],
  " ": [0, 0, 0, 0, 0, 0, 0], ".": [0, 0, 0, 0, 0, 12, 12],
  ",": [0, 0, 0, 0, 12, 4, 8], ":": [0, 12, 12, 0, 12, 12, 0],
  ";": [0, 12, 12, 0, 12, 4, 8], "'": [4, 4, 8, 0, 0, 0, 0],
  "-": [0, 0, 0, 14, 0, 0, 0], "/": [1, 2, 2, 4, 8, 8, 16],
  "(": [2, 4, 8, 8, 8, 4, 2], ")": [8, 4, 2, 2, 2, 4, 8],
  "%": [25, 26, 2, 4, 8, 11, 19], "+": [0, 4, 4, 31, 4, 4, 0],
  "&": [12, 18, 20, 8, 21, 18, 13], "!": [4, 4, 4, 4, 4, 0, 4],
  "?": [14, 17, 1, 2, 4, 0, 4], "=": [0, 0, 31, 0, 31, 0, 0],
  $: [4, 15, 20, 14, 5, 30, 4], '"': [10, 10, 10, 0, 0, 0, 0],
  "*": [0, 4, 21, 14, 21, 4, 0], "#": [10, 10, 31, 10, 31, 10, 10],
  "•": [0, 0, 0, 14, 14, 0, 0], "<": [2, 4, 8, 16, 8, 4, 2],
  ">": [8, 4, 2, 1, 2, 4, 8],
};
function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale;
}
function drawText(x: number, y: number, s: string, scale: number, c: RGB): void {
  const up = s.toUpperCase();
  for (let i = 0; i < up.length; i++) {
    let g = FONT[up[i]];
    if (!g) g = FONT["?"];
    const ox = x + i * 6 * scale;
    for (let r = 0; r < 7; r++) {
      const row = g[r];
      for (let bit = 0; bit < 5; bit++) {
        if (row & (16 >> bit)) rect(ox + bit * scale, y + r * scale, scale, scale, c);
      }
    }
  }
}
function drawTextC(x: number, y: number, s: string, scale: number, c: RGB): void {
  drawText(x - Math.floor(textWidth(s, scale) / 2), y, s, scale, c);
}

// ---------------------------------------------------------------- scenes
// Every scene draws inside (x, y, w, h). All coordinates are integers.
function sceneHero(x: number, y: number, w: number, h: number): void {
  sky(x, y, w, h, [246, 178, 96], [232, 120, 74]);
  sun(x + 300, y + 26, 16, [255, 236, 170]);
  // Beijing gate silhouette
  rect(x + 8, y + h - 66, 130, 66, [94, 38, 30]);
  rect(x + 8, y + h - 74, 130, 10, [120, 52, 40]);
  for (let i = 0; i < 3; i++) {
    rect(x + 24 + i * 40, y + h - 46, 16, 46, [20, 16, 14]);
    tri(x + 20 + i * 40, y + h - 74, x + 44 + i * 40, y + h - 74, x + 32 + i * 40, y + h - 84, [120, 52, 40]);
  }
  // flags on poles
  flagPole(x + 200, y + 18, 96); flagNK(x + 202, y + 20, 44, 26);
  flagPole(x + 262, y + 18, 96); flagCN(x + 264, y + 20, 44, 26);
  // train
  rect(x + 150, y + h - 46, 200, 34, [30, 34, 40]);
  rect(x + 150, y + h - 52, 200, 8, [60, 66, 74]);
  for (let i = 0; i < 5; i++) rect(x + 160 + i * 38, y + h - 40, 26, 16, [247, 220, 150]);
  circle(x + 168, y + h - 8, 6, [16, 16, 16]); circle(x + 200, y + h - 8, 6, [16, 16, 16]);
  circle(x + 300, y + h - 8, 6, [16, 16, 16]); circle(x + 332, y + h - 8, 6, [16, 16, 16]);
  hline(x, y + h - 4, w, [60, 50, 44]);
  // red carpet + two leaders shaking hands
  rect(x + 196, y + h - 58, 84, 6, [179, 32, 44]);
  person(x + 216, y + h - 90, 1.9, [24, 24, 28], [226, 190, 150], [24, 24, 28]);
  person(x + 254, y + h - 90, 1.9, [40, 40, 48], [232, 198, 160], [40, 40, 48]);
  line(x + 226, y + h - 78, x + 244, y + h - 78, [226, 190, 150]);
  line(x + 226, y + h - 76, x + 244, y + h - 76, [226, 190, 150]);
  // red party flag between them
  flagPole(x + 233, y + h - 118, 34); rect(x + 235, y + h - 116, 18, 11, [222, 41, 16]);
}
function sceneKyiv(x: number, y: number, w: number, h: number): void {
  sky(x, y, w, h, [214, 196, 158], [238, 214, 178]);
  rect(x, y + h - 14, w, 14, [120, 110, 96]);
  building(x + 14, y + 22, 96, h - 36, [150, 146, 138], [90, 92, 96], 1);
  building(x + 120, y + 34, 70, h - 48, [168, 160, 146], [96, 96, 92], 2);
  // fire + smoke from the mall roof
  tri(x + 40, y + 18, x + 70, y + 18, x + 55, y + 2, [240, 120, 30]);
  circle(x + 55, y + 12, 8, [255, 170, 60]);
  smoke(x + 44, y + 2, 7, [110, 108, 104]); smoke(x + 66, y - 2, 6, [140, 138, 132]);
  // rescue figure + stretcher
  person(x + 190, y + h - 34, 1.1, [230, 90, 40], [226, 190, 150], [40, 44, 52]);
  rect(x + 204, y + h - 22, 26, 4, [200, 60, 40]);
}
function sceneRiyadh(x: number, y: number, w: number, h: number): void {
  sky(x, y, w, h, C.skyNight, [58, 66, 104]);
  circle(x + 30, y + 14, 5, [240, 240, 220]);
  // office tower
  building(x + 96, y + 10, 56, h - 24, [52, 62, 92], [255, 214, 110], 0);
  rect(x + 96, y + 6, 56, 6, [40, 48, 76]);
  building(x + 30, y + 30, 40, h - 44, [40, 48, 76], [255, 214, 110], 3);
  building(x + 170, y + 38, 46, h - 52, [44, 52, 82], [255, 214, 110], 2);
  rect(x, y + h - 14, w, 14, [22, 26, 40]);
  // debris + smoke at the tower top
  circle(x + 124, y + 8, 7, [255, 150, 50]);
  smoke(x + 116, y - 2, 6, [150, 148, 142]);
  line(x + 124, y + 2, x + 112, y + 22, [255, 200, 90]);
  line(x + 124, y + 2, x + 138, y + 20, [255, 200, 90]);
  // interceptor streak
  line(x + 180, y + 4, x + 150, y + 30, [255, 255, 255]);
  circle(x + 150, y + 30, 3, [255, 255, 255]);
}
function sceneNizhnekamsk(x: number, y: number, w: number, h: number): void {
  sky(x, y, w, h, [96, 110, 138], [180, 178, 168]);
  rect(x, y + h - 16, w, 16, [70, 66, 60]);
  // refinery: tanks + chimneys
  rect(x + 16, y + 44, 44, h - 60, [150, 148, 140]);
  circle(x + 38, y + 44, 12, [170, 166, 156]);
  rect(x + 70, y + 30, 10, h - 46, [120, 116, 108]);
  rect(x + 86, y + 38, 10, h - 54, [120, 116, 108]);
  rect(x + 110, y + 48, 60, h - 64, [140, 136, 128]);
  rect(x + 178, y + 40, 10, h - 56, [120, 116, 108]);
  // explosion glow + smoke
  circle(x + 140, y + 40, 10, [255, 140, 40]);
  circle(x + 140, y + 40, 5, [255, 220, 120]);
  smoke(x + 128, y + 26, 7, [100, 98, 94]); smoke(x + 150, y + 18, 6, [130, 128, 122]);
  // drone silhouette
  line(x + 196, y + 10, x + 214, y + 10, [20, 20, 24]);
  circle(x + 196, y + 10, 3, [20, 20, 24]); circle(x + 214, y + 10, 3, [20, 20, 24]);
  rect(x + 200, y + 8, 10, 4, [20, 20, 24]);
}
function sceneOdesa(x: number, y: number, w: number, h: number): void {
  sky(x, y, w, h, [58, 74, 104], [120, 128, 150]);
  cloud(x + 20, y + 8, 7, [200, 200, 196]); cloud(x + 150, y + 4, 6, [190, 190, 186]);
  waves(x, y + h - 30, w, [28, 68, 118], [120, 170, 210]);
  // cargo ship
  rect(x + 40, y + h - 44, 130, 14, [40, 44, 52]);
  rect(x + 150, y + h - 58, 24, 14, [210, 208, 200]);
  rect(x + 52, y + h - 58, 22, 14, [200, 70, 50]);
  rect(x + 78, y + h - 58, 22, 14, [40, 110, 70]);
  rect(x + 104, y + h - 58, 22, 14, [220, 170, 40]);
  // smoke column from the second vessel
  smoke(x + 196, y + h - 52, 7, [90, 90, 88]); smoke(x + 204, y + h - 66, 6, [120, 120, 116]);
  circle(x + 200, y + h - 46, 6, [255, 140, 40]);
  // small second ship silhouette
  rect(x + 196, y + h - 40, 34, 8, [24, 28, 36]);
}
function sceneKharkiv(x: number, y: number, w: number, h: number): void {
  sky(x, y, w, h, C.skyNight, [52, 58, 92]);
  circle(x + 200, y + 12, 5, [235, 235, 215]);
  rect(x, y + h - 14, w, 14, [26, 28, 40]);
  building(x + 20, y + 20, 84, h - 34, [120, 116, 110], [255, 210, 100], 1);
  building(x + 116, y + 30, 66, h - 44, [132, 126, 118], [255, 210, 100], 2);
  // damaged corner + smoke
  tri(x + 20, y + 20, x + 44, y + 20, x + 20, y + 40, [60, 58, 54]);
  smoke(x + 26, y + 12, 7, [140, 138, 132]);
  circle(x + 32, y + 26, 5, [255, 150, 50]);
  // streetlight
  vline(x + 200, y + h - 44, 30, [200, 200, 190]);
  circle(x + 200, y + h - 46, 4, [255, 230, 140]);
}
function sceneNvidia(x: number, y: number, w: number, h: number): void {
  // Senate hearing room
  rect(x, y, w, h, [96, 70, 52]);
  rect(x, y, w, 26, [70, 50, 36]);
  drawText(x + 8, y + 8, "SENATE", 2, [240, 220, 180]);
  // US flag
  rect(x + w - 52, y + 8, 40, 20, [180, 40, 50]);
  for (let i = 0; i < 3; i++) rect(x + w - 52, y + 8 + i * 7, 40, 3, C.white);
  rect(x + w - 52, y + 8, 16, 10, [30, 50, 110]);
  // witness desk + microphones
  rect(x + 20, y + h - 30, w - 40, 18, [60, 42, 28]);
  rect(x + 20, y + h - 34, w - 40, 4, [120, 90, 56]);
  person(x + 70, y + h - 62, 1.3, [30, 30, 34], [226, 190, 150], [30, 30, 34]);
  person(x + 120, y + h - 62, 1.3, [40, 40, 48], [210, 175, 140], [40, 40, 48]);
  person(x + 170, y + h - 62, 1.3, [30, 30, 34], [232, 198, 160], [30, 30, 34]);
  line(x + 70, y + h - 52, x + 70, y + h - 36, [200, 200, 190]);
  circle(x + 70, y + h - 54, 2, [200, 200, 190]);
  line(x + 170, y + h - 52, x + 170, y + h - 36, [200, 200, 190]);
  circle(x + 170, y + h - 54, 2, [200, 200, 190]);
  // chip on the desk
  rect(x + 108, y + h - 26, 16, 12, [20, 90, 60]);
  rect(x + 112, y + h - 22, 8, 4, [120, 220, 160]);
}
function sceneLaFloods(x: number, y: number, w: number, h: number): void {
  sky(x, y, w, h, [110, 130, 150], [170, 180, 190]);
  // rain streaks
  for (let i = 0; i < 14; i++) {
    const rx = x + 12 + i * 17, ry = y + 4 + ((i * 13) % 26);
    line(rx, ry, rx - 3, ry + 10, [220, 228, 235]);
  }
  // flood water
  waves(x, y + h - 34, w, [40, 90, 140], [140, 190, 230]);
  // submerged car
  rect(x + 30, y + h - 52, 64, 16, [180, 40, 40]);
  rect(x + 44, y + h - 60, 34, 10, [200, 60, 50]);
  circle(x + 46, y + h - 34, 6, [20, 20, 22]); circle(x + 78, y + h - 34, 6, [20, 20, 22]);
  // leaning palm
  line(x + 180, y + h - 30, x + 196, y + 12, [90, 70, 50]);
  for (let i = 0; i < 5; i++) line(x + 196, y + 12, x + 182 + i * 7, y + 4 + (i % 2) * 6, [40, 120, 60]);
  // rescue boat
  rect(x + 130, y + h - 40, 44, 8, [230, 120, 30]);
  person(x + 144, y + h - 56, 1.1, [230, 90, 40], [226, 190, 150], [40, 44, 52]);
}
function sceneIndia(x: number, y: number, w: number, h: number): void {
  sky(x, y, w, h, [250, 200, 120], [245, 160, 90]);
  sun(x + 200, y + 16, 12, [255, 240, 180]);
  // parliament: circular colonnade
  rect(x + 30, y + h - 44, 180, 30, [210, 190, 160]);
  for (let i = 0; i < 9; i++) rect(x + 36 + i * 19, y + h - 62, 8, 20, [190, 168, 138]);
  rect(x + 26, y + h - 66, 188, 6, [170, 146, 116]);
  tri(x + 96, y + h - 92, x + 144, y + h - 92, x + 120, y + h - 66, [170, 146, 116]);
  rect(x, y + h - 14, w, 14, [120, 100, 70]);
  // Indian flag
  flagPole(x + 14, y + 12, 60);
  rect(x + 16, y + 14, 30, 7, [255, 153, 51]); rect(x + 16, y + 21, 30, 7, C.white);
  rect(x + 16, y + 28, 30, 7, [19, 136, 8]);
  circle(x + 31, y + 24, 3, [0, 56, 147]);
  // ballot box
  rect(x + 196, y + h - 34, 26, 20, [40, 60, 110]);
  rect(x + 202, y + h - 40, 14, 6, C.white);
}
function sceneEisenkot(x: number, y: number, w: number, h: number): void {
  sky(x, y, w, h, [200, 214, 228], [238, 232, 214]);
  // Knesset-like building
  rect(x + 20, y + 34, 200, h - 48, [190, 184, 170]);
  rect(x + 20, y + 28, 200, 8, [160, 152, 138]);
  for (let i = 0; i < 8; i++) rect(x + 30 + i * 23, y + 44, 10, h - 58, [150, 142, 128]);
  tri(x + 96, y + 8, x + 144, y + 8, x + 120, y + 28, [160, 152, 138]);
  rect(x, y + h - 14, w, 14, [140, 130, 110]);
  // Israeli flag
  flagPole(x + 14, y + 8, 52);
  rect(x + 16, y + 10, 30, 5, [0, 56, 147]); rect(x + 16, y + 15, 30, 10, C.white);
  rect(x + 16, y + 25, 30, 5, [0, 56, 147]);
  circle(x + 31, y + 20, 3, [0, 56, 147]);
  // two figures in tense discussion
  person(x + 170, y + h - 40, 1.2, [30, 30, 34], [226, 190, 150], [30, 30, 34]);
  person(x + 200, y + h - 40, 1.2, [90, 30, 30], [210, 175, 140], [40, 40, 48]);
  line(x + 180, y + h - 30, x + 190, y + h - 30, [226, 190, 150]);
}
function sceneSudan(x: number, y: number, w: number, h: number): void {
  sky(x, y, w, h, [250, 214, 150], [230, 170, 100]);
  sun(x + 200, y + 14, 12, [255, 236, 170]);
  // desert dunes
  rect(x, y + h - 30, w, 30, [214, 170, 110]);
  tri(x, y + h - 30, x + 120, y + h - 30, x + 60, y + h - 52, [228, 186, 122]);
  tri(x + 100, y + h - 30, x + 240, y + h - 30, x + 170, y + h - 56, [222, 180, 116]);
  // four chairs, one pushed away (the Quad: 4 -> 3)
  for (let i = 0; i < 3; i++) {
    const cx = x + 40 + i * 44;
    rect(cx, y + h - 52, 30, 6, [90, 60, 40]);
    rect(cx + 2, y + h - 46, 4, 14, [90, 60, 40]);
    rect(cx + 24, y + h - 46, 4, 14, [90, 60, 40]);
  }
  const cx = x + 172;
  rect(cx + 14, y + h - 46, 30, 6, [140, 110, 84]);
  rect(cx + 16, y + h - 40, 4, 14, [140, 110, 84]);
  rect(cx + 38, y + h - 40, 4, 14, [140, 110, 84]);
  // dove
  circle(x + 120, y + 16, 5, C.white);
  tri(x + 124, y + 14, x + 138, y + 10, x + 136, y + 18, C.white);
}
function sceneOil(x: number, y: number, w: number, h: number): void {
  sky(x, y, w, h, [250, 170, 90], [230, 110, 60]);
  sun(x + 196, y + 16, 13, [255, 236, 170]);
  waves(x, y + h - 30, w, [30, 60, 100], [120, 170, 210]);
  // LNG tanker
  rect(x + 30, y + h - 48, 150, 18, [40, 44, 52]);
  rect(x + 160, y + h - 62, 22, 14, [210, 208, 200]);
  for (let i = 0; i < 3; i++) circle(x + 56 + i * 40, y + h - 52, 10, [200, 200, 196]);
  rect(x + 44, y + h - 66, 120, 6, [170, 168, 160]);
  // smoke + flame from the strike
  circle(x + 96, y + h - 66, 6, [255, 140, 40]);
  smoke(x + 88, y + h - 78, 6, [120, 118, 112]);
  // derrick on the shore
  line(x + 210, y + h - 30, x + 222, y + 22, [40, 40, 44]);
  line(x + 234, y + h - 30, x + 222, y + 22, [40, 40, 44]);
  line(x + 212, y + h - 40, x + 232, y + h - 40, [40, 40, 44]);
}
function sceneChess(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [60, 48, 36]);
  // board
  const bx = x + 14, by = y + 8, cell = 8;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    rect(bx + c * cell, by + r * cell, cell, cell, (r + c) % 2 === 0 ? [240, 220, 190] : [90, 60, 40]);
  }
  // pieces: white king + black king + pawns
  const piece = (cx: number, cy: number, col: RGB) => {
    circle(cx, cy - 2, 3, col); rect(cx - 3, cy + 1, 6, 4, col);
  };
  piece(bx + 4 * cell + 4, by + 7 * cell + 4, C.white);
  piece(bx + 4 * cell + 4, by + 0 * cell + 4, [20, 20, 22]);
  piece(bx + 3 * cell + 4, by + 6 * cell + 4, C.white);
  piece(bx + 5 * cell + 4, by + 1 * cell + 4, [20, 20, 22]);
  // clock
  rect(x + 96, y + 12, 62, 26, [20, 20, 22]);
  drawText(x + 102, y + 18, "4.5-2.5", 1, C.white);
  drawText(x + 102, y + 28, "GAME 8", 1, [255, 220, 120]);
  // two players, heads only
  person(x + 200, y + h - 40, 1.2, [30, 30, 34], [226, 190, 150], [30, 30, 34]);
  person(x + 224, y + h - 40, 1.2, [60, 40, 30], [210, 175, 140], [40, 40, 48]);
}

// ---------------------------------------------------------------- data
interface Panel { tag: string; head: string[]; body: string[]; scene: string; }
const PANELS: Panel[] = [
  { tag: "UKRAINE", head: ["4 KILLED AT", "KYIV MALL"], body: ["Geran-type drone hits", "Oasis centre roof;", "7 hurt, mayor says."], scene: "kyiv" },
  { tag: "SAUDI ARABIA", head: ["HOUTHI MISSILE", "DEBRIS HITS RIYADH"], body: ["Cruise missile downed;", "wreckage hits Olaya", "office tower, 4 hurt."], scene: "riyadh" },
  { tag: "RUSSIA", head: ["DRONES HIT", "NIZHNEKAMSK PLANTS"], body: ["Mayor says industrial", "zone hit in massive", "overnight raid."], scene: "nizhnekamsk" },
  { tag: "BLACK SEA", head: ["RUSSIA SAYS IT", "HIT TWO CARGO SHIPS"], body: ["Moscow claims ships", "carried arms for Kyiv;", "unverified."], scene: "odesa" },
  { tag: "UKRAINE", head: ["9 HURT IN", "KHARKIV STRIKE"], body: ["Overnight strike on", "Ukraine's second city,", "mayor says."], scene: "kharkiv" },
  { tag: "USA", head: ["NVIDIA CHIEF", "FACES SENATE"], body: ["Huang testifies on chips", "reaching China; his", "testimony dated today."], scene: "nvidia" },
  { tag: "USA", head: ["LA FLOODS:", "3 DEAD IN VENTURA"], body: ["Third body found in", "submerged car; 100+", "rescues, 10 in. rain."], scene: "lafloods" },
  { tag: "INDIA", head: ["INDIA VOTES ON", "850-SEAT PLAN"], body: ["Rajya Sabha takes up", "delimitation, 33% seats", "for women."], scene: "india" },
  { tag: "ISRAEL", head: ["EISENKOT'S PATH", "NARROWS"], body: ["Bennett rules out a", "minority government", "backed by Arab parties."], scene: "eisenkot" },
  { tag: "SUDAN", head: ["RUBIO URGES SUDAN", "CEASEFIRE"], body: ["US seeks 60-90 day", "truce as UAE quits", "the peace Quad."], scene: "sudan" },
  { tag: "ENERGY", head: ["OIL NEAR $96 AS", "GULF ATTACKS MOUNT"], body: ["Brent climbs a third", "day as Gulf shipping", "attacks mount."], scene: "oil" },
  { tag: "CHESS", head: ["CHESS AT HALFWAY:", "SINDAROV LEADS"], body: ["Match at halfway;", "Sindarov leads 4.5-2.5;", "Game 8 today."], scene: "chess" },
];
const SCENES: Record<string, (x: number, y: number, w: number, h: number) => void> = {
  kyiv: sceneKyiv, riyadh: sceneRiyadh, nizhnekamsk: sceneNizhnekamsk,
  odesa: sceneOdesa, kharkiv: sceneKharkiv, nvidia: sceneNvidia,
  lafloods: sceneLaFloods, india: sceneIndia, eisenkot: sceneEisenkot,
  sudan: sceneSudan, oil: sceneOil, chess: sceneChess,
};
// 33 one-line stories, 3 columns of 11. Items first reported before 3 Dec
// carry their date. Claims stay attributed.
const GRID: string[] = [
  "• POPE CONDEMNS SETTLER CHURCH ATTACKS (2 DEC)",
  "• EPSTEIN FILES BILL II CLEARS SENATE (2 DEC)",
  "• FBI NAMES YADAV IN RAW PLOT CASE (2 DEC)",
  "• US MOVES TO CUT UBL UAE OFF DOLLARS (2 DEC)",
  "• KUWAIT DRONE INQUIRY: RADAR MISSED IT (2 DEC)",
  "• LNG CARRIER GLASGOW HIT IN HORMUZ (2 DEC)",
  "• UK PARLIAMENT BANS SMART GLASSES (2 DEC)",
  "• PAPUA UNREST KILLS AT LEAST 17 (2 DEC)",
  "• BOTSWANA: 41 ELEPHANTS DIE OF THIRST (2 DEC)",
  "• OFFICIALS: 224 DEAD IN MAURITANIA BOAT (1 DEC)",
  "• ALEUTIAN 7.5 QUAKE, TSUNAMI WARNING (30 NOV)",
  "• MEXICO 6.8 QUAKE SHAKES SOUTH (30 NOV)",
  "• MYANMAR BUS CRASH KILLS 24 (29 NOV)",
  "• MSF: 2 STAFF KILLED IN GAZA CLINIC (28 NOV)",
  "• BUFFETT DIES AT 96 (1 DEC)",
  "• MICHAEL CAINE DIES AT 93 (1 DEC)",
  "• EL SALVADOR MASS TRIAL OF 563 BEGINS (1 DEC)",
  "• CONGO EBOLA VACCINE TRIAL BEGINS (30 NOV)",
  "• SPAIN: RIGHT BLOC WINS 184 SEATS (2 DEC)",
  "• INDIA V NZ TEST DRAWN, SERIES 0-0",
  "• TATA SONS PUTS RS 11,500 CR INTO AIR INDIA",
  "• HASINA SETS 16 DEC FOR BANGLADESH RETURN",
  "• DR CONGO HALTS COBALT EXPORTS",
  "• TUSK ACCUSES PREDECESSOR OVER PEGASUS",
  "• TRUMP SEEKS $1.5 TRILLION DEFENCE BUDGET",
  "• SCHUMER RE-ELECTED SENATE MAJORITY LEADER",
  "• CALIFORNIA SUES PREDICTION SITE KALSHI",
  "• CANADA GOVT HIT BY SUSPECTED AI CYBERATTACK",
  "• FRANCE POVERTY HIGHEST SINCE 1996",
  "• CHILE FREES FRENCH ATHLETE IN GEOGLYPH CASE",
  "• UN: ISRAEL COMMITTED WAR CRIMES IN LEBANON",
  "• WP: IRAN USED STARLINK IN US TROOP ATTACK",
  "• 'SLOPAGANDA' IS WORD OF THE YEAR 2026",
];
const MAP_ROWS = [
  "..................................................",
  "...#####....##............###############.........",
  "..###########............##################.......",
  "..##########..##.........###################......",
  "...#########..###........##################..##...",
  "....#######....##...###..#################...##....",
  ".....######.........###...##############..........",
  "......####...#......###...############............",
  "......###....##......##....##########.............",
  ".......##.....#.......#.....########..............",
  "..........####..............######................",
  "..........#####.............#####.................",
  "..........#####.............####..................",
  "...........####.............###...................",
  "...........###..............##....#####...........",
  "............##...................######..........",
  "............#.....................####...........",
  "...................................##............",
  "..................................................",
  "..................................................",
  "..................................................",
];
// [gridX, gridY] pins on the 50x21 map
const PINS: [number, number][] = [
  [41, 5], [27, 4], [29, 7], [31, 3], [27, 5], [28, 4], [11, 6], [4, 6],
  [35, 7], [28, 6], [28, 9], [25, 4], [2, 3], [6, 8], [22, 8], [37, 7],
  [27, 13], [26, 11], [7, 9], [45, 11], [23, 3], [23, 5], [24, 4], [9, 4],
  [13, 16], [29, 6], [31, 6], [34, 6], [30, 7], [36, 7], [47, 17], [30, 8],
];

// ---------------------------------------------------------------- layout
function render(): void {
  rect(0, 0, W, H, C.paper);

  // ---- masthead
  rect(0, 0, W, 86, C.navy);
  drawTextC(512, 10, "THE WORLD TODAY", 5, C.white);
  drawTextC(512, 50, "THURSDAY 3 DECEMBER 2026", 3, C.gold);
  drawText(14, 34, "46 STORIES", 1, [180, 200, 220]);
  drawText(1024 - 14 - textWidth("12+ REGIONS", 1), 34, "12+ REGIONS", 1, [180, 200, 220]);
  rect(0, 86, W, 4, C.red);

  // ---- hero
  const hx = 12, hy = 98, hw = 360, hh = 186;
  rect(hx - 2, hy - 2, hw + 4, hh + 4, C.navy);
  sceneHero(hx, hy, hw, hh);
  drawText(388, 100, "SUMMIT OUTCOME", 1, C.red);
  drawText(388, 116, "KIM LEAVES BEIJING", 4, C.ink);
  drawText(388, 158, "FIRST STATE VISIT IN 15 YEARS ENDS", 2, C.navy2);
  drawText(388, 182, "WITH CLOSER PARTY TIES - AND NO", 2, C.navy2);
  drawText(388, 206, "WORD ON DENUCLEARISATION", 2, C.navy2);
  drawText(388, 238, "XI: FIRM SUPPORT FOR DPRK SOCIALIST CAUSE UNCHANGED", 1, C.ink);
  drawText(388, 252, "KIM: CLOSER TIES 'FIRST STRATEGIC TASK'", 1, C.ink);
  drawText(388, 268, "KCNA - KOREA JOONGANG DAILY - AP", 1, C.grey);
  hline(12, 292, 1000, C.line);

  // ---- panels: 4 cols x 3 rows
  const pw = 244, ph = 148, gapX = 8, gapY = 6, px0 = 12, py0 = 300;
  for (let i = 0; i < 12; i++) {
    const col = i % 4, row = Math.floor(i / 4);
    const x = px0 + col * (pw + gapX), y = py0 + row * (ph + gapY);
    const p = PANELS[i];
    rect(x, y, pw, ph, C.white);
    rect(x, y, pw, ph, C.line); // border (drawn as outline via inner clear)
    rect(x + 1, y + 1, pw - 2, ph - 2, C.white);
    SCENES[p.scene](x + 1, y + 1, pw - 2, 72);
    drawText(x + 8, y + 80, p.tag, 1, C.red);
    drawText(x + 8, y + 92, p.head[0], 2, C.ink);
    if (p.head[1]) drawText(x + 8, y + 106, p.head[1], 2, C.ink);
    drawText(x + 8, y + 122, p.body[0], 1, C.ink);
    if (p.body[1]) drawText(x + 8, y + 130, p.body[1], 1, C.ink);
    if (p.body[2]) drawText(x + 8, y + 138, p.body[2], 1, C.grey);
  }

  // ---- map / market / timeline band
  const by = 764;
  hline(12, by - 2, 1000, C.line);
  // map
  drawText(12, by + 4, "THE WORLD IN ONE GLANCE", 1, C.red);
  const mx = 16, my = by + 18, cw = 6, ch = 4;
  for (let r = 0; r < MAP_ROWS.length; r++) {
    const row = MAP_ROWS[r].padEnd(50, ".").slice(0, 50);
    for (let c = 0; c < 50; c++) {
      if (row[c] === "#") rect(mx + c * cw, my + r * ch, cw - 1, ch - 1, [90, 120, 90]);
    }
  }
  for (const [gx, gy] of PINS) {
    const pxp = mx + gx * cw + 2, pyp = my + gy * ch + 1;
    circle(pxp, pyp, 3, C.white); circle(pxp, pyp, 2, C.red);
  }
  const label = (tx: number, ty: number, s: string) => drawText(tx, ty, s, 1, C.ink);
  label(mx + 41 * cw + 8, my + 5 * ch - 2, "BEIJING");
  label(mx + 27 * cw + 8, my + 4 * ch + 2, "KYIV");
  label(mx + 29 * cw + 8, my + 7 * ch - 2, "RIYADH");
  label(mx + 35 * cw - 2, my + 8 * ch + 2, "DELHI");
  label(mx + 11 * cw + 8, my + 6 * ch - 2, "WASHINGTON");
  label(mx + 2, my + 7 * ch + 2, "LOS ANGELES");
  label(mx + 25 * cw + 2, my + 3 * ch - 4, "GENEVA");
  label(mx + 28 * cw + 2, my + 10 * ch + 2, "KHARTOUM");
  // market
  drawText(360, by + 4, "MARKETS", 1, C.red);
  drawText(360, by + 20, "SENSEX 83,630", 2, C.ink);
  drawText(360 + textWidth("SENSEX 83,630 ", 2), by + 20, "-852", 2, C.red);
  drawText(360, by + 40, "NIFTY 25,670", 2, C.ink);
  drawText(360, by + 60, "BRENT $96+", 2, C.ink);
  drawText(360, by + 76, "OIL CLIMBS A THIRD DAY AS GULF", 1, C.ink);
  drawText(360, by + 86, "SHIPPING ATTACKS MOUNT", 1, C.ink);
  // timeline
  drawText(668, by + 4, "THE DAY, PART BY PART", 1, C.red);
  const tl: [string, string][] = [
    ["OVERNIGHT", "RIYADH MISSILE DOWNED; NIZHNEKAMSK RAID"],
    ["MORNING", "KYIV MALL HIT, 4 DEAD; LA BODY FOUND"],
    ["MIDDAY", "RAJYA SABHA VOTES; HUANG FACES SENATE"],
    ["AFTERNOON", "KIM LEAVES BEIJING; BENNETT VETOES"],
    ["EVENING", "CHESS GAME 8; OIL NEAR $96"],
  ];
  tl.forEach(([lab, txt], i) => {
    const ty = by + 20 + i * 17;
    drawText(668, ty, lab, 1, C.red);
    drawText(668 + 62, ty, txt, 1, C.ink);
  });

  // ---- grid
  hline(12, 872, 1000, C.line);
  drawText(12, 878, "IN BRIEF - MORE OF THURSDAY 3 DECEMBER", 2, C.ink);
  const colX = [12, 352, 692];
  for (let c = 0; c < 3; c++) {
    for (let r = 0; r < 11; r++) {
      const item = GRID[c * 11 + r];
      drawText(colX[c], 902 + r * 9, item, 1, C.ink);
    }
  }

  // ---- footer
  hline(12, 1004, 1000, C.line);
  drawText(12, 1010, "COMPILED FROM REPORTS PUBLISHED ON THURSDAY 3 DECEMBER 2026 (UTC). STORIES FIRST REPORTED EARLIER IN THE WEEK ARE MARKED WITH THEIR DATE.", 1, C.grey);
  drawText(12, 1019, "CLAIMS BY GOVERNMENTS AND ARMIES ARE ATTRIBUTED IN THE TEXT. EDITOR'S CHECK: 46 STORIES - 12+ REGIONS - 13 SCENES - MAP - MARKET - TIMELINE.", 1, C.grey);
}

// ---------------------------------------------------------------- PNG encode
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t.push(c >>> 0);
  }
  return t;
})();
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}
function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 4)] = 0;
    img.copy(raw, y * (1 + W * 4) + 1, y * W * 4, (y + 1) * W * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

render();
const png = encodePNG();
fs.mkdirSync(OUT_DIR, { recursive: true });
const outPath = path.join(OUT_DIR, "entry.png");
fs.writeFileSync(outPath, png);
console.log(`wrote ${outPath} ${png.length} bytes 1024x1024`);
