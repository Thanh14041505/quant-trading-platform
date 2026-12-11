import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './style.css';
import './ui-polish.css';
import './scanner-filters.css';
import './price-chart.css';
import './strategy-lab/vsa-context.css';
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
