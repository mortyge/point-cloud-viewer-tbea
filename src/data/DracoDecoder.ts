/**
 * Draco 解码模块 - 点云/网格压缩
 * 使用 Three.js DRACOLoader 解码 Draco 压缩的几何体
 * 扩展：glTF+Draco、ArrayBuffer 解码、点云提取、LOD 配置、缓存集成
 */

import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { logger } from '@/utils/logger';
import type { PointCloudPoint } from './JsonCsvLoader';
import type { CacheManager } from '@/cache/CacheManager';

let dracoLoader: DRACOLoader | null = null;

export interface DracoConfig {
  /** 解码器路径，默认 /draco/ */
  decoderPath?: string;
  /** 解码器类型: 'js' | 'wasm'，wasm 更快 */
  decoderType?: 'js' | 'wasm';
  /** 是否预加载解码器 */
  preload?: boolean;
}

export interface DracoLoadOptions {
  /** 可选缓存管理器，解码前检查、解码后写入 */
  cache?: CacheManager;
  /** 缓存 key，默认使用 url */
  cacheKey?: string;
}

/**
 * 初始化 Draco 解码器
 * 需将 draco 解码器文件置于 public/draco/ 目录
 * 从 https://github.com/mrdoob/three.js/tree/dev/examples/jsm/libs/draco 获取
 */
export function initDracoDecoder(config: DracoConfig = {}): void {
  if (dracoLoader) return;
  dracoLoader = new DRACOLoader();
  const path = config.decoderPath ?? '/draco/';
  dracoLoader.setDecoderPath(path);
  dracoLoader.setDecoderConfig({ type: config.decoderType ?? 'js' });
  logger.info('Draco decoder initialized', { path, type: config.decoderType });
}

/**
 * 加载 Draco 压缩的几何体 (URL)
 */
export async function loadDracoGeometry(
  url: string,
  options: DracoLoadOptions = {}
): Promise<THREE.BufferGeometry | null> {
  if (!dracoLoader) initDracoDecoder();

  const cacheKey = options.cacheKey ?? `draco:${url}`;
  if (options.cache) {
    const cached = await options.cache.get(cacheKey);
    if (cached) {
      const geom = await decodeDracoFromBuffer(cached);
      if (geom) return geom;
    }
  }

  try {
    const geometry = await dracoLoader!.loadAsync(url);
    logger.info('Draco geometry loaded', { url });
    if (options.cache) {
      const res = await fetch(url);
      const buf = await res.arrayBuffer();
      await options.cache.set(cacheKey, buf);
    }
    return geometry;
  } catch (e) {
    logger.warn('Draco load failed', { url, error: String(e) });
    return null;
  }
}

/**
 * 从 ArrayBuffer 解码 Draco 几何体
 * 可与 CacheManager 配合实现离线缓存
 */
export function decodeDracoFromBuffer(buffer: ArrayBuffer): Promise<THREE.BufferGeometry | null> {
  if (!dracoLoader) initDracoDecoder();
  return new Promise((resolve) => {
    dracoLoader!.parse(buffer, resolve, () => resolve(null));
  }).then((geom) => {
    if (geom) logger.info('Draco decoded from buffer', { size: buffer.byteLength });
    return geom;
  }).catch((e) => {
    logger.warn('Draco buffer decode failed', { error: String(e) });
    return null;
  });
}

/**
 * 将 BufferGeometry 转为点云格式 (PointCloudPoint[])
 * 支持 position、color、normal 等属性
 */
export function geometryToPointCloud(geometry: THREE.BufferGeometry): PointCloudPoint[] {
  const posAttr = geometry.getAttribute('position');
  const colorAttr = geometry.getAttribute('color');
  if (!posAttr) return [];

  const points: PointCloudPoint[] = [];
  const count = posAttr.count;
  for (let i = 0; i < count; i++) {
    const p: PointCloudPoint = {
      x: posAttr.getX(i),
      y: posAttr.getY(i),
      z: posAttr.getZ(i),
    };
    if (colorAttr) {
      p.r = Math.round(colorAttr.getX(i) * 255);
      p.g = Math.round(colorAttr.getY(i) * 255);
      p.b = Math.round(colorAttr.getZ(i) * 255);
    } else if (geometry.getAttribute('normal')) {
      const n = geometry.getAttribute('normal');
      const nx = (n.getX(i) + 1) * 127.5;
      const ny = (n.getY(i) + 1) * 127.5;
      const nz = (n.getZ(i) + 1) * 127.5;
      p.r = Math.round(nx);
      p.g = Math.round(ny);
      p.b = Math.round(nz);
    } else {
      p.intensity = 128;
    }
    points.push(p);
  }
  logger.info('Geometry converted to point cloud', { count: points.length });
  return points;
}

/**
 * 加载 Draco 几何体并转为点云
 */
export async function loadDracoAsPointCloud(
  url: string,
  options: DracoLoadOptions = {}
): Promise<PointCloudPoint[]> {
  const geom = await loadDracoGeometry(url, options);
  if (!geom) return [];
  return geometryToPointCloud(geom);
}

/**
 * 加载 glTF 模型 (支持 KHR_draco_mesh_compression)
 * 提取所有 mesh 顶点作为点云
 */
export async function loadGltfWithDraco(url: string): Promise<THREE.Group> {
  if (!dracoLoader) initDracoDecoder();
  const gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(dracoLoader!);
  const gltf = await gltfLoader.loadAsync(url);
  logger.info('glTF with Draco loaded', { url, scenes: gltf.scenes.length });
  return gltf.scene;
}

/**
 * 从 glTF 场景提取点云 (mesh 顶点)
 */
export function extractPointCloudFromGltf(group: THREE.Group): PointCloudPoint[] {
  const points: PointCloudPoint[] = [];
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      const geom = mesh.geometry;
      if (geom) {
        const extracted = geometryToPointCloud(geom);
        points.push(...extracted);
      }
    }
  });
  logger.info('Point cloud extracted from glTF', { count: points.length });
  return points;
}

/**
 * 创建 Three.js Points 对象 (用于渲染)
 */
export function createPointsFromGeometry(
  geometry: THREE.BufferGeometry,
  options: { size?: number; vertexColors?: boolean } = {}
): THREE.Points {
  const material = new THREE.PointsMaterial({
    size: options.size ?? 0.5,
    vertexColors: options.vertexColors ?? true,
    sizeAttenuation: true,
  });
  return new THREE.Points(geometry, material);
}
