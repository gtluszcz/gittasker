// eslint-disable-next-line no-restricted-imports
import './index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

const root = document.getElementById('root')
if (root === null) {
  throw new Error('Root element not found')
}

createRoot(root).render(
  <StrictMode>
    <h1 className="text-3xl font-bold underline">Hello world!</h1>
  </StrictMode>
)
