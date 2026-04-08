export default function Home({ poolCount, setView }) {
  return (
    <div className="home">
      <h1>TesLottery</h1>
      <p className="tagline">
        A community-powered Tesla referral link lottery.
      </p>
      {poolCount && (
        <p className="pool-count">
          {poolCount.approximate_count} referral links in the pool
        </p>
      )}
      <div className="cta-group">
        <button className="btn" onClick={() => setView('owner')}>
          I'm an Owner
        </button>
        <button className="btn btn-primary" onClick={() => setView('buyer')}>
          I'm a Buyer
        </button>
      </div>
    </div>
  )
}
