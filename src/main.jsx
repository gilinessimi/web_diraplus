import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './app/App.jsx';
import { initApp } from './app/initApp.js';
import './index.css';

initApp();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
