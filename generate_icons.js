const fs = require('fs');
const path = require('path');

const icons = [
  'home.png',
  'home-active.png',
  'article.png', // For 'Explore'
  'article-active.png',
  'chat.png',
  'chat-active.png',
  'discovery.png', // New for 'Discovery'
  'discovery-active.png',
  'user.png',
  'user-active.png',
  'search.png',
  'pencil.png',
  'eye.png',
  'heart.png',
  'settings.png',
  'play.png',
  'chevron-up.png',
  'chevron-down.png'
];

const assetsDir = path.join(__dirname, 'miniprogram-client', 'assets');
const iconsDir = path.join(assetsDir, 'icons');

// Minimal 1x1 Transparent PNG
const pngBuffer = Buffer.from([
  0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
  0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4,
  0x89, 0x00, 0x00, 0x00, 0x0A, 0x49, 0x44, 0x41,
  0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00,
  0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE,
  0x42, 0x60, 0x82
]);

if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

icons.forEach(icon => {
  const filePath = path.join(iconsDir, icon);
  if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, pngBuffer);
      console.log(`Generated icon: ${icon}`);
  }
});

const placeholderPath = path.join(assetsDir, 'placeholder.png');
if (!fs.existsSync(placeholderPath)) {
    fs.writeFileSync(placeholderPath, pngBuffer);
}
