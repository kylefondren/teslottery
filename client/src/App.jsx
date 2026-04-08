import { useState, useEffect } from 'react'
import Home from './components/Home'
import OwnerForm from './components/OwnerForm'
import BuyerDraw from './components/BuyerDraw'
import Nav from './components/Nav'
import Footer from './components/Footer'
import './App.css'

function App() {
  const [view, setView] = useState('home')
  const [poolCount, setPoolCount] = useState(null)

  useEffect(() => {
    fetch('/api/links/count')
      .then((r) => r.json())
      .then((data) => setPoolCount(data))
      .catch(() => {})
  }, [view])

  return (
    <div className="app">
      <Nav view={view} setView={setView} />
      <main className="main">
        {view === 'home' && (
          <Home poolCount={poolCount} setView={setView} />
        )}
        {view === 'owner' && <OwnerForm />}
        {view === 'buyer' && <BuyerDraw />}
      </main>
      <Footer />
    </div>
  )
}

export default App
