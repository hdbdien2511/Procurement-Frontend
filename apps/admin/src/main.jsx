import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import './styles.css';

document.documentElement.dataset.theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <div className="card">
      <span className="badge">Quản trị</span>
      <h2>Cổng quản trị (Cổng D)</h2>
      <p>Chưa triển khai. SYSTEM_ADMIN không có quyền duyệt hay sửa số liệu ngân sách (BR-01, BR-12).</p>
    </div>
  </React.StrictMode>,
);
