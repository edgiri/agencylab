import { createRoot } from 'react-dom/client'
import { BrowserRouter, HashRouter } from 'react-router-dom'
import App from './App'
import { STANDALONE } from './lib/store'
import './index.css'

const Router = STANDALONE ? HashRouter : BrowserRouter

createRoot(document.getElementById('root')!).render(
  <Router>
    <App />
  </Router>,
)
