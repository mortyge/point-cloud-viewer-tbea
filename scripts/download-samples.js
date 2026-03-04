/**
 * 下载 glTF 示例模型 (用于 Draco/glTF 功能测试)
 * 运行: node scripts/download-samples.js
 *
 * 下载到 public/samples/ 目录
 */

import fs from 'fs';
import path from 'path';
import https from 'https';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const OUT_DIR = path.join(__dirname, '../public/samples');
const BASE = 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0';

/** 小型 glTF 示例 (部分含 Draco) */
const SAMPLES = [
  { name: 'Avocado', file: 'Avocado/glTF/Avocado.gltf' },
  { name: 'Box', file: 'Box/glTF/Box.gltf' },
  { name: 'Duck', file: 'Duck/glTF/Duck.gltf' },
  { name: 'CesiumMilkTruck', file: 'CesiumMilkTruck/glTF/CesiumMilkTruck.gltf' },
];

function download(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      if (res.statusCode === 302 || res.statusCode === 301) {
        return download(res.headers.location).then(resolve).catch(reject);
      }
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve(Buffer.concat(chunks)));
      res.on('error', reject);
    }).on('error', reject);
  });
}

async function main() {
  if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

  for (const s of SAMPLES) {
    const url = `${BASE}/${s.file}`;
    const outPath = path.join(OUT_DIR, `${s.name}.gltf`);
    try {
      console.log('下载:', s.name, '...');
      const data = await download(url);
      fs.writeFileSync(outPath, data);
      console.log('  已保存:', outPath);
    } catch (e) {
      console.error('  失败:', e.message);
    }
  }

  console.log('\n使用方式: 点击「加载 glTF+Draco」，选择 public/samples/*.gltf');
  console.log('注意: 上述示例可能不含 Draco 压缩，仍可加载为 mesh 顶点点云');
}

main();
