# Point Cloud Viewer | 百万级点云流畅渲染

> 特变电工 3D R&D 工程师岗位技术栈展示项目

## 技术栈对标

| 招聘要求 | 实现 |
|---------|------|
| 百万级点云流畅渲染 | Three.js + Potree 八叉树 + 视锥剔除 |
| 首屏 < 3s，整体 < 2s | 懒加载 + 合成数据预加载 |
| 内存 < 500MB | Point Budget 控制 + LRU 缓存 |
| 点云交互 | OrbitControls 旋转/缩放/平移 |
| Draco + LOD | DRACOLoader + Potree 八叉树 LOD |
| JSON/CSV 数据 | 自定义解析器 `JsonCsvLoader` |
| ONNX 解析 | `OnnxParser` 模块，支持 JSON/CSV 推理结果 |
| 缓存 < 1s 更新 | 双层缓存 (内存 LRU + IndexedDB) |
| 渲染精度 ≥ 98% | 量化控制 + 精度校验 |
| TypeScript + React | 全栈 TS，React 18 |

## 环境要求

- **Node.js** >= 18（推荐 20+）
- 若使用 Node 14/16，请升级：`nvm install 20` 或从 [nodejs.org](https://nodejs.org) 安装

## 快速开始

```bash
npm install
npm run dev
```

访问 http://localhost:5173

## 项目结构

```
src/
├── core/           # 点云渲染引擎 (Three.js + Potree)
├── data/           # 数据层 (ONNX 解析、JSON/CSV、Draco)
├── cache/          # 双层缓存 (LRU + IndexedDB)
├── components/     # React 组件
├── utils/          # 日志、性能监控
└── App.tsx
```

## ONNX 推理叠加

- **示例推理热力图**：点击按钮生成随机 score 并叠加到点云颜色（蓝→绿→黄→红）
- **加载 ONNX 结果**：支持 JSON `{indices, scores, labels}` 或 CSV `index,score,label`
- **完整推理**：`loadOnnxSession` + `runOnnxInference` / `runBatchInference` 对接真实模型

## Draco 压缩

- **加载 Draco**：支持 `.drc` / `.draco` 文件，解码后转为点云渲染
- **加载 glTF+Draco**：支持 `.gltf` / `.glb`，提取 mesh 顶点为点云
- 解码器由 `npm run postinstall` 自动复制到 `public/draco/`

## 使用 Potree 格式点云

1. 使用 [Potree Converter](https://github.com/potree/PotreeConverter) 将 LAS/LAZ 转为 cloud.js 格式
2. 将输出目录放入 `public/pointcloud/`
3. 确保存在 `cloud.js` 及 `r/` 层级文件

## 性能指标

- **FPS**: 目标 ≥ 30
- **内存**: 目标 < 500MB
- **加载**: 目标 < 3s
- **精度**: 目标 ≥ 98%

## 数据源

详见 [DATA_SOURCES.md](./DATA_SOURCES.md)

```bash
# 生成示例点云 + ONNX 推理
npm run gen:samples

# 下载 glTF 示例模型
npm run download:gltf

# LAS 转 CSV (需 Python + laspy)
pip install -r scripts/requirements.txt
python scripts/las-to-csv.py input.laz -o output.csv
```

## License

MIT
