import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Font tự lưu trữ (gói @fontsource, giấy phép SIL OFL): chỉ nạp bộ ký tự Latin và tiếng Việt.
import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/vietnamese-500.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/vietnamese-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/vietnamese-700.css';
import '@fontsource/be-vietnam-pro/latin-400.css';
import '@fontsource/be-vietnam-pro/vietnamese-400.css';
import '@fontsource/be-vietnam-pro/latin-500.css';
import '@fontsource/be-vietnam-pro/vietnamese-500.css';
import '@fontsource/be-vietnam-pro/latin-600.css';
import '@fontsource/be-vietnam-pro/vietnamese-600.css';

import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/card.css';
import './styles/public.css';
import './styles/app.css';
import './styles/charts.css';
import './styles/reports.css';
import './styles/inspector.css';

import App from './App.jsx';
import { ToastProvider } from './components/Toast.jsx';

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1 }, mutations: { retry: false } },
});

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ToastProvider>
          <App />
        </ToastProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);
