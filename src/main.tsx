import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import { WarehouseProvider } from './context/WarehouseContext.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <AuthProvider>
    <WarehouseProvider>
      <App />
    </WarehouseProvider>
  </AuthProvider>
);
