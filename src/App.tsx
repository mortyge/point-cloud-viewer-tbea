/**
 * 主应用 - 点云渲染展示
 * 特变电工 3D R&D 技术栈
 */

import React from 'react';
import { Viewer3D } from '@/components/Viewer3D/Viewer3D';

function App() {
  return (
    <div style={{ width: '100%', height: '100%' }}>
      <Viewer3D />
    </div>
  );
}

export default App;
