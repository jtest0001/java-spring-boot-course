import React from 'react';
import { createRoot } from 'react-dom/client';
import { TooltipProvider } from '@devin/ds-kit';
import '@devin/ds-kit/styles.css';
import '@fontsource-variable/dm-sans';
import './style.css';
import App from './App';
createRoot(document.getElementById('root')!).render(<React.StrictMode><TooltipProvider><App /></TooltipProvider></React.StrictMode>);
