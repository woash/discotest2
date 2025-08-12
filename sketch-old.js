// let video;
// let pixelSize = 7;
// let letters = "DARZI";

// let glowLayer;   // for the blurred glow overlay
// let vidLayer;    // offscreen buffer to sample video pixels reliably

// // anti-flicker controls
// let ON_T = 200;     // turn ON above this
// let OFF_T = 130;    // turn OFF below this
// let GAIN = 2;     // brightness boost before threshold
// const SMOOTH = 0.2; // temporal smoothing 0..1

// let onMask = null;  // boolean per cell
// let ema = null;     // smoothed brightness per cell
// let cols, rows, N;

// function setup() {
//   createCanvas(850, 500);
//   pixelDensity(1);

//   // Create the HTML5 video
//   video = createVideo("discoball.mp4");
//   video.volume(0);
//   video.loop();
//   video.play();
//   video.hide();

//   // Compute the downsampled grid size
//   cols = Math.floor(width / pixelSize);
//   rows = Math.floor(height / pixelSize);
//   N = cols * rows;

//   // Offscreen buffers
//   vidLayer  = createGraphics(cols, rows); // where we draw the video at grid resolution
//   glowLayer = createGraphics(width, height);

//   // text setup
//   textAlign(CENTER, CENTER);
//   noStroke();
//   glowLayer.textAlign(CENTER, CENTER);
//   glowLayer.noStroke();

//   // state arrays
//   onMask = new Array(N).fill(false);
//   ema    = new Array(N).fill(0);
// }

// function draw() {
//   background('black');

//   // ----- 1) draw the video into vidLayer at grid resolution -----
//   vidLayer.image(video, 0, 0, cols, rows); // scales video to grid size
//   vidLayer.loadPixels();
//   // If frame not ready yet, bail this draw
//   if (!vidLayer.pixels || vidLayer.pixels.length === 0) return;

//   glowLayer.clear();

//   const colorMap = {
//     'D': color('#FF6B6B'),
//     'A': color('#F7C548'),
//     'R': color('#6BCB77'),
//     'Z': color('#4D96FF'),
//     'I': color('#C084FC')
//   };

//   // ----- 2) iterate the grid using vidLayer pixels -----
//   for (let y = 0; y < rows; y++) {
//     for (let x = 0; x < cols; x++) {
//       const idx = x + y * cols;
//       const p = idx * 4;

//       const r = vidLayer.pixels[p + 0];
//       const g = vidLayer.pixels[p + 1];
//       const b = vidLayer.pixels[p + 2];

//       // brightness + gain + temporal smoothing
//       let br = (r + g + b) / 3;
//       br = constrain(br * GAIN, 0, 255);
//       ema[idx] = lerp(ema[idx], br, SMOOTH);
//       const brightness = ema[idx];

//       // hysteresis
//       if (onMask[idx]) {
//         if (brightness < OFF_T) onMask[idx] = false;
//       } else {
//         if (brightness > ON_T) onMask[idx] = true;
//       }

//       if (!onMask[idx]) continue;

//       const drawX = x * pixelSize;
//       const drawY = y * pixelSize;

//       // stable letter per cell
//       const char = letters[idx % letters.length];
//       const col = colorMap[char];

//       // hover erase area (optional)
//       if (
//         mouseX > drawX && mouseX < drawX + 100 &&
//         mouseY > drawY && mouseY < drawY + 100
//       ) continue;

//       // glow
//       glowLayer.fill(red(col), green(col), blue(col), 40);
//       glowLayer.textSize(pixelSize * 2);
//       glowLayer.text(char, drawX + pixelSize / 2, drawY + pixelSize / 2);

//       // main
//       fill(col);
//       textSize(pixelSize);
//       text(char, drawX + pixelSize / 2, drawY + pixelSize / 2);
//     }
//   }

//   // blur and overlay the glow
//   glowLayer.filter(BLUR, 2);
//   image(glowLayer, 0, 0);
// }

// /* ----- Tweaks you can try quickly -----
//    - Increase GAIN (e.g., 1.6–2.0) if it still misses bright spots
//    - Lower ON_T (e.g., 150) to show more letters
//    - Lower OFF_T (e.g., 100) to keep letters on longer
//    - Increase pixelSize for fewer, larger letters (smoother overall)
// */


//latest ver - 
// let video;
// let pixelSize = 7;
// let letters = "GHULAM";

// let glowLayer;   // blurred bloom overlay
// let vidLayer;    // low-res sampling buffer

// // anti‑flicker controls
// let ON_T = 120;      // turn ON above this
// let OFF_T = 90;      // turn OFF below this
// const SMOOTH = 0.25; // temporal smoothing (0..1), higher = steadier/slower
// const GAIN = 1.2;    // brightness boost (1.0–1.6)

// // grid / state
// let cols, rows, N;
// let onMask = null;
// let ema = null;

// // slow letter drift (set to 0 to disable)
// const DRIFT_FRAMES = 8;
// let phase = 0;

// // touch interaction (break the disco ball)
// let touchPos = null;   // {x,y} while pressed
// let touchRadius = 100; // px radius of push

// // ---- Filmic bloom controls ----
// const BLOOM_THRESH = 150; // base threshold (0..255) for starting bloom
// const BLOOM_KNEE   = 40;  // soft knee width: values in [T, T+K] ramp in
// const BLOOM_ALPHA  = 110; // base alpha for glow source (0..255)
// const BLOOM_SCALE_MIN = 2.2; // min glow text scale
// const BLOOM_SCALE_MAX = 3.8; // max glow text scale
// const BLUR_RADIUS  = 4;   // per-pass blur radius
// const BLUR_PASSES  = 2;   // 1–3 passes (heavier = softer)
// const USE_ADD_BLEND = true; // additive composite for bloomier highlights

// function setup() {
//   createCanvas(800, 500);
//   pixelDensity(1);

//   // Video element
//   video = createVideo("discoball.mp4");
//   video.volume(0);
//   if (video.elt) {
//     video.elt.muted = true;
//     video.elt.setAttribute('playsinline','');
//   }
//   video.loop();
//   video.play();
//   video.hide();

//   // grid
//   cols = Math.floor(width / pixelSize);
//   rows = Math.floor(height / pixelSize);
//   N = cols * rows;

//   // buffers
//   vidLayer  = createGraphics(cols, rows);
//   glowLayer = createGraphics(width, height);
//   glowLayer.textAlign(CENTER, CENTER);
//   glowLayer.noStroke();

//   // text drawing setup (main canvas)
//   textAlign(CENTER, CENTER);
//   noStroke();

//   // state arrays
//   onMask = new Array(N).fill(false);
//   ema    = new Array(N).fill(0);
// }

// function draw() {
//   background('black');

//   // draw current video frame into low-res buffer
//   vidLayer.image(video, 0, 0, cols, rows);
//   vidLayer.loadPixels();
//   if (!vidLayer.pixels || vidLayer.pixels.length === 0) return;

//   glowLayer.clear();

//   // palette
//   const colorMap = {
//     'G': color('#F0F0F0'),
//     'H': color('#F1F1F1'),
//     'U': color('#666666'),
//     'L': color('#FFFFFF'),
//     'A': color('#6F7C80'),
//     'M': color('#666666')
//   };

//   // slow drift
//   if (DRIFT_FRAMES > 0 && frameCount % DRIFT_FRAMES === 0) {
//     phase = (phase + 1) % letters.length;
//   }

//   for (let y = 0; y < rows; y++) {
//     for (let x = 0; x < cols; x++) {
//       const idx = x + y * cols;
//       const p = idx * 4;

//       // sample video
//       let r = vidLayer.pixels[p + 0];
//       let g = vidLayer.pixels[p + 1];
//       let b = vidLayer.pixels[p + 2];

//       // brightness + gain + smoothing
//       let br = (r + g + b) / 3;
//       br = constrain(br * GAIN, 0, 255);
//       ema[idx] = lerp(ema[idx], br, SMOOTH);
//       const brightness = ema[idx];

//       // hysteresis mask for showing letters
//       if (onMask[idx]) {
//         if (brightness < OFF_T) onMask[idx] = false;
//       } else {
//         if (brightness > ON_T) onMask[idx] = true;
//       }
//       if (!onMask[idx]) continue;

//       // base position
//       let drawX = x * pixelSize;
//       let drawY = y * pixelSize;

//       // touch push (break the disco ball)
//       if (touchPos) {
//         const dx = drawX - touchPos.x;
//         const dy = drawY - touchPos.y;
//         const d2 = dx*dx + dy*dy;
//         const r2 = touchRadius * touchRadius;
//         if (d2 < r2) {
//           const d = sqrt(d2) || 0.001;
//           const push = map(d, 0, touchRadius, 16, 0); // max push at center
//           drawX += (dx / d) * push;
//           drawY += (dy / d) * push;
//         }
//       }

//       // letter + color
//       const char = letters[(idx + phase) % letters.length];
//       const col = colorMap[char];

//       // ---------- FILMIC BLOOM SOURCE ----------
//       // weight via smooth threshold (soft knee)
//       const w = smoothKnee(brightness, BLOOM_THRESH, BLOOM_KNEE); // 0..1
//       if (w > 0.0) {
//         const a = BLOOM_ALPHA * w;
//         const scale = lerp(BLOOM_SCALE_MIN, BLOOM_SCALE_MAX, w);
//         glowLayer.fill(red(col), green(col), blue(col), a);
//         glowLayer.textSize(pixelSize * scale);
//         glowLayer.text(char, drawX + pixelSize / 2, drawY + pixelSize / 2);
//       }

//       // ---------- MAIN LETTER (sharp) ----------
//       fill(col);
//       textSize(pixelSize);
//       text(char, drawX + pixelSize / 2, drawY + pixelSize / 2);
//     }
//   }

//   // multi-pass blur for soft bloom
//   for (let i = 0; i < BLUR_PASSES; i++) {
//     glowLayer.filter(BLUR, BLUR_RADIUS);
//   }

//   // composite bloom
//   if (USE_ADD_BLEND) {
//     push();
//     blendMode(ADD);
//     image(glowLayer, 0, 0);
//     pop();
//   } else {
//     image(glowLayer, 0, 0);
//   }
// }

// // soft knee (filmic style) remap: returns 0..1
// function smoothKnee(v, t, k) {
//   // v: brightness 0..255, t: threshold, k: knee width
//   if (k <= 0) return v > t ? 1 : 0;
//   const lo = t;
//   const hi = t + k;
//   if (v <= lo) return 0;
//   if (v >= hi) return 1;
//   // smoothstep
//   const x = (v - lo) / (hi - lo);
//   return x * x * (3 - 2 * x);
// }

// // Touch / mouse
// function mousePressed() {
//   touchPos = { x: mouseX, y: mouseY };
// }
// function mouseReleased() { touchPos = null; }
// function touchStarted()  { touchPos = { x: mouseX, y: mouseY }; }
// function touchEnded()    { touchPos = null; }


///


let video;
let pixelSize = 7;
let letters = "GHULAM";

let glowLayer;   // blurred bloom overlay
let vidLayer;    // low-res sampling buffer

// anti‑flicker controls
let ON_T = 120;      // turn ON above this (lower to include darker areas)
let OFF_T = 90;      // turn OFF below this
const SMOOTH = 0.25; // temporal smoothing 0..1
const GAIN = 1.2;    // brightness boost (1.0–1.6)

// grid / state
let cols, rows, N;
let onMask = null;
let ema = null;

// slow letter drift (set to 0 to disable)
const DRIFT_FRAMES = 8;
let phase = 0;

// touch interaction (break the disco ball)
let touchPos = null;   // {x,y} while pressed
let touchRadius = 100; // px radius of push

// ---- Filmic bloom controls ----
const BLOOM_THRESH = 150; // 0..255; lower to bloom more area
const BLOOM_KNEE   = 40;  // soft knee width
const BLOOM_ALPHA  = 110; // base alpha for glow source (0..255)
const BLOOM_SCALE_MIN = 2.2;
const BLOOM_SCALE_MAX = 3.8;
const BLUR_RADIUS  = 4;   // per-pass blur radius
const BLUR_PASSES  = 2;   // 1–3
const USE_ADD_BLEND = true;

// ---- Brightness->Palette (light → dark) ----
const PALETTE_HEX = ["#F1F1F1", "#B0B0B0", "#666666", "#484848", "#343434", "#222222"];
let PALETTE = [];

function setup() {
  createCanvas(800, 500);
  pixelDensity(1);

  // build p5.Color palette once
  PALETTE = PALETTE_HEX.map(h => color(h));

  // Video element
  video = createVideo("discoball.mp4");
  video.volume(0);
  if (video.elt) {
    video.elt.muted = true;
    video.elt.setAttribute('playsinline','');
  }
  video.loop();
  video.play();
  video.hide();

  // grid
  cols = Math.floor(width / pixelSize);
  rows = Math.floor(height / pixelSize);
  N = cols * rows;

  // buffers
  vidLayer  = createGraphics(cols, rows);
  glowLayer = createGraphics(width, height);
  glowLayer.textAlign(CENTER, CENTER);
  glowLayer.noStroke();

  // text drawing setup (main canvas)
  textAlign(CENTER, CENTER);
  noStroke();

  // state arrays
  onMask = new Array(N).fill(false);
  ema    = new Array(N).fill(0);
}

function draw() {
  background('black');

  // draw current video frame into low-res buffer
  vidLayer.image(video, 0, 0, cols, rows);
  vidLayer.loadPixels();
  if (!vidLayer.pixels || vidLayer.pixels.length === 0) return;

  glowLayer.clear();

  // slow drift
  if (DRIFT_FRAMES > 0 && frameCount % DRIFT_FRAMES === 0) {
    phase = (phase + 1) % letters.length;
  }

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const idx = x + y * cols;
      const p = idx * 4;

      // sample video
      let r = vidLayer.pixels[p + 0];
      let g = vidLayer.pixels[p + 1];
      let b = vidLayer.pixels[p + 2];

      // brightness + gain + smoothing
      let br = (r + g + b) / 3;
      br = constrain(br * GAIN, 0, 255);
      ema[idx] = lerp(ema[idx], br, SMOOTH);
      const brightness = ema[idx];

      // hysteresis mask for showing letters (lower ON_T to include darker parts)
      if (onMask[idx]) {
        if (brightness < OFF_T) onMask[idx] = false;
      } else {
        if (brightness > ON_T) onMask[idx] = true;
      }
      if (!onMask[idx]) continue;

      // base position
      let drawX = x * pixelSize;
      let drawY = y * pixelSize;

      // touch push (break the disco ball)
      if (touchPos) {
        const dx = drawX - touchPos.x;
        const dy = drawY - touchPos.y;
        const d2 = dx*dx + dy*dy;
        const r2 = touchRadius * touchRadius;
        if (d2 < r2) {
          const d = sqrt(d2) || 0.001;
          const push = map(d, 0, touchRadius, 16, 0); // max push at center
          drawX += (dx / d) * push;
          drawY += (dy / d) * push;
        }
      }

      // choose a letter (stable per cell, with optional drift)
      const char = letters[(idx + phase) % letters.length];

      // ---- Color from brightness via 6-step palette (light->dark) ----
      const col = colorFromBrightness(brightness);

      // ---------- FILMIC BLOOM SOURCE ----------
      const w = smoothKnee(brightness, BLOOM_THRESH, BLOOM_KNEE); // 0..1
      if (w > 0.0) {
        const a = BLOOM_ALPHA * w;
        const scale = lerp(BLOOM_SCALE_MIN, BLOOM_SCALE_MAX, w);
        glowLayer.fill(red(col), green(col), blue(col), a);
        glowLayer.textSize(pixelSize * scale);
        glowLayer.text(char, drawX + pixelSize / 2, drawY + pixelSize / 2);
      }

      // ---------- MAIN LETTER (sharp) ----------
      fill(col);
      textSize(pixelSize);
      text(char, drawX + pixelSize / 2, drawY + pixelSize / 2);
    }
  }

  // multi-pass blur for soft bloom
  for (let i = 0; i < BLUR_PASSES; i++) {
    glowLayer.filter(BLUR, BLUR_RADIUS);
  }

  // composite bloom
  if (USE_ADD_BLEND) {
    push();
    blendMode(ADD);
    image(glowLayer, 0, 0);
    pop();
  } else {
    image(glowLayer, 0, 0);
  }
}

// Map 0..255 brightness → palette index (0 = lightest, last = darkest)
function colorFromBrightness(br) {
  // invert mapping so higher brightness -> lighter palette entries
  const n = PALETTE.length;
  // index range [0..n-1], where br=255 -> 0 (light), br=0 -> n-1 (dark)
  const idx = constrain(Math.floor(map(br, 0, 255, n - 1, 0)), 0, n - 1);
  return PALETTE[idx];
}

// soft knee (filmic style) remap: returns 0..1
function smoothKnee(v, t, k) {
  if (k <= 0) return v > t ? 1 : 0;
  const lo = t, hi = t + k;
  if (v <= lo) return 0;
  if (v >= hi) return 1;
  const x = (v - lo) / (hi - lo); // smoothstep
  return x * x * (3 - 2 * x);
}

// Touch / mouse
function mousePressed() { touchPos = { x: mouseX, y: mouseY }; }
function mouseReleased() { touchPos = null; }
function touchStarted()  { touchPos = { x: mouseX, y: mouseY }; }
function touchEnded()    { touchPos = null; }
