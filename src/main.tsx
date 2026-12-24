import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './app/ui/theme.css';
import { AppShell } from './app/ui/layout/AppShell';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <AppShell />
  </StrictMode>,
);
