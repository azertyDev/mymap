#!/usr/bin/env node
/**
 * Download OSM tiles for Uzbekistan (bounding box) at zoom levels 2–10.
 * Tiles are saved to public/tiles/{z}/{x}/{y}.png
 *
 * Usage: node scripts/download-tiles.mjs
 */

import fs from 'fs';
import path from 'path';
import https from 'https';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const TILES_DIR = path.join(ROOT, 'public', 'tiles');

// Uzbekistan bounding box (with some padding)
const BOUNDS = {
  minLng: 55.5,
  maxLng: 73.5,
  minLat: 36.5,
  maxLat: 46.0,
};

const MIN_ZOOM = 2;
const MAX_ZOOM = 10;

// Use OSM tile server with proper User-Agent
const TILE_URL = (z, x, y) =>
  `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;

// Delay between requests to respect OSM usage policy (ms)
const DELAY_MS = 100;

function lngToTileX(lng, zoom) {
  return Math.floor(((lng + 180) / 360) * Math.pow(2, zoom));
}

function latToTileY(lat, zoom) {
  const latRad = (lat * Math.PI) / 180;
  return Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) *
      Math.pow(2, zoom)
  );
}

function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    const dir = path.dirname(dest);
    fs.mkdirSync(dir, { recursive: true });

    // Skip if already exists
    if (fs.existsSync(dest)) {
      resolve('skip');
      return;
    }

    const file = fs.createWriteStream(dest);
    https
      .get(
        url,
        {
          headers: {
            'User-Agent': 'MyMap-TileDownloader/1.0 (educational project)',
          },
        },
        (res) => {
          if (res.statusCode !== 200) {
            file.close();
            fs.unlinkSync(dest);
            reject(new Error(`HTTP ${res.statusCode} for ${url}`));
            return;
          }
          res.pipe(file);
          file.on('finish', () => {
            file.close();
            resolve('ok');
          });
        }
      )
      .on('error', (err) => {
        file.close();
        if (fs.existsSync(dest)) fs.unlinkSync(dest);
        reject(err);
      });
  });
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  let totalTiles = 0;
  let downloaded = 0;
  let skipped = 0;
  let errors = 0;

  // First pass: count tiles
  for (let z = MIN_ZOOM; z <= MAX_ZOOM; z++) {
    const n = Math.pow(2, z);
    const minX = Math.max(0, lngToTileX(BOUNDS.minLng, z));
    const maxX = Math.min(n - 1, lngToTileX(BOUNDS.maxLng, z));
    const minY = Math.max(0, latToTileY(BOUNDS.maxLat, z)); // Note: lat is inverted
    const maxY = Math.min(n - 1, latToTileY(BOUNDS.minLat, z));
    const count = (maxX - minX + 1) * (maxY - minY + 1);
    totalTiles += count;
    console.log(`  Zoom ${z}: ${maxX - minX + 1}×${maxY - minY + 1} = ${count} tiles`);
  }

  console.log(`\nTotal tiles to download: ${totalTiles}`);
  console.log(`Output directory: ${TILES_DIR}\n`);

  // Second pass: download
  for (let z = MIN_ZOOM; z <= MAX_ZOOM; z++) {
    const n = Math.pow(2, z);
    const minX = Math.max(0, lngToTileX(BOUNDS.minLng, z));
    const maxX = Math.min(n - 1, lngToTileX(BOUNDS.maxLng, z));
    const minY = Math.max(0, latToTileY(BOUNDS.maxLat, z));
    const maxY = Math.min(n - 1, latToTileY(BOUNDS.minLat, z));

    console.log(`📦 Zoom ${z}...`);

    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        const url = TILE_URL(z, x, y);
        const dest = path.join(TILES_DIR, `${z}`, `${x}`, `${y}.png`);

        try {
          const result = await downloadFile(url, dest);
          if (result === 'skip') {
            skipped++;
          } else {
            downloaded++;
            await sleep(DELAY_MS);
          }
        } catch (err) {
          errors++;
          console.error(`  ❌ ${z}/${x}/${y}: ${err.message}`);
        }

        const progress = downloaded + skipped + errors;
        if (progress % 50 === 0) {
          process.stdout.write(
            `\r  Progress: ${progress}/${totalTiles} (${downloaded} new, ${skipped} cached, ${errors} errors)`
          );
        }
      }
    }
    console.log(`\n  ✅ Zoom ${z} done`);
  }

  console.log(`\n🎉 Done!`);
  console.log(`  Downloaded: ${downloaded}`);
  console.log(`  Skipped (cached): ${skipped}`);
  console.log(`  Errors: ${errors}`);
  console.log(`  Total: ${downloaded + skipped + errors}/${totalTiles}`);
}

main().catch(console.error);
