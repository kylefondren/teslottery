export default function Nav({ view, setView }) {
  return (
    <nav className="nav">
      <button className="nav-logo" onClick={() => setView('home')}>
        TesLottery
      </button>
      <div className="nav-links">
        <button
          className={`nav-link ${view === 'owner' ? 'active' : ''}`}
          onClick={() => setView('owner')}
        >
          Owners
        </button>
        <button
          className={`nav-link ${view === 'buyer' ? 'active' : ''}`}
          onClick={() => setView('buyer')}
        >
          Buyers
        </button>
      </div>
    </nav>
  )
}
