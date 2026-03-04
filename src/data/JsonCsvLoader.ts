/**
 * JSON/CSV 点云数据加载器
 * 支持 x,y,z 及可选 intensity/classification
 */

import { logger } from '@/utils/logger';

export interface PointCloudPoint {
  x: number;
  y: number;
  z: number;
  intensity?: number;
  classification?: number;
  r?: number;
  g?: number;
  b?: number;
}

/** 从 JSON 数组解析点云 */
export function loadPointCloudJson(json: string): PointCloudPoint[] {
  try {
    const arr = JSON.parse(json);
    if (!Array.isArray(arr)) {
      logger.warn('JSON root is not array');
      return [];
    }
    const points: PointCloudPoint[] = [];
    for (const p of arr) {
      if (typeof p.x === 'number' && typeof p.y === 'number' && typeof p.z === 'number') {
        points.push({
          x: p.x,
          y: p.y,
          z: p.z,
          intensity: p.intensity,
          classification: p.classification,
          r: p.r,
          g: p.g,
          b: p.b,
        });
      }
    }
    logger.info('JSON point cloud loaded', { count: points.length });
    return points;
  } catch (e) {
    logger.error('JSON parse failed', { error: String(e) });
    return [];
  }
}

/** 从 CSV 解析点云 (支持 x,y,z 或 x,y,z,i 或 x,y,z,r,g,b) */
export function loadPointCloudCsv(csv: string): PointCloudPoint[] {
  const lines = csv.trim().split('\n');
  const points: PointCloudPoint[] = [];
  const header = lines[0]?.toLowerCase() ?? '';
  const hasHeader = header.includes('x') || header.includes('y');
  const start = hasHeader ? 1 : 0;

  for (let i = start; i < lines.length; i++) {
    const parts = lines[i].split(/[,\s]+/).map((s) => parseFloat(s.trim()));
    if (parts.length >= 3 && !parts.some(isNaN)) {
      const p: PointCloudPoint = { x: parts[0], y: parts[1], z: parts[2] };
      if (parts.length >= 4) p.intensity = parts[3];
      if (parts.length >= 5) p.classification = Math.floor(parts[4]);
      if (parts.length >= 6) {
        p.r = parts[3];
        p.g = parts[4];
        p.b = parts[5];
      }
      points.push(p);
    }
  }
  logger.info('CSV point cloud loaded', { count: points.length });
  return points;
}
