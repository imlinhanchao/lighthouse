// Build-time script protection: minify -> obfuscate -> RC4 encrypt -> loader.
//
// Note: anything shipped to a browser can ultimately be recovered by a
// determined user. This multi-layer pipeline raises the cost of casual
// inspection/copying; it is not a substitute for server-side secrets.
import { createHash } from 'node:crypto';
import JavaScriptObfuscator from 'javascript-obfuscator';
import { transform } from 'esbuild';

const OBFUSCATOR_OPTIONS = {
  compact: true,
  simplify: true,
  identifierNamesGenerator: 'hexadecimal',
  renameGlobals: false,
  renameProperties: false,
  controlFlowFlattening: true,
  controlFlowFlatteningThreshold: 0.35,
  deadCodeInjection: true,
  deadCodeInjectionThreshold: 0.08,
  stringArray: true,
  stringArrayThreshold: 0.75,
  stringArrayEncoding: ['rc4'],
  stringArrayRotate: true,
  stringArrayShuffle: true,
  stringArrayWrappersCount: 2,
  stringArrayWrappersChainedCalls: true,
  stringArrayWrappersType: 'variable',
  splitStrings: true,
  splitStringsChunkLength: 8,
  unicodeEscapeSequence: false,
  selfDefending: false,
  debugProtection: false,
  seed: 20261223,
};

function rc4(bytes, keyBytes) {
  const s = new Uint8Array(256);
  for (let i = 0; i < 256; i++) s[i] = i;
  let j = 0;
  for (let i = 0; i < 256; i++) {
    j = (j + s[i] + keyBytes[i % keyBytes.length]) & 255;
    const t = s[i]; s[i] = s[j]; s[j] = t;
  }
  const out = new Uint8Array(bytes.length);
  let i = 0;
  j = 0;
  for (let p = 0; p < bytes.length; p++) {
    i = (i + 1) & 255;
    j = (j + s[i]) & 255;
    const t = s[i]; s[i] = s[j]; s[j] = t;
    out[p] = bytes[p] ^ s[(s[i] + s[j]) & 255];
  }
  return out;
}

// Deterministic per-payload key keeps rebuilds reproducible. The key is
// embedded in the loader (the browser must decrypt), split around the payload.
function deriveKey(payload, label) {
  return createHash('sha256').update('harborlight::' + label + '::' + payload).digest('hex').slice(0, 32);
}

function encryptPayload(code, label) {
  const key = deriveKey(code, label);
  const cipher = rc4(Buffer.from(code, 'utf8'), Buffer.from(key, 'utf8'));
  return {
    ciphertext: Buffer.from(cipher).toString('base64'),
    key,
  };
}

// Self-contained browser loader (ES5 syntax, synchronous, no external deps).
// Uses indirect eval so the decrypted script runs in global scope (the SDK
// bundle assigns window.FishpiPlay and the game bundle is an IIFE).
function buildLoader(cipherB64, key) {
  const k = Buffer.from(key, 'utf8').toString('base64');
  const raw = `(function(){
var D=atob(${JSON.stringify(cipherB64)}),K=atob(${JSON.stringify(k)}),n=D.length,S=[],j=0,i=0,t=0,p=0,x=0;
for(i=0;i<256;i++)S[i]=i;
for(i=0;i<256;i++){j=(j+S[i]+K.charCodeAt(i%K.length))&255;t=S[i];S[i]=S[j];S[j]=t;}
var out=new Uint8Array(n);i=0;j=0;
for(p=0;p<n;p++){i=(i+1)&255;j=(j+S[i])&255;t=S[i];S[i]=S[j];S[j]=t;out[p]=D.charCodeAt(p)^S[(S[i]+S[j])&255];}
var js=new TextDecoder("utf-8").decode(out);
(0,eval)(js);
})();`;
  return transform(raw, { loader: 'js', minify: true, target: ['es2017'] }).then((r) => r.code.trim());
}

export async function protectScript(code, { minify = true, protect = true, label = 'script', banner = '' } = {}) {
  let js = code;
  if (minify) {
    const res = await transform(js, { loader: 'js', minify: true, target: ['es2020'], legalComments: 'none' });
    js = res.code.trim();
  }
  if (!protect) {
    const comment = banner ? `/*! ${banner} */\n` : '';
    return `<script>\n${comment}${js}\n</script>`;
  }
  let obfuscated = JavaScriptObfuscator.obfuscate(js, OBFUSCATOR_OPTIONS).getObfuscatedCode();
  obfuscated = obfuscated.trim();
  const { ciphertext, key } = encryptPayload(obfuscated, label);
  const loader = await buildLoader(ciphertext, key);
  const comment = banner ? `/*! ${banner} | obfuscated + encrypted */` : '/* obfuscated + encrypted */';
  return `<script>${comment}\n${loader}</script>`;
}

export const protectOptions = OBFUSCATOR_OPTIONS;
