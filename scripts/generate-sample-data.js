/**
 * 生成示例数据 - 供 Point Cloud Viewer 使用
 * 运行: node scripts/generate-sample-data.js
 *
 * 输出:
 * - public/samples/pointcloud-100k.json
 * - public/samples/pointcloud-100k.csv
 * - public/samples/onnx-inference-100k.json
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const OUT_DIR = path.join(__dirname, '../public/samples');

const rand = (min, max) => min + Math.random() * (max - min);

/** 生成球体表面 + 噪声的点云 */
function generatePointCloud(count) {
  const points = [];
  const radius = 30;
  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const r = radius * (0.8 + Math.random() * 0.4);
    points.push({
      x: r * Math.sin(phi) * Math.cos(theta) + rand(-1, 1),
      y: r * Math.sin(phi) * Math.sin(theta) + rand(-1, 1),
      z: r * Math.cos(phi) + rand(-1, 1),
      intensity: Math.floor(rand(0, 256)),
    });
  }
  return points;
}

/** 生成 ONNX 推理结果 (indices, scores) */
function generateInferenceResult(points, sampleCount = 5000) {
  const indices = [];
  const scores = [];
  const n = Math.min(sampleCount, points.length);
  for (let i = 0; i < n; i++) {
    indices.push(Math.floor(Math.random() * points.length));
    scores.push(rand(0, 1));
  }
  return { indices, scores };
}

function main() {
  if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

  const count = 100_000;
  console.log(`生成 ${count} 个点...`);
  const points = generatePointCloud(count);

  // JSON 点云
  const jsonPath = path.join(OUT_DIR, 'pointcloud-100k.json');
  fs.writeFileSync(jsonPath, JSON.stringify(points), 'utf-8');
  console.log('已写入:', jsonPath);

  // CSV 点云
  const csvPath = path.join(OUT_DIR, 'pointcloud-100k.csv');
  const header = 'x,y,z,intensity';
  const rows = points.map((p) => `${p.x},${p.y},${p.z},${p.intensity}`);
  fs.writeFileSync(csvPath, [header, ...rows].join('\n'), 'utf-8');
  console.log('已写入:', csvPath);

  // ONNX 推理结果
  const inference = generateInferenceResult(points);
  const onnxPath = path.join(OUT_DIR, 'onnx-inference-100k.json');
  fs.writeFileSync(onnxPath, JSON.stringify(inference, null, 2), 'utf-8');
  console.log('已写入:', onnxPath);

  console.log('\n使用方式:');
  console.log('1. 加载 JSON -> 选择 pointcloud-100k.json');
  console.log('2. 加载 CSV -> 选择 pointcloud-100k.csv');
  console.log('3. 加载点云后，点击「加载 ONNX 结果」-> 选择 onnx-inference-100k.json');
}

main();
