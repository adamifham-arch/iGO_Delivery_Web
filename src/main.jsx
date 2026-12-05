import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import IgoAssistant from './IgoAssistant.jsx'

function IgoRoot() {
  const [desktopHost, setDesktopHost] = useState(null)
  const [mobileHost, setMobileHost] = useState(null)
  return <>
    <App desktopAssistantHostRef={setDesktopHost} mobileAssistantHostRef={setMobileHost} />
    <IgoAssistant desktopHost={desktopHost} mobileHost={mobileHost} />
  </>
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <IgoRoot />
  </StrictMode>,
)
