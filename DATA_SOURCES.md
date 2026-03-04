# 数据源指南 - Point Cloud Viewer

## 一、快速生成（无需外部数据）

```bash
# 生成 10 万点 JSON/CSV + ONNX 推理示例
node scripts/generate-sample-data.js
```

输出到 `public/samples/`：
- `pointcloud-100k.json` - 点云
- `pointcloud-100k.csv` - 点云
- `onnx-inference-100k.json` - 推理结果

---

## 二、LAS/LAZ 转 CSV/JSON

### 1. 安装依赖

```bash
pip install laspy[lazrs]
```

### 2. 转换

```bash
# 转 CSV（默认含 intensity）
python scripts/las-to-csv.py input.laz -o output.csv

# 转 JSON
python scripts/las-to-csv.py input.laz -o output.json --format json

# 限制 10 万点
python scripts/las-to-csv.py input.laz -o output.csv --limit 100000
```

### 3. LAS/LAZ 数据下载

| 来源 | 链接 | 说明 |
|------|------|------|
| OpenTopography | https://opentopography.org | 免费 LiDAR，选 LAS/LAZ 下载 |
| USGS 3DEP | https://www.sciencebase.gov/catalog/item/4f70aa9fe4b058caae3f8de1 | 美国地形点云 |
| Open Geodata | https://www.opengeodata.nl | 荷兰等地区 |

---

## 三、Potree 格式（cloud.js）

### 1. Potree Converter

下载：https://github.com/potree/PotreeConverter/releases

### 2. 转换命令

```bash
# Windows
PotreeConverter.exe input.laz -o output_folder

# 输出放入项目
# 将 output_folder 整个复制到 public/pointcloud/
```

---

## 四、glTF / Draco 模型

### 1. 下载示例模型

```bash
node scripts/download-samples.js
```

### 2. 手动下载

| 来源 | 链接 |
|------|------|
| glTF Sample Models | https://github.com/KhronosGroup/glTF-Sample-Models/tree/master/2.0 |
| Sketchfab | 搜索模型 → 下载 → 选 glTF |

### 3. 压缩为 Draco

```bash
npx gltf-pipeline -i model.gltf -o model-draco.gltf -d
```

---

## 五、ONNX 推理结果格式

### JSON

```json
{
  "indices": [0, 1, 2, 100],
  "scores": [0.95, 0.88, 0.72, 0.65],
  "labels": ["A", "B", "C", "A"]
}
```

### CSV

```csv
index,score,label
0,0.95,A
1,0.88,B
2,0.72,C
```

`indices` 对应点云中的点索引，`scores` 为 0~1 置信度，用于热力图着色。

---

## 六、推荐流程

1. `node scripts/generate-sample-data.js` 生成示例
2. 启动项目，加载 `pointcloud-100k.json`
3. 点击「加载 ONNX 结果」，选择 `onnx-inference-100k.json`
4. 或点击「示例推理热力图」直接看效果
