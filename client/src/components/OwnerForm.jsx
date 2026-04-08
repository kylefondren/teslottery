import { useState } from 'react'

export default function OwnerForm() {
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState(null)
  const [token, setToken] = useState(null)
  const [copied, setCopied] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    setMessage(null)
    setToken(null)

    try {
      const res = await fetch('/api/links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      })
      const data = await res.json()

      if (res.ok) {
        setMessage({ type: 'success', text: data.message })
        setToken(data.removal_token)
        setUrl('')
      } else {
        setMessage({ type: 'error', text: data.error })
      }
    } catch {
      setMessage({ type: 'error', text: 'Something went wrong. Please try again.' })
    } finally {
      setLoading(false)
    }
  }

  function handleCopy() {
    navigator.clipboard.writeText(token)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="owner-form">
      <h2>Submit Your Link</h2>
      <p className="subtitle">Add your Tesla referral link to the pool.</p>

      <form onSubmit={handleSubmit}>
        <div className="input-group">
          <input
            className="input"
            type="text"
            placeholder="https://ts.la/yourname12345"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            disabled={loading}
          />
          <button className="btn btn-primary" type="submit" disabled={loading || !url.trim()}>
            {loading ? 'Verifying...' : 'Submit'}
          </button>
        </div>
      </form>

      {message && (
        <p className={`message ${message.type}`}>{message.text}</p>
      )}

      {token && (
        <div className="token-display">
          <p className="token-label">Removal Token</p>
          <div className="token-value">
            <code>{token}</code>
            <button className="copy-btn" onClick={handleCopy}>
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="token-warning">
            Save this token. It is the only way to remove your link from the
            pool. It will not be shown again.
          </p>
        </div>
      )}

      <div className="remove-form">
        <h3>Remove Your Link</h3>
        <RemoveForm />
      </div>
    </div>
  )
}

function RemoveForm() {
  const [url, setUrl] = useState('')
  const [removalToken, setRemovalToken] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState(null)

  async function handleRemove(e) {
    e.preventDefault()
    setLoading(true)
    setMessage(null)

    try {
      const res = await fetch('/api/links', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, removal_token: removalToken }),
      })
      const data = await res.json()
      setMessage({ type: 'success', text: data.message })
      setUrl('')
      setRemovalToken('')
    } catch {
      setMessage({ type: 'error', text: 'Something went wrong. Please try again.' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleRemove}>
      <div className="input-group">
        <input
          className="input"
          type="text"
          placeholder="Your referral URL"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          disabled={loading}
        />
        <input
          className="input"
          type="text"
          placeholder="Removal token"
          value={removalToken}
          onChange={(e) => setRemovalToken(e.target.value)}
          disabled={loading}
        />
        <button
          className="btn"
          type="submit"
          disabled={loading || !url.trim() || !removalToken.trim()}
        >
          {loading ? 'Removing...' : 'Remove'}
        </button>
      </div>
      {message && (
        <p className={`message ${message.type}`}>{message.text}</p>
      )}
    </form>
  )
}
