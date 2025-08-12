let video;
let pixelSize = 7;
let letters = "DARZI";
let glowLayer;

function preload() {
  video = createVideo("discoball.mp4"); // replace with your video file
}

function setup() {
  createCanvas(800, 500);
  video.volume(0); // mute so autoplay works
video.play();    // needed in some browsers
video.loop();

  pixelDensity(1);
  video.size(width / pixelSize, height / pixelSize);
  video.hide();
  video.loop();

  textAlign(CENTER, CENTER);
  textSize(pixelSize);
  noStroke();

  // Create a graphics buffer for glow
  glowLayer = createGraphics(width, height);
  glowLayer.textAlign(CENTER, CENTER);
  glowLayer.noStroke();
}

function draw() {
  background('black');
  
//   translate(0, height);
// rotate(-HALF_PI); // -90 degrees

  
  video.loadPixels();
  glowLayer.clear();

  // Define colors for each letter
 let colorMap = {
    'D': color('#FF6B6B'),  // red-ish
    'A': color('#F7C548'),  // yellow
    'R': color('#6BCB77'),  // green
    'Z': color('#4D96FF'),  // blue
    'I': color('#C084FC')   // purple
  };

  let letterIndex = 0;

  for (let y = 0; y < video.height; y++) {
    for (let x = 0; x < video.width; x++) {
      let index = (x + y * video.width) * 4;
      let r = video.pixels[index];
      let g = video.pixels[index + 1];
      let b = video.pixels[index + 2];
      let brightness = (r + g + b) / 3;

      // Skip black
      //if (r < 10 && g < 10 && b < 10) continue;

      let drawX = x * pixelSize;
      let drawY = y * pixelSize;

      if (brightness > 100) {
        let char = letters[letterIndex % letters.length];
        letterIndex++;

        // Hover erase
        if (
          mouseX > drawX &&
          mouseX < drawX + 100 &&
          mouseY > drawY &&
          mouseY < drawY + 100
        ) {
          continue;
        }

        let col = colorMap[char];

        // Draw faint glow on glowLayer
        glowLayer.fill(red(col), green(col), blue(col), 40); // low opacity
        glowLayer.textSize(pixelSize * 2);
        glowLayer.text(char, drawX + pixelSize / 2, drawY + pixelSize / 2);

        // Draw main text on canvas
        fill(col);
        textSize(pixelSize);
        text(char, drawX + pixelSize / 2, drawY + pixelSize / 2);
      }
    }
  }

  // Apply blur to glow layer
  glowLayer.filter(BLUR, 2); // increase for softer glow

  // Draw glow layer on top
  image(glowLayer, 0, 0);
}
