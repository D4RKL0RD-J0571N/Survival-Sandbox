import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const distDir = path.join(root, 'dist');

const requiredDistFiles = [
  'index.html',
  'manifest.webmanifest',
  'sw.js',
  'icon.svg',
  'favicon.ico',
  'apple-touch-icon.png',
  'pwa-192x192.png',
  'pwa-512x512.png',
  'pwa-maskable-512x512.png',
  'og-preview.jpg',
  'src/assets/images/title_key_art_1796803811900.jpg',
  'src/assets/images/tiles/meadow_grass.png',
  'src/assets/images/actors/explorer_front.png',
  'src/assets/images/ui/chrome/ui_panel_modal_9slice.png',
  'src/assets/images/items/wood_pickaxe.png',
  'src/assets/images/items/copper_ore.png',
  'src/assets/images/items/field_ration.png',
];

function walkSizeBytes(dir) {
  let total = 0;
  let files = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = walkSizeBytes(full);
      total += sub.total;
      files += sub.files;
    } else {
      total += fs.statSync(full).size;
      files += 1;
    }
  }
  return { total, files };
}

if (!fs.existsSync(distDir)) {
  console.error('ERROR: dist/ directory not found. Run `npm run build` first.');
  process.exit(1);
}

const missing = requiredDistFiles.filter((rel) => !fs.existsSync(path.join(distDir, rel)));
if (missing.length > 0) {
  console.error('ERROR: Missing required release assets in dist/:');
  for (const file of missing) console.error(`  - ${file}`);
  process.exit(1);
}

if (fs.existsSync(path.join(distDir, 'assets', 'aistudio'))) {
  console.error('ERROR: Raw upload directory dist/assets/aistudio must not ship in release bundles.');
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(path.join(distDir, 'manifest.webmanifest'), 'utf8'));
if (!manifest.name || !manifest.short_name || manifest.short_name.length > 12 || !Array.isArray(manifest.icons) || manifest.icons.length < 3) {
  console.error('ERROR: dist/manifest.webmanifest failed PWA completeness validation.');
  process.exit(1);
}

const { total, files } = walkSizeBytes(distDir);
const sizeMb = (total / (1024 * 1024)).toFixed(2);
console.log(`Release bundle verified: ${files} files (${sizeMb} MB) in dist/`);
console.log(`PWA Manifest: "${manifest.name}" (${manifest.short_name}), ${manifest.icons.length} icons, display=${manifest.display}`);
