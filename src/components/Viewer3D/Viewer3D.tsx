/**
 * 3D 点云查看器 - 主渲染容器
 * 集成 PointCloudEngine、控制面板、性能仪表盘
 */

import React, { useEffect, useRef, useState } from 'react';
import { PointCloudEngine } from '@/core/PointCloudEngine';
import { loadPointCloudJson, loadPointCloudCsv } from '@/data/JsonCsvLoader';
import { generateSamplePointCloud } from '@/data/generateSampleData';
import {
  parseOnnxJson,
  parseOnnxCsv,
  applyInferenceToPointCloud,
} from '@/data/OnnxParser';
import {
  initDracoDecoder,
  loadGltfWithDraco,
  extractPointCloudFromGltf,
  decodeDracoFromBuffer,
} from '@/data/DracoDecoder';
import { PerformanceDashboard } from '@/components/PerformanceDashboard/PerformanceDashboard';
import { logger } from '@/utils/logger';
import type { PointCloudPoint } from '@/data/JsonCsvLoader';
import styles from './Viewer3D.module.css';

export const Viewer3D: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<PointCloudEngine | null>(null);
  const lastPointsRef = useRef<PointCloudPoint[]>([]);
  const [engineState, setEngineState] = useState<Parameters<typeof PerformanceDashboard>[0]['state']>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const engine = new PointCloudEngine({
      container,
      pointBudget: 2_000_000,
    });

    engine.setStateCallback((state) => setEngineState(state));
    engineRef.current = engine;

    /** 尝试加载 Potree 示例，失败则使用合成数据 */
    const loadData = async (): Promise<void> => {
      try {
        const baseUrl = '/pointcloud';
        const loaded = await engine.loadPotreeCloud(baseUrl, 'cloud.js');
        if (loaded) {
          logger.info('Potree cloud loaded successfully');
        } else {
          throw new Error('Potree load returned false');
        }
      } catch {
        logger.info('Using synthetic point cloud (Potree data not found)');
        const points = generateSamplePointCloud(500_000);
        lastPointsRef.current = points;
        engine.loadRawPoints(points);
      }
      setLoading(false);
    };

    loadData().catch((e) => {
      setError(String(e));
      setLoading(false);
      const points = generateSamplePointCloud(500_000);
      lastPointsRef.current = points;
      engine.loadRawPoints(points);
    });

    engine.start();

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const loadPointsAndStore = (points: PointCloudPoint[]): void => {
    lastPointsRef.current = points;
    engineRef.current?.loadRawPoints(points);
  };

  const handleLoadJson = (): void => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const points = loadPointCloudJson(reader.result as string);
        loadPointsAndStore(points);
      };
      reader.readAsText(file);
    };
    input.click();
  };

  const handleLoadCsv = (): void => {
    const input = document.createElement('input');
    input.accept = '.csv,.txt';
    input.type = 'file';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const points = loadPointCloudCsv(reader.result as string);
        loadPointsAndStore(points);
      };
      reader.readAsText(file);
    };
    input.click();
  };

  const handleGenerateMore = (): void => {
    const points = generateSamplePointCloud(1_000_000);
    loadPointsAndStore(points);
  };

  /** 生成示例推理结果并叠加 (用于演示热力图) */
  const handleGenerateOnnxDemo = (): void => {
    const points = lastPointsRef.current;
    if (points.length === 0) return;
    const n = Math.min(5000, points.length);
    const indices: number[] = [];
    const scores: number[] = [];
    for (let i = 0; i < n; i++) {
      const idx = Math.floor(Math.random() * points.length);
      indices.push(idx);
      scores.push(Math.random());
    }
    const result = { indices, scores };
    const colored = applyInferenceToPointCloud(points, result);
    loadPointsAndStore(colored);
    logger.info('示例推理已叠加', { count: indices.length });
  };

  /** 加载 ONNX 推理结果 (JSON/CSV)，叠加到当前点云颜色 */
  const handleLoadOnnxResult = (): void => {
    const points = lastPointsRef.current;
    if (points.length === 0) {
      logger.warn('请先加载点云再叠加 ONNX 推理结果');
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,.csv,.txt';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const text = reader.result as string;
        const result = file.name.endsWith('.json')
          ? parseOnnxJson(text)
          : parseOnnxCsv(text);
        const colored = applyInferenceToPointCloud(points, result);
        loadPointsAndStore(colored);
        logger.info('ONNX 推理结果已叠加', { indices: result.indices.length });
      };
      reader.readAsText(file);
    };
    input.click();
  };

  /** 加载 Draco 压缩模型 */
  const handleLoadDraco = async (): Promise<void> => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.drc,.draco';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      initDracoDecoder();
      const buf = await file.arrayBuffer();
      const geom = await decodeDracoFromBuffer(buf);
      if (geom) engineRef.current?.loadDracoAsPoints(geom);
    };
    input.click();
  };

  /** 加载 glTF + Draco 模型 */
  const handleLoadGltfDraco = (): void => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.gltf,.glb';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      try {
        const group = await loadGltfWithDraco(url);
        const points = extractPointCloudFromGltf(group);
        if (points.length > 0) loadPointsAndStore(points);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    input.click();
  };

  return (
    <div className={styles.wrapper}>
      <div ref={containerRef} className={styles.canvas} />
      {loading && (
        <div className={styles.loading}>
          <div className={styles.spinner} />
          <span>加载点云中...</span>
        </div>
      )}
      {error && <div className={styles.error}>{error}</div>}

      <div className={styles.overlay}>
        <header className={styles.header}>
          <h1>Point Cloud Viewer</h1>
          <p>百万级点云流畅渲染 · Three.js · Potree · Draco · LOD</p>
        </header>

        <aside className={styles.sidebar}>
          <PerformanceDashboard state={engineState} />
          <div className={styles.controls}>
            <h3>数据源</h3>
            <button onClick={handleLoadJson}>加载 JSON</button>
            <button onClick={handleLoadCsv}>加载 CSV</button>
            <button onClick={handleGenerateMore}>生成 100 万点</button>
            <h3>ONNX / Draco</h3>
            <button onClick={handleGenerateOnnxDemo}>示例推理热力图</button>
            <button onClick={handleLoadOnnxResult}>加载 ONNX 结果</button>
            <button onClick={handleLoadDraco}>加载 Draco</button>
            <button onClick={handleLoadGltfDraco}>加载 glTF+Draco</button>
          </div>
        </aside>
      </div>
    </div>
  );
};
