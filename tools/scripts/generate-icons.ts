/**
 * Generate app icons from the SVG source.
 *
 * Prerequisites: pnpm add -D sharp (run once)
 * Usage: tsx tools/scripts/generate-icons.ts
 */
import sharp from 'sharp';
import { readFileSync, writeFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const publicDir = resolve(__dirname, '../../apps/web/public');
const svgPath = resolve(publicDir, 'icon.svg');
const svg = readFileSync(svgPath);

async function generate() {
  // favicon.ico (48x48)
  const ico48 = await sharp(svg).resize(48, 48).png().toBuffer();
  writeFileSync(resolve(publicDir, 'favicon.ico'), ico48);

  // Apple touch icon (180x180)
  const apple = await sharp(svg).resize(180, 180).png().toBuffer();
  writeFileSync(resolve(publicDir, 'apple-touch-icon.png'), apple);

  // PWA icons
  const icon192 = await sharp(svg).resize(192, 192).png().toBuffer();
  writeFileSync(resolve(publicDir, 'icon-192.png'), icon192);

  const icon512 = await sharp(svg).resize(512, 512).png().toBuffer();
  writeFileSync(resolve(publicDir, 'icon-512.png'), icon512);

  console.log('Icons generated in apps/web/public/');
}

generate().catch(console.error);
