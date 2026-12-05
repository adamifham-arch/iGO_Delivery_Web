import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import IgoAssistant from './IgoAssistant.jsx'

function IgoRoot() {
  const [workspaceRoot, setWorkspaceRoot] = useState(null)
  return <>
    <App workspaceRootRef={setWorkspaceRoot} />
    <IgoAssistant workspaceRoot={workspaceRoot} />
  </>
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <IgoRoot />
  </StrictMode>,
)
