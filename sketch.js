// ---- Fixed design size for phone-first layout
const DESIGN_W = 390;
const DESIGN_H = 844;

// ---- Backdrop video scale/pan (unchanged; affects ONLY the backdrop)
const VIDEO_SCALE    = 2;   // keep your original backdrop look
const VIDEO_OFFSET_X = 0;   // pan horizontally in sampling space (cols/rows units)
const VIDEO_OFFSET_Y = -15; // pan vertically in sampling space (negative = move up)

// ---- Raw video backdrop (drawn behind letters)
const VIDEO_BG_ALPHA = 0.2;          // 0..1 opacity for backdrop video
const VIDEO_BG_TINT  = null;         // e.g. [255, 230, 200] or null for no tint

// ---- Letters sampling (NEW: affects ONLY the letters disco ball)
const LETTER_SCALE    = 0.0005; // try 1.1–1.6 to resize the letters-ball
const LETTER_OFFSET_X = -10;    // in grid columns (small ints like -8..+8)
const LETTER_OFFSET_Y = -10;    // in grid rows (small ints like -8..+8)

// Your original controls
let video;
let pixelSize = 7;
let letters = "GHULAM";
let nameInput;

let glowLayer;   // blurred bloom overlay (design size)
let vidLayer;    // low-res sampling buffer

// anti-flicker controls
let ON_T = 120;
let OFF_T = 90;
const SMOOTH = 0.25;
const GAIN = 1.2;

// grid / state
let cols, rows, N;
let onMask = null;
let ema = null;

// slow letter drift (set to 0 to disable)
const DRIFT_FRAMES = 8;
let phase = 0;

// touch interaction
let touchPos = null;   // {x,y} while pressed
let touchRadius = 100; // px radius of push (in design units)

// ---- Filmic bloom controls ----
const BLOOM_THRESH = 150;
const BLOOM_KNEE   = 40;
const BLOOM_ALPHA  = 110;
const BLOOM_SCALE_MIN = 2.2;
const BLOOM_SCALE_MAX = 3.8;
const BLUR_RADIUS  = 4;
const BLUR_PASSES  = 2;
const USE_ADD_BLEND = true;

// ---- Brightness->Palette (light → dark) ----
const PALETTE_HEX = ["#F1F1F1", "#B0B0B0", "#666666", "#484848", "#343434", "#222222"];
let PALETTE = [];

// Mobile-safe canvas scaling
let scaleS = 1;
let cw = 0, ch = 0;

// Offscreen full-design canvas
let ui;

// Optional safe-area (notch) insets (in design units)
let safe = { top: 0, right: 0, bottom: 0, left: 0 };

// Background image
let bgImg;

// ---------- Assets ----------
function preload() {
  // Background image (cover)
  bgImg = loadImage('bg4jpg.jpg');

  // Build p5.Color palette once
  PALETTE = PALETTE_HEX.map(h => color(h));
}

function setup() {
  // (kept as in your original)
  let dpr = window.devicePixelRatio || 1;
  createCanvas(windowWidth * dpr, windowHeight * dpr);
  pixelDensity(dpr);

  const c = createCanvas(10, 10);
  c.parent('app');

  // Get the name input element
  nameInput = document.getElementById('name-input');
  
  // Add event listener for input changes
  if (nameInput) {
    nameInput.addEventListener('input', function() {
      const newName = this.value.trim().toUpperCase();
      if (newName.length > 0) {
        letters = newName;
        // Add visual feedback
        this.style.borderColor = 'rgba(255, 255, 255, 0.8)';
        setTimeout(() => {
          this.style.borderColor = 'rgba(255, 255, 255, 0.3)';
        }, 500);
      } else {
        letters = "GHULAM"; // Default fallback
      }
    });
    
    // Add focus/blur effects
    nameInput.addEventListener('focus', function() {
      this.style.transform = 'scale(1.05)';
    });
    
    nameInput.addEventListener('blur', function() {
      this.style.transform = 'scale(1)';
    });
  }

  // Offscreen canvas at design resolution
  ui = createGraphics(DESIGN_W, DESIGN_H);
  ui.textAlign(CENTER, CENTER);
  ui.noStroke();

  // Video element
  video = createVideo('discoball.mp4');
  video.volume(0);
  if (video.elt) {
    video.elt.muted = true;
    video.elt.setAttribute('playsinline','');
  }
  video.loop();
  video.play();
  video.hide();

  // Set up grid in DESIGN space
  cols = Math.floor(DESIGN_W / pixelSize);
  rows = Math.floor(DESIGN_H / pixelSize);
  N = cols * rows;

  // Buffers in DESIGN space
  vidLayer  = createGraphics(cols, rows);
  glowLayer = createGraphics(DESIGN_W, DESIGN_H);
  glowLayer.textAlign(CENTER, CENTER);
  glowLayer.noStroke();

  // State arrays
  onMask = new Array(N).fill(false);
  ema    = new Array(N).fill(0);

  // Prevent page scroll during touch
  document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });

  resizeToFit();
}

function windowResized() {
  resizeToFit();
}

function resizeToFit() {
  const ww = windowWidth;
  const wh = windowHeight;

  // Check if we're on mobile (small screen or mobile device)
  const isMobile = ww <= 600 || wh <= 900 || 
                   /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  
  // Detect Safari on iOS
  const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  
  if (isMobile) {
    // On mobile: fill entire viewport including safe areas
    scaleS = 1; // We'll scale the design content to fit
    
    // Handle different environments (local vs GitHub Pages)
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      // Local development
      cw = ww;
      ch = wh;
    } else {
      // Production (GitHub Pages, etc.) - use more conservative sizing
      cw = Math.min(ww, window.innerWidth);
      ch = Math.min(wh, window.innerHeight);
    }
  } else {
    // On desktop: maintain aspect ratio
    scaleS = Math.min(ww / DESIGN_W, wh / DESIGN_H);
    cw = Math.round(DESIGN_W * scaleS);
    ch = Math.round(DESIGN_H * scaleS);
  }
  
  resizeCanvas(cw, ch);
  readSafeArea();
}

function readSafeArea() {
  // Read CSS safe-area insets from #safeprobe (set in index.html/style.css)
  const probe = document.getElementById('safeprobe');
  if (!probe) { safe = { top:0,right:0,bottom:0,left:0 }; return; }
  const cs = getComputedStyle(probe);

  const pxTop    = parseFloat(cs.paddingTop)    || 0;
  const pxRight  = parseFloat(cs.paddingRight)  || 0;
  const pxBottom = parseFloat(cs.paddingBottom) || 0;
  const pxLeft   = parseFloat(cs.paddingLeft)   || 0;

  // Convert window CSS px to design units via scale
  safe.top    = pxTop    / scaleS;
  safe.right  = pxRight  / scaleS;
  safe.bottom = pxBottom / scaleS;
  safe.left   = pxLeft   / scaleS;
}

function draw() {
  // --- Draw everything in DESIGN space onto 'ui' ---
  ui.push();

  // 1) Background image (cover)
  drawImageCover(ui, bgImg, 0, 0, DESIGN_W, DESIGN_H);

  // 2) Raw video backdrop (cover, behind letters)
  // --- Backdrop video aligned using BACKDROP params (VIDEO_*), unchanged ---
  const fitBG = fitRect(getVideoW(video), getVideoH(video), cols, rows);

  const vwBG = fitBG.w * VIDEO_SCALE;
  const vhBG = fitBG.h * VIDEO_SCALE;
  const vxBG = (cols - vwBG) / 2 + VIDEO_OFFSET_X;
  const vyBG = (rows - vhBG) / 2 + VIDEO_OFFSET_Y;

  // Map from sampling (cols×rows) -> design (DESIGN_W×DESIGN_H)
  const scaleToDesignX = DESIGN_W / cols;
  const scaleToDesignY = DESIGN_H / rows;
  const dx = vxBG * scaleToDesignX;
  const dy = vyBG * scaleToDesignY;
  const dw = vwBG * scaleToDesignX;
  const dh = vhBG * scaleToDesignY;

  ui.push();
  ui.blendMode(SCREEN); // keep backdrop subtle via alpha, not additive letters
  if (VIDEO_BG_TINT && VIDEO_BG_TINT.length === 3) {
    ui.tint(VIDEO_BG_TINT[0], VIDEO_BG_TINT[1], VIDEO_BG_TINT[2], VIDEO_BG_ALPHA * 255);
  } else {
    ui.tint(255, VIDEO_BG_ALPHA * 255);
  }
  ui.image(video, dx, dy, dw, dh);
  ui.pop();

  // 3) Clear glow layer
  glowLayer.clear();

  // 4) Sample video into low-res buffer (LETTERS EXACTLY MATCH BACKDROP)
vidLayer.push();
vidLayer.clear();

// Use SAME rect as backdrop (computed earlier from VIDEO_* params)
const vwL = vwBG/2;
const vhL = vhBG/3.5;
const vxL = Math.floor(vxBG/2);
const vyL = Math.floor(vyBG)/4.5;

// Draw into the sampling buffer used by the LETTERS
vidLayer.image(video, vxL, vyL, vwL, vhL);
vidLayer.loadPixels();
vidLayer.pop();

  if (!vidLayer.pixels || vidLayer.pixels.length === 0) {
    ui.pop();
    image(ui, 0, 0, width, height);
    return;
  }

  // slow drift
  if (DRIFT_FRAMES > 0 && frameCount % DRIFT_FRAMES === 0) {
    phase = (phase + 1) % letters.length;
  }

  // 5) Letters & glow based on brightness
  ui.textAlign(CENTER, CENTER);
  const colorMap = {
    'G': color('#F0F0F0'),
    'H': color('#F1F1F1'),
    'U': color('#666666'),
    'L': color('#FFFFFF'),
    'A': color('#6F7C80'),
    'M': color('#666666')
  };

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

      // hysteresis on/off
      if (onMask[idx]) {
        if (brightness < OFF_T) onMask[idx] = false;
      } else {
        if (brightness > ON_T) onMask[idx] = true;
      }
      if (!onMask[idx]) continue;

      // base position in DESIGN space
      let drawX = x * pixelSize;
      let drawY = y * pixelSize;

      // touch push in DESIGN units
      if (touchPos) {
        const dxp = drawX - touchPos.x;
        const dyp = drawY - touchPos.y;
        const d2 = dxp*dxp + dyp*dyp;
        const r2 = touchRadius * touchRadius;
        if (d2 < r2) {
          const d = sqrt(d2) || 0.001;
          const push = map(d, 0, touchRadius, 16, 0);
          drawX += (dxp / d) * push;
          drawY += (dyp / d) * push;
        }
      }

      // letter + color
      const char = letters[(idx + phase) % letters.length];
      const col = colorMap[char] || color('#F1F1F1');

      // FILMIC BLOOM SOURCE (draw into glowLayer)
      const w = smoothKnee(brightness, BLOOM_THRESH, BLOOM_KNEE); // 0..1
      if (w > 0.0) {
        const a = BLOOM_ALPHA * w;
        const scale = lerp(BLOOM_SCALE_MIN, BLOOM_SCALE_MAX, w);
        glowLayer.fill(red(col), green(col), blue(col), a);
        glowLayer.textSize(pixelSize * scale);
        glowLayer.textStyle(BOLD);
        glowLayer.text(char, drawX + pixelSize / 2, drawY + pixelSize / 2);
      }

      // MAIN LETTER (sharp) onto ui
      ui.fill(col);
      ui.textSize(pixelSize);
      ui.textStyle(BOLD);
      ui.text(char, drawX + pixelSize / 2, drawY + pixelSize / 2);
    }
  }

  // 6) Multi-pass blur for soft bloom
  for (let i = 0; i < BLUR_PASSES; i++) {
    glowLayer.filter(BLUR, BLUR_RADIUS);
  }

  // 7) Composite bloom onto ui
  ui.push();
  if (USE_ADD_BLEND) ui.blendMode(ADD);
  ui.image(glowLayer, 0, 0);
  ui.pop();

  ui.pop();

  // --- Blit design -> visible canvas (centered, letterboxed if needed)
  // Check if we're on mobile
  const isMobile = width <= 600 || height <= 900;
  
  if (isMobile) {
    // On mobile: scale design to cover entire canvas (like CSS background-size: cover)
    const scaleX = width / DESIGN_W;
    const scaleY = height / DESIGN_H;
    const scale = Math.max(scaleX, scaleY); // Use cover scaling to fill entire screen
    
    const scaledW = DESIGN_W * scale;
    const scaledH = DESIGN_H * scale;
    const offsetX = (width - scaledW) / 2;
    const offsetY = (height - scaledH) / 2;
    
    // Debug: log dimensions and environment info
    if (frameCount % 60 === 0) { // Log once per second
      console.log('Mobile dimensions:', { 
        width, height, DESIGN_W, DESIGN_H, scaleX, scaleY, scale, offsetX, offsetY,
        userAgent: navigator.userAgent,
        viewport: { width: window.innerWidth, height: window.innerHeight },
        devicePixelRatio: window.devicePixelRatio,
        location: window.location.hostname
      });
    }
    
    // Fill background with black first
    background(0);
    
    // Simple cover scaling - this will crop edges but maintain aspect ratio
    image(ui, offsetX, offsetY, scaledW, scaledH);
  } else {
    // On desktop: maintain aspect ratio
    image(ui, 0, 0, width, height);
  }

  // Optional portrait hint
  if (width > height) {
    push();
    noStroke(); fill(0, 140); rect(0, 0, width, height);
    fill(255); textAlign(CENTER, CENTER); textSize(16);
    text('Best viewed in portrait', width/2, height/2);
    pop();
  }

  
}

// Map 0..255 brightness → palette index (0 = lightest, last = darkest)
function colorFromBrightness(br) {
  const n = PALETTE.length;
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

// Size a source (sw×sh) to fit inside a dest (dw×dh) with aspect preserved;
// returns coords in dest space {x,y,w,h}
function fitRect(sw, sh, dw, dh) {
  if (!sw || !sh) return { x:0, y:0, w:dw, h:dh };
  const s = Math.min(dw / sw, dh / sh);
  const w = Math.round(sw * s);
  const h = Math.round(sh * s);
  const x = Math.floor((dw - w) / 2);
  const y = Math.floor((dh - h) / 2);
  return { x, y, w, h };
}

// Draw an image as CSS background-size: cover
function drawImageCover(g, img, x, y, w, h) {
  if (!img || !img.width || !img.height) {
    g.background(0); // fallback
    return;
  }
  const s = Math.max(w / img.width, h / img.height);
  const dw = Math.ceil(img.width * s);
  const dh = Math.ceil(img.height * s);
  const dx = x + Math.floor((w - dw) / 2);
  const dy = y + Math.floor((h - dh) / 2);
  g.image(img, dx, dy, dw, dh);
}

// Safely get intrinsic video dimensions
function getVideoW(vid) {
  return (vid && vid.elt && vid.elt.videoWidth) ? vid.elt.videoWidth : (vid?.width || 0);
}
function getVideoH(vid) {
  return (vid && vid.elt && vid.elt.videoHeight) ? vid.elt.videoHeight : (vid?.height || 0);
}

// Touch / mouse in DESIGN coordinates
function mousePressed()  { touchPos = toDesign(mouseX, mouseY); }
function mouseReleased() { touchPos = null; }
function touchStarted()  { touchPos = toDesign(mouseX, mouseY); }
function touchEnded()    { touchPos = null; }

function toDesign(x, y) {
  // Visible canvas -> design space
  const isMobile = width <= 600 || height <= 900;
  
  if (isMobile) {
    // On mobile: account for the scaling and offset
    const scaleX = width / DESIGN_W;
    const scaleY = height / DESIGN_H;
    const scale = Math.max(scaleX, scaleY);
    
    const scaledW = DESIGN_W * scale;
    const scaledH = DESIGN_H * scale;
    const offsetX = (width - scaledW) / 2;
    const offsetY = (height - scaledH) / 2;
    
    const designX = (x - offsetX) / scale;
    const designY = (y - offsetY) / scale;
    
    return { x: constrain(designX, 0, DESIGN_W), y: constrain(designY, 0, DESIGN_H) };
  } else {
    // On desktop: use original scaling
    return { x: constrain(x / scaleS, 0, DESIGN_W), y: constrain(y / scaleS, 0, DESIGN_H) };
  }
}
