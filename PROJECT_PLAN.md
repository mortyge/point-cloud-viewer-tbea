# 特变电工 3D R&D 点云渲染项目 - 技术架构规划

> 面向 TBEA 开发部 R&D 工程师岗位的展示项目，完全对标招聘要求技术栈

## 一、招聘要求对标清单

| 要求项 | 指标 | 实现方案 |
|-------|------|----------|
| 点云渲染 | 百万级点云流畅渲染 | Potree 八叉树 + Three.js + 视锥剔除 |
| 加载性能 | 首屏 < 3s，整体 < 2s | 懒加载 + Draco 压缩 + 预加载策略 |
| 内存控制 | < 500MB | Point Budget + LRU 缓存 + 节点卸载 |
| 交互性 | 点云交互 | 旋转/缩放/平移、点选、测量、裁剪 |
| 压缩优化 | Draco + LOD | DRACOLoader + 八叉树 LOD 层级 |
| 数据解析 | ONNX + JSON/CSV | ONNX Runtime Web + 自定义解析器 |
| 缓存机制 | 更新延迟 < 1s | IndexedDB + 内存 LRU 双层缓存 |
| 渲染精度 | ≥ 98% | 量化误差控制 + 精度校验模块 |

## 二、技术栈选型

```
┌─────────────────────────────────────────────────────────────────┐
│                        前端展示层 (React 18)                       │
├─────────────────────────────────────────────────────────────────┤
│  Three.js r168  │  @pnext/three-loader  │  OrbitControls         │
├─────────────────────────────────────────────────────────────────┤
│  Draco 压缩     │  WebGL Shader 优化    │  LOD 八叉树             │
├─────────────────────────────────────────────────────────────────┤
│  ONNX Runtime Web  │  IndexedDB 缓存   │  LRU 内存缓存            │
├─────────────────────────────────────────────────────────────────┤
│  TypeScript 5  │  Vite 5  │  Winston 日志  │  性能监控面板        │
└─────────────────────────────────────────────────────────────────┘
```

## 三、核心模块设计

### 3.1 点云渲染引擎 (PointCloudEngine)
- **Potree 集成**: 八叉树加载、视锥剔除、Point Budget 控制
- **自定义 Shader**: 深度优化、点大小自适应、颜色映射
- **LOD 策略**: 基于距离的节点加载优先级

### 3.2 数据管道 (DataPipeline)
- **JSON/CSV 解析**: 支持 x,y,z + 可选 intensity/classification
- **ONNX 推理**: 模型加载、Tensor 转换、结果叠加渲染
- **Draco 解码**: 流式解码、Worker 线程

### 3.3 缓存层 (CacheLayer)
- **L1**: 内存 LRU (热点节点，容量 50MB)
- **L2**: IndexedDB (持久化，容量 200MB)
- **失效策略**: TTL + 版本号，更新延迟 < 1s

### 3.4 性能监控 (PerformanceMonitor)
- 实时 FPS、内存、加载时间
- 点云节点统计、渲染精度校验
- 达标指标可视化

## 四、项目结构

```
point-cloud-viewer/
├── src/
│   ├── core/                 # 核心引擎
│   │   ├── PointCloudEngine.ts
│   │   ├── PotreeManager.ts
│   │   └── WebGLOptimizer.ts
│   ├── data/                 # 数据层
│   │   ├── OnnxParser.ts
│   │   ├── JsonCsvLoader.ts
│   │   └── DracoDecoder.ts
│   ├── cache/                # 缓存层
│   │   ├── CacheManager.ts
│   │   └── IndexedDBCache.ts
│   ├── components/           # React 组件
│   │   ├── Viewer3D/
│   │   ├── ControlPanel/
│   │   └── PerformanceDashboard/
│   ├── shaders/              # 自定义 Shader
│   ├── utils/
│   │   ├── logger.ts
│   │   └── performance.ts
│   └── App.tsx
├── public/
│   └── pointcloud/           # 示例点云数据
├── package.json
└── vite.config.ts
```

## 五、亮点设计（面试加分项）

1. **WebGL 底层优化**: 自定义 Point Cloud Shader，展示 WebGL 原理理解
2. **双缓存架构**: 内存 + IndexedDB，满足 < 1s 更新延迟
3. **ONNX 集成**: AI 模型推理结果与点云叠加，体现 AI 能力
4. **性能仪表盘**: 实时展示各项指标达标情况
5. **工业级 UI**: 深色主题、专业控件、符合电力/能源行业审美
6. **完整文档**: JSDoc + README + 架构图

## 六、示例数据准备

- 使用 Potree Converter 将 LAS/LAZ 转为 cloud.js 格式
- 或提供 JSON/CSV 格式的合成点云（百万级）
- 提供小型 ONNX 模型用于演示推理叠加

## 七、面试展示要点

1. **架构清晰**：展示 PROJECT_PLAN.md 与代码结构对应
2. **技术栈全覆盖**：逐项说明每个模块如何满足招聘要求
3. **性能指标**：现场打开性能仪表盘，展示 FPS/内存/加载时间
4. **可扩展性**：说明如何接入真实 Potree 数据、ONNX 推理、Draco 压缩
5. **工程化**：TypeScript、Winston 日志、模块化设计
