/**
 * 点云渲染引擎 - 百万级点云流畅渲染
 * 集成 Three.js + Potree + LOD + 自定义 Shader 优化
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Potree, PointCloudOctree } from 'potree-core';
import { logger } from '@/utils/logger';
import type { PointCloudPoint } from '@/data/JsonCsvLoader';
import { geometryToPointCloud } from '@/data/DracoDecoder';

export interface EngineConfig {
  pointBudget?: number;
  container: HTMLElement;
}

export interface EngineState {
  pointCount: number;
  fps: number;
  memoryMB: number;
  loadTimeMs: number;
}

export class PointCloudEngine {
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private controls!: OrbitControls;
  private potree!: Potree;
  private pointClouds: PointCloudOctree[] = [];
  private fallbackPoints: THREE.Points | null = null;
  private config: EngineConfig;
  private rafId = 0;
  private onStateUpdate?: (state: EngineState) => void;

  constructor(config: EngineConfig) {
    this.config = config;
    this.init();
  }

  private init(): void {
    const { container } = this.config;
    const width = container.clientWidth;
    const height = container.clientHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0e17);

    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 10000);
    this.camera.position.set(50, 50, 50);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.screenSpacePanning = true;

    this.potree = new Potree();
    this.potree.pointBudget = this.config.pointBudget ?? 2_000_000;

    logger.info('PointCloudEngine initialized', { pointBudget: this.potree.pointBudget });

    window.addEventListener('resize', () => this.onResize());
  }

  private onResize(): void {
    const { container } = this.config;
    const width = container.clientWidth;
    const height = container.clientHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  /**
   * 加载 Potree 格式点云 (cloud.js)
   */
  async loadPotreeCloud(baseUrl: string, cloudName: string): Promise<boolean> {
    try {
      const pco = await this.potree.loadPointCloud(
        cloudName,
        (relativeUrl) => `${baseUrl.replace(/\/$/, '')}/${relativeUrl}`
      );
      this.pointClouds.push(pco);
      this.scene.add(pco);
      pco.material.size = 1.0;
      logger.info('Potree cloud loaded', { name: cloudName });
      return true;
    } catch (e) {
      logger.error('Potree load failed', { error: String(e) });
      return false;
    }
  }

  /**
   * 加载 Draco 压缩几何体并转为点云渲染
   */
  loadDracoAsPoints(geometry: THREE.BufferGeometry): void {
    const points = geometryToPointCloud(geometry);
    geometry.dispose();
    this.loadRawPoints(points);
  }

  /**
   * 加载 JSON/CSV 点云 (回退方案，支持百万级)
   */
  loadRawPoints(points: PointCloudPoint[]): void {
    this.clearFallback();
    this.clearPotreeClouds();
    if (points.length === 0) return;

    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(points.length * 3);
    const colors = new Float32Array(points.length * 3);

    let hasColor = false;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      positions[i * 3] = p.x;
      positions[i * 3 + 1] = p.y;
      positions[i * 3 + 2] = p.z;
      if (p.r != null && p.g != null && p.b != null) {
        colors[i * 3] = p.r / 255;
        colors[i * 3 + 1] = p.g / 255;
        colors[i * 3 + 2] = p.b / 255;
        hasColor = true;
      } else if (p.intensity != null) {
        const t = Math.min(1, p.intensity / 255);
        colors[i * 3] = t;
        colors[i * 3 + 1] = t;
        colors[i * 3 + 2] = t;
        hasColor = true;
      } else {
        colors[i * 3] = 0.6;
        colors[i * 3 + 1] = 0.7;
        colors[i * 3 + 2] = 0.9;
      }
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.computeBoundingSphere();

    const material = new THREE.PointsMaterial({
      size: 0.5,
      vertexColors: true,
      sizeAttenuation: true,
    });

    const mesh = new THREE.Points(geometry, material);
    this.scene.add(mesh);
    this.fallbackPoints = mesh;

    logger.info('Raw point cloud loaded', { count: points.length });
  }

  private clearPotreeClouds(): void {
    for (const pco of this.pointClouds) {
      this.scene.remove(pco);
    }
    this.pointClouds = [];
  }

  private clearFallback(): void {
    if (this.fallbackPoints) {
      this.scene.remove(this.fallbackPoints);
      this.fallbackPoints.geometry.dispose();
      (this.fallbackPoints.material as THREE.Material).dispose();
      this.fallbackPoints = null;
    }
  }

  /** 获取当前可见点数量估算 */
  getPointCount(): number {
    let count = 0;
    if (this.fallbackPoints) {
      count = this.fallbackPoints.geometry.attributes.position.count;
    }
    for (const pco of this.pointClouds) {
      count += (pco as unknown as { numVisiblePoints?: number }).numVisiblePoints ?? 0;
    }
    return count;
  }

  /** 设置状态回调 */
  setStateCallback(cb: (state: EngineState) => void): void {
    this.onStateUpdate = cb;
  }

  /** 启动渲染循环 */
  start(): void {
    let lastTime = performance.now();
    let frameCount = 0;
    let fps = 60;

    const loop = (): void => {
      this.rafId = requestAnimationFrame(loop);
      const now = performance.now();
      frameCount++;
      if (now - lastTime >= 1000) {
        fps = frameCount;
        frameCount = 0;
        lastTime = now;
      }

      this.potree.updatePointClouds(this.pointClouds, this.camera, this.renderer);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);

      if (this.onStateUpdate && frameCount === 0) {
        this.onStateUpdate({
          pointCount: this.getPointCount(),
          fps,
          memoryMB: (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory
            ? (performance as Performance & { memory: { usedJSHeapSize: number } }).memory.usedJSHeapSize / 1024 / 1024
            : 0,
          loadTimeMs: Math.round(performance.now()),
        });
      }
    };
    loop();
  }

  /** 停止渲染 */
  stop(): void {
    cancelAnimationFrame(this.rafId);
  }

  /** 销毁 */
  dispose(): void {
    this.stop();
    this.clearFallback();
    for (const pco of this.pointClouds) {
      this.scene.remove(pco);
    }
    this.pointClouds = [];
    this.renderer.dispose();
    this.config.container.removeChild(this.renderer.domElement);
    logger.info('PointCloudEngine disposed');
  }
}
