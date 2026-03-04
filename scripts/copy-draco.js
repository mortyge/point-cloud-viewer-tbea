/**
 * 将 Three.js Draco 解码器复制到 public/draco/
 * 供 DRACOLoader 使用
 */
const fs = require('fs');
const path = require('path');

const src = path.join(__dirname, '../node_modules/three/examples/jsm/libs/draco');
const dest = path.join(__dirname, '../public/draco');

if (!fs.existsSync(src)) {
  console.warn('Draco source not found, skipping copy');
  process.exit(0);
}

if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });

['draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js'].forEach((f) => {
  const srcPath = path.join(src, f);
  const gltfPath = path.join(src, 'gltf', f);
  const destPath = path.join(dest, f);
  if (fs.existsSync(srcPath)) {
    fs.copyFileSync(srcPath, destPath);
    console.log('Copied', f);
  } else if (fs.existsSync(gltfPath)) {
    fs.copyFileSync(gltfPath, destPath);
    console.log('Copied gltf/', f);
  }
});
