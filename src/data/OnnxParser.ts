/**
 * ONNX 解析模块 - 对接 AI 模型数据
 * 支持 JSON/CSV 格式的推理结果与点云叠加
 * 扩展：完整 ONNX Runtime Web 推理、点云特征输入、结果颜色映射
 */

import { logger } from '@/utils/logger';
import type { PointCloudPoint } from './JsonCsvLoader';

export interface OnnxInferenceResult {
  /** 点索引或坐标对应的分类/预测值 */
  indices: number[];
  scores: number[];
  labels?: string[];
}

/** 从 JSON 解析 ONNX 推理结果 */
export function parseOnnxJson(json: string): OnnxInferenceResult {
  try {
    const obj = JSON.parse(json);
    const indices = Array.isArray(obj.indices) ? obj.indices : [];
    const scores = Array.isArray(obj.scores) ? obj.scores : [];
    const labels = Array.isArray(obj.labels) ? obj.labels : undefined;
    logger.info('ONNX JSON parsed', { count: indices.length });
    return { indices, scores, labels };
  } catch (e) {
    logger.error('ONNX JSON parse failed', { error: String(e) });
    return { indices: [], scores: [] };
  }
}

/** 从 CSV 解析 ONNX 推理结果 (格式: index,score,label) */
export function parseOnnxCsv(csv: string): OnnxInferenceResult {
  const lines = csv.trim().split('\n');
  const indices: number[] = [];
  const scores: number[] = [];
  const labels: string[] = [];
  const hasHeader = lines[0]?.toLowerCase().includes('index') || lines[0]?.toLowerCase().includes('score');
  const start = hasHeader ? 1 : 0;

  for (let i = start; i < lines.length; i++) {
    const parts = lines[i].split(',').map((s) => s.trim());
    if (parts.length >= 2) {
      indices.push(parseInt(parts[0], 10) || 0);
      scores.push(parseFloat(parts[1]) || 0);
      if (parts[2]) labels.push(parts[2]);
    }
  }
  logger.info('ONNX CSV parsed', { count: indices.length });
  return { indices, scores, labels: labels.length ? labels : undefined };
}

/** 热力图颜色映射：score 0~1 映射到 蓝->绿->黄->红 */
export function scoreToColor(score: number): [number, number, number] {
  const t = Math.max(0, Math.min(1, score));
  if (t < 0.25) {
    const k = t / 0.25;
    return [k, 0, 1 - k];
  }
  if (t < 0.5) {
    const k = (t - 0.25) / 0.25;
    return [1, k, 0];
  }
  if (t < 0.75) {
    const k = (t - 0.5) / 0.25;
    return [1, 1, k];
  }
  const k = (t - 0.75) / 0.25;
  return [1, 1 - k, 1];
}

/**
 * 将推理结果叠加到点云颜色
 * @param points 原始点云
 * @param result 推理结果 (indices 对应点索引, scores 为置信度)
 * @returns 带颜色叠加的点云 (r,g,b 0-255)
 */
export function applyInferenceToPointCloud(
  points: PointCloudPoint[],
  result: OnnxInferenceResult
): PointCloudPoint[] {
  const scoreMap = new Map<number, number>();
  for (let i = 0; i < result.indices.length; i++) {
    scoreMap.set(result.indices[i], result.scores[i] ?? 0);
  }
  return points.map((p, idx) => {
    const score = scoreMap.get(idx) ?? 0.5;
    const [r, g, b] = scoreToColor(score);
    return {
      ...p,
      r: Math.round(r * 255),
      g: Math.round(g * 255),
      b: Math.round(b * 255),
    };
  });
}

/** ONNX Runtime Web 推理封装 */
let ort: typeof import('onnxruntime-web') | null = null;

export type OnnxSession = import('onnxruntime-web').InferenceSession;

export interface OnnxRunOptions {
  /** 输入名称 -> Float32Array 数据 */
  inputs: Record<string, Float32Array | number[]>;
  /** 输入 shape，如 [1, N, 3] 表示 N 个点的 xyz */
  inputShapes?: Record<string, number[]>;
}

/**
 * 加载 ONNX 模型会话
 */
export async function loadOnnxSession(modelUrl: string): Promise<OnnxSession | null> {
  try {
    ort = await import('onnxruntime-web');
    const session = await ort.InferenceSession.create(modelUrl, {
      executionProviders: ['webgl'],
      graphOptimizationLevel: 'all',
    });
    logger.info('ONNX session loaded', { url: modelUrl, inputs: session.inputNames, outputs: session.outputNames });
    return session;
  } catch (e) {
    logger.warn('ONNX session load failed', { error: String(e) });
    return null;
  }
}

/**
 * 执行 ONNX 推理
 * @returns 输出名称 -> 数据 的映射
 */
export async function runOnnxInference(
  session: OnnxSession,
  options: OnnxRunOptions
): Promise<Record<string, Float32Array>> {
  if (!ort) ort = await import('onnxruntime-web');
  const feeds: Record<string, import('onnxruntime-web').Tensor> = {};
  for (const [name, data] of Object.entries(options.inputs)) {
    const arr = Array.isArray(data) ? new Float32Array(data) : data;
    const shape = options.inputShapes?.[name] ?? [arr.length];
    feeds[name] = new ort.Tensor('float32', arr, shape);
  }
  const results = await session.run(feeds);
  const out: Record<string, Float32Array> = {};
  for (const [name, tensor] of Object.entries(results)) {
    const t = tensor as { data: Float32Array };
    out[name] = t.data;
  }
  return out;
}

/**
 * 从点云提取特征矩阵 (xyz 或 xyz+intensity)
 * 用于送入 ONNX 模型
 */
export function pointCloudToFeatureMatrix(
  points: PointCloudPoint[],
  options: { includeIntensity?: boolean; maxPoints?: number } = {}
): Float32Array {
  const { includeIntensity = false, maxPoints = 10000 } = options;
  const n = Math.min(points.length, maxPoints);
  const dim = includeIntensity ? 4 : 3;
  const arr = new Float32Array(n * dim);
  for (let i = 0; i < n; i++) {
    const p = points[i];
    arr[i * dim] = p.x;
    arr[i * dim + 1] = p.y;
    arr[i * dim + 2] = p.z;
    if (includeIntensity && p.intensity != null) {
      arr[i * dim + 3] = p.intensity / 255;
    }
  }
  return arr;
}

/**
 * 分块推理：将大量点云分块送入模型，避免内存溢出
 * 模型需支持 input [1, N, 4] (xyz+intensity)，输出 [N] 或 [1,N] 的 score
 */
export async function runBatchInference(
  session: OnnxSession,
  points: PointCloudPoint[],
  chunkSize: number,
  inputName: string
): Promise<number[]> {
  const allScores: number[] = new Array(points.length).fill(0.5);
  for (let offset = 0; offset < points.length; offset += chunkSize) {
    const chunk = points.slice(offset, offset + chunkSize);
    const features = pointCloudToFeatureMatrix(chunk, { includeIntensity: true });
    const shape = [1, chunk.length, 4];
    const outputs = await runOnnxInference(session, {
      inputs: { [inputName]: features },
      inputShapes: { [inputName]: shape },
    });
    const outName = session.outputNames[0];
    const scores = outputs[outName];
    if (scores) {
      for (let i = 0; i < Math.min(chunk.length, scores.length); i++) {
        allScores[offset + i] = scores[i] ?? 0.5;
      }
    }
    logger.debug('Batch inference progress', { offset, chunkSize: chunk.length });
  }
  return allScores;
}
