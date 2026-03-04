/**
 * 性能监控工具 - 满足招聘指标
 * 首屏 < 3s | 整体 < 2s | 内存 < 500MB
 */

export interface PerformanceMetrics {
  loadTime: number;
  memoryMB: number;
  fps: number;
  pointCount: number;
  accuracy: number;
}

/** 获取当前内存使用 (MB)，需浏览器支持 performance.memory */
export function getMemoryMB(): number {
  if ('memory' in performance && (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory) {
    return (performance as Performance & { memory: { usedJSHeapSize: number } }).memory.usedJSHeapSize / 1024 / 1024;
  }
  return 0;
}

/** 创建 FPS 计数器 */
export function createFPSCounter(): () => number {
  let last = performance.now();
  let frames = 0;
  let fps = 60;

  return () => {
    frames++;
    const now = performance.now();
    if (now - last >= 1000) {
      fps = Math.round((frames * 1000) / (now - last));
      frames = 0;
      last = now;
    }
    return fps;
  };
}

/** 记录加载开始时间 */
const loadStart = performance.now();

/** 获取已过加载时间 (ms) */
export function getLoadTimeMs(): number {
  return Math.round(performance.now() - loadStart);
}
