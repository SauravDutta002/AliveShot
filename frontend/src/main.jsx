import { createRoot } from 'react-dom/client';
import '@fontsource/saira-condensed/500.css';
import '@fontsource/saira-condensed/600.css';
import '@fontsource/saira-condensed/700.css';
import '@fontsource/saira-condensed/900.css';
import './styles.css';
import './device.js';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(<App />);
