// Must stay the first import: logs out if the ERP was closed, before the saved login is loaded.
import './utils/sessionGuard';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';

import App from './App.jsx';
import DomTranslator from './i18n/DomTranslator.jsx';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      // Retry once, but not when the server refused the request (4xx): the answer will be the same
      retry: (failureCount, error) => {
        const status = error?.response?.status;
        if (status >= 400 && status < 500) return false;
        return failureCount < 1;
      },
      staleTime: 5 * 60 * 1000, // 5 minutes
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <DomTranslator />
        <Toaster position="top-right" containerClassName="no-print" />
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
);