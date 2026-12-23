#!/usr/bin/env node
// Bundle fishpi-play@0.0.6 as a browser IIFE and optionally inject it into the
// built index.html between the fishpi-play:start / fishpi-play:end markers.
//
// Usage:
//   node scripts/build-sdk.mjs            # rebuild SDK block and update index.html
//   node scripts/build-sdk.mjs --no-protect
// The main build pipeline (scripts/build.mjs) imports bundleSdk() directly.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { protectScript } from './lib/protect.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const SDK_VERSION = '0.0.6';

export function verifySdkVersion() {
  const pkgPath = resolve(ROOT, 'node_modules/fishpi-play/package.json');
  if (!existsSync(pkgPath)) throw new Error('fishpi-play is not installed. Run npm install first.');
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  if (pkg.version !== SDK_VERSION) {
    throw new Error(`Expected fishpi-play@${SDK_VERSION}, found ${pkg.version}. Pin the dependency before building.`);
  }
  return pkg.version;
}

export async function bundleSdk({ minify = true, protect = true } = {}) {
  verifySdkVersion();
  const result = await build({
    stdin: {
      contents: "import { GameSDK } from 'fishpi-play';\nwindow.FishpiPlay = { GameSDK };\n",
      resolveDir: ROOT,
      sourcefile: 'fishpi-play-entry.js',
      loader: 'js',
    },
    bundle: true,
    write: false,
    format: 'iife',
    target: ['es2020'],
    minify: false,
    legalComments: 'none',
    logLevel: 'silent',
  });
  const code = result.outputFiles[0].text;
  return protectScript(code, {
    minify,
    protect,
    label: 'fishpi-play',
    banner: `fishpi-play ${SDK_VERSION} (MIT) | bundled with esbuild for Harborlight`,
  });
}

export function wrapSdkBlock(scriptTag) {
  return `<!-- fishpi-play:start -->\n${scriptTag}\n<!-- fishpi-play:end -->`;
}

async function main() {
  const noProtect = process.argv.includes('--no-protect');
  const scriptTag = await bundleSdk({ minify: true, protect: !noProtect });
  const block = wrapSdkBlock(scriptTag);
  const htmlPath = resolve(ROOT, 'index.html');
  if (!existsSync(htmlPath)) throw new Error('index.html not found. Run npm run build first.');
  const html = readFileSync(htmlPath, 'utf8');
  const re = /<!-- fishpi-play:start -->[\s\S]*?<!-- fishpi-play:end -->/;
  if (!re.test(html)) throw new Error('fishpi-play markers not found in index.html.');
  writeFileSync(htmlPath, html.replace(re, block));
  console.log(`SDK block updated in index.html (${noProtect ? 'readable' : 'obfuscated + encrypted'}, ${block.length} bytes).`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => { console.error(err.message); process.exit(1); });
}
