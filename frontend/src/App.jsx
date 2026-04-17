import { useState } from 'react'
import axios from 'axios'
import './index.css'

const API_BASE = import.meta.env.VITE_API_BASE_URL ? `${import.meta.env.VITE_API_BASE_URL}/api/v1` : 'http://localhost:5000/api/v1'

function App() {
  const [token, setToken] = useState(null)
  const [name, setName] = useState('Earnova Farmer')
  const [email, setEmail] = useState('user@example.com')
  const [password, setPassword] = useState('password123')
  const [log, setLog] = useState([])

  const [quoteDetails, setQuoteDetails] = useState({ state: 'Delhi', param1: 15, expected_claim: 5000 })
  const [currentQuote, setCurrentQuote] = useState(null)

  const [claimText, setClaimText] = useState('')

  const addLog = (msg, data = null) => {
    setLog(prev => [{ time: new Date().toLocaleTimeString(), msg, data }, ...prev])
  }

  const handleRegister = async () => {
    try {
      const res = await axios.post(`${API_BASE}/auth/register`, { name, email, password, role: 'farmer' })
      addLog('Registration successful', res.data)
    } catch (err) {
      addLog('Registration failed', err.response?.data || err.message)
    }
  }

  const handleLogin = async () => {
    try {
      const res = await axios.post(`${API_BASE}/auth/login`, { email, password })
      setToken(res.data.token)
      addLog('Login successful', res.data)
    } catch (err) {
      addLog('Login failed', err.response?.data || err.message)
    }
  }

  const handleQuote = async () => {
    try {
      const res = await axios.post(
        `${API_BASE}/policies/quote`,
        quoteDetails,
        { headers: { Authorization: `Bearer ${token}` } }
      )
      setCurrentQuote(res.data.quote)
      addLog('Quote fetched', res.data)
    } catch (err) {
      addLog('Quote failed', err.response?.data || err.message)
    }
  }

  const handlePurchase = async () => {
    if (!currentQuote) return addLog('Get a quote first', null)
    try {
      const res = await axios.post(
        `${API_BASE}/policies/purchase`,
        { 
          quoteId: currentQuote.id,
          planId: currentQuote.planId,
          calculatedPremium: currentQuote.premium_amount,
          riskScoreApplied: currentQuote.riskScoreApplied,
          zone: currentQuote.zone
        },
        { headers: { Authorization: `Bearer ${token}` } }
      )
      addLog('Policy purchased successfully', res.data)
    } catch (err) {
      addLog('Purchase failed', err.response?.data || err.message)
    }
  }

  const handleManualClaim = async () => {
    try {
      const res = await axios.post(
        `${API_BASE}/claims/submit`,
        { 
          description: claimText,
          policyId: 'placeholder-policy-id' // Handled dynamically in backend now
        },
        { headers: { Authorization: `Bearer ${token}` } }
      )
      addLog('Claim submitted', res.data)
    } catch (err) {
      addLog('Claim failed', err.response?.data || err.message)
    }
  }

  return (
    <div className="app-container">
      <h1>Earnova - Parametric Insurance Demo</h1>
      
      {!token ? (
        <div className="card">
          <h2>Authentication</h2>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Full Name" />
          <input value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" />
          <input value={password} onChange={e => setPassword(e.target.value)} type="password" placeholder="Password" />
          <button style={{ marginRight: '1rem' }} onClick={handleRegister}>Register</button>
          <button onClick={handleLogin}>Login</button>
        </div>
      ) : (
        <>
          <div className="card">
            <h2>Logged in as {email}</h2>
            <button onClick={() => setToken(null)} style={{ background: '#e53e3e' }}>Logout</button>
          </div>

          <div className="card">
            <h2>1. Get a Quote</h2>
            <select value={quoteDetails.state} onChange={e => setQuoteDetails({...quoteDetails, state: e.target.value})}>
              <option value="Delhi">Delhi (Low Risk)</option>
              <option value="Odisha">Odisha (High Risk)</option>
              <option value="Kerala">Kerala (Flood Prone)</option>
            </select>
            <input type="number" value={quoteDetails.expected_claim} onChange={e => setQuoteDetails({...quoteDetails, expected_claim: Number(e.target.value)})} placeholder="Expected Claim Amount" />
            <button onClick={handleQuote}>Calculate Risk & Get Quote</button>
            
            {currentQuote && (
              <div style={{ marginTop: '1rem', padding: '1rem', background: '#f0fff4', border: '1px solid #9ae6b4' }}>
                <p><strong>Quote ID:</strong> {currentQuote.id}</p>
                <p><strong>Premium:</strong> ${currentQuote.premium_amount}</p>
                <p><strong>Max Payout:</strong> ${currentQuote.max_payout}</p>
                <button onClick={handlePurchase} style={{ background: '#38a169', marginTop: '0.5rem' }}>Purchase with Razorpay (Mock)</button>
              </div>
            )}
          </div>

          <div className="card">
            <h2>2. Submit Manual Claim (NLP Validation)</h2>
            <textarea 
              value={claimText} 
              onChange={e => setClaimText(e.target.value)} 
              placeholder="Describe your loss context... (e.g. 'Field is flooded' vs 'fake crop damage')"
              rows={4}
              style={{ width: '100%', marginBottom: '1rem', padding: '0.5rem' }}
            />
            <button onClick={handleManualClaim}>Submit Claim for AI Review</button>
          </div>
        </>
      )}

      <div className="card">
        <h2>Activity Log</h2>
        {log.map((l, i) => (
          <div key={i} style={{ borderBottom: '1px solid #eee', paddingBottom: '0.5rem', marginBottom: '0.5rem' }}>
            <strong>{l.time}</strong> - {l.msg}
            {l.data && <pre style={{ fontSize: '12px' }}>{JSON.stringify(l.data, null, 2)}</pre>}
          </div>
        ))}
      </div>
    </div>
  )
}

export default App
