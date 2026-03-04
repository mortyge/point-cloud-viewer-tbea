/**
 * 生成百万级示例点云数据 - 用于演示
 * 模拟电力设备/变电站场景点云
 */

import type { PointCloudPoint } from './JsonCsvLoader';

/** 生成球体表面 + 随机噪声的合成点云 */
export function generateSamplePointCloud(count: number): PointCloudPoint[] {
  const points: PointCloudPoint[] = [];
  const radius = 30;
  const center = { x: 0, y: 0, z: 0 };

  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const r = radius * (0.8 + Math.random() * 0.4);
    const x = center.x + r * Math.sin(phi) * Math.cos(theta) + (Math.random() - 0.5) * 2;
    const y = center.y + r * Math.sin(phi) * Math.sin(theta) + (Math.random() - 0.5) * 2;
    const z = center.z + r * Math.cos(phi) + (Math.random() - 0.5) * 2;
    const intensity = Math.floor(Math.random() * 256);
    points.push({ x, y, z, intensity });
  }

  return points;
}

/** 导出为 JSON 字符串 */
export function toJson(points: PointCloudPoint[]): string {
  return JSON.stringify(points);
}

/** 导出为 CSV 字符串 */
export function toCsv(points: PointCloudPoint[]): string {
  const header = 'x,y,z,intensity';
  const rows = points.map((p) => `${p.x},${p.y},${p.z},${p.intensity ?? 0}`);
  return [header, ...rows].join('\n');
}
