import { useState, useEffect, useRef } from 'react'

const DUMMY_SLUGS = [
  'alex98231', 'maria45612', 'kevin77893', 'sarah12045',
  'james56781', 'lisa34290', 'david89012', 'emma67345',
]

export default function BuyerDraw() {
  const [drawnUrl, setDrawnUrl] = useState(null)
  const [loading, setLoading] = useState(false)
  const [animating, setAnimating] = useState(false)
  const [error, setError] = useState(null)
  const [cooldown, setCooldown] = useState(0)
  const [copied, setCopied] = useState(false)
  const timerRef = useRef(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [])

  function startCooldown(seconds) {
    setCooldown(seconds)
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current)
          return 0
        }
        return prev - 1
      })
    }, 1000)
  }

  async function handleDraw() {
    setLoading(true)
    setAnimating(true)
    setError(null)
    setDrawnUrl(null)
    setCopied(false)

    try {
      const res = await fetch('/api/links/random')
      const data = await res.json()

      if (res.ok) {
        // Wait for animation to finish before revealing
        setTimeout(() => {
          setDrawnUrl(data.url)
          setAnimating(false)
          startCooldown(300) // 5 minutes
        }, 1500)
      } else {
        setAnimating(false)
        setError(data.error)
        if (res.status === 429) {
          // Parse retry-after from headers or use default
          const retryAfter = res.headers.get('retry-after')
          if (retryAfter && !data.error.includes('today')) {
            startCooldown(parseInt(retryAfter, 10) || 300)
          }
        }
      }
    } catch {
      setAnimating(false)
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  function handleCopy() {
    navigator.clipboard.writeText(drawnUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function formatCooldown(secs) {
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return `${m}:${s.toString().padStart(2, '0')}`
  }

  return (
    <div className="buyer-draw">
      <h2>Draw a Link</h2>
      <p className="subtitle">
        Get a random Tesla referral link from the community pool.
      </p>

      <button
        className="btn btn-primary"
        onClick={handleDraw}
        disabled={loading || animating || cooldown > 0}
      >
        {animating ? 'Drawing...' : cooldown > 0 ? `Wait ${formatCooldown(cooldown)}` : 'Draw a Link'}
      </button>

      {animating && <SlotAnimation />}

      {error && <p className="message error">{error}</p>}

      {drawnUrl && !animating && (
        <div className="drawn-link">
          <p className="link-label">Your Referral Link</p>
          <div className="drawn-link-value">
            <a href={drawnUrl} target="_blank" rel="noopener noreferrer">
              {drawnUrl}
            </a>
            <button className="copy-btn" onClick={handleCopy}>
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      )}

      {cooldown > 0 && !animating && (
        <p className="cooldown">
          Next draw available in {formatCooldown(cooldown)}
        </p>
      )}
    </div>
  )
}

function SlotAnimation() {
  const items = []
  for (let i = 0; i < 12; i++) {
    items.push(DUMMY_SLUGS[i % DUMMY_SLUGS.length])
  }
  items.push('???')

  const itemHeight = 40
  const finalOffset = -(items.length - 1) * itemHeight

  return (
    <div className="slot-animation">
      <div
        className="slot-track"
        style={{ '--final-offset': `${finalOffset}px` }}
      >
        {items.map((slug, i) => (
          <div
            key={i}
            className={`slot-item ${i === items.length - 1 ? 'final' : ''}`}
          >
            ts.la/{slug}
          </div>
        ))}
      </div>
    </div>
  )
}
