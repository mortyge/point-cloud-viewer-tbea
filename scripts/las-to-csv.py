#!/usr/bin/env python3
"""
LAS/LAZ 点云转 CSV/JSON
用于 Point Cloud Viewer 项目数据导入

依赖: pip install laspy[lazrs]
用法: python scripts/las-to-csv.py input.laz -o output.csv
      python scripts/las-to-csv.py input.las -o output.json --format json
"""

import argparse
import json
import sys


def main():
    parser = argparse.ArgumentParser(description='LAS/LAZ 转 CSV/JSON')
    parser.add_argument('input', help='输入 .las 或 .laz 文件')
    parser.add_argument('-o', '--output', required=True, help='输出文件路径')
    parser.add_argument('--format', choices=['csv', 'json'], default='csv',
                        help='输出格式 (默认 csv)')
    parser.add_argument('--limit', type=int, default=0,
                        help='最大点数，0 表示全部')
    parser.add_argument('--include-intensity', action='store_true', default=True,
                        help='包含 intensity (默认开启)')
    parser.add_argument('--include-classification', action='store_true',
                        help='包含 classification')
    args = parser.parse_args()

    try:
        import laspy
    except ImportError:
        print('请安装 laspy: pip install laspy[lazrs]', file=sys.stderr)
        sys.exit(1)

    try:
        las = laspy.read(args.input)
    except Exception as e:
        print(f'读取失败: {e}', file=sys.stderr)
        sys.exit(1)

    x = las.x
    y = las.y
    z = las.z
    n = len(x)
    if args.limit > 0:
        n = min(n, args.limit)

    print(f'点数: {n}', file=sys.stderr)

    if args.format == 'csv':
        with open(args.output, 'w', encoding='utf-8') as f:
            cols = ['x', 'y', 'z']
            if args.include_intensity and hasattr(las, 'intensity'):
                cols.append('intensity')
            if args.include_classification and hasattr(las, 'classification'):
                cols.append('classification')
            f.write(','.join(cols) + '\n')
            for i in range(n):
                row = [str(x[i]), str(y[i]), str(z[i])]
                if args.include_intensity and hasattr(las, 'intensity'):
                    row.append(str(int(las.intensity[i])))
                if args.include_classification and hasattr(las, 'classification'):
                    row.append(str(int(las.classification[i])))
                f.write(','.join(row) + '\n')
        print(f'已写入: {args.output}')

    else:  # json
        points = []
        for i in range(n):
            p = {'x': float(x[i]), 'y': float(y[i]), 'z': float(z[i])}
            if args.include_intensity and hasattr(las, 'intensity'):
                p['intensity'] = int(las.intensity[i])
            if args.include_classification and hasattr(las, 'classification'):
                p['classification'] = int(las.classification[i])
            points.append(p)
        with open(args.output, 'w', encoding='utf-8') as f:
            json.dump(points, f, separators=(',', ':'))
        print(f'已写入: {args.output} ({len(points)} 点)')


if __name__ == '__main__':
    main()
