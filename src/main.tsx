import React from 'react';
import { createRoot } from 'react-dom/client';
import { setTheme, TooltipProvider } from '@devin/ds-kit';
import '@devin/ds-kit/styles.css';
import '@fontsource-variable/dm-sans';
import './style.css';
import App from './App';

// Spring Path has light-only surfaces. Keep kit tokens (including portals)
// in the same theme on startup and after the operating-system theme changes.
setTheme('light');
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => setTheme('light'));

createRoot(document.getElementById('root')!).render(<React.StrictMode><TooltipProvider><App /></TooltipProvider></React.StrictMode>);
