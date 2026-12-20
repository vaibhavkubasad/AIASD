import React, { useState } from 'react';
import { apiRequest, genKey, getErrorMessage } from '../api.js';

function formatRs(paise) {
  if (!Number.isInteger(paise)) return '—';
  return `₹${(paise / 100).toFixed(2)}`;
}

export default function CardTab({ token }) {
  const [cardId, setCardId] = useState('');
  const [password, setPassword] = useState('');
  const [rechargeRupees, setRechargeRupees] = useState(200);
  const [pendingKey, setPendingKey] = useState(null);
  const [balanceInfo, setBalanceInfo] = useState(null);
  const [resultBox, setResultBox] = useState(null);
  const [loading, setLoading] = useState(false);

  // Add Card modal state
  const [showAddCard, setShowAddCard] = useState(false);
  const [newCardNo, setNewCardNo] = useState('');
  const [addCardMsg, setAddCardMsg] = useState(null);

  async function ensureCardVerified() {
    const res = await apiRequest('POST', `/card/${encodeURIComponent(cardId.trim())}/verify-password`, {
      token,
      body: { password },
    });
    if (!res.ok) {
      setResultBox({ type: 'err', text: getErrorMessage(res, 'Card verification failed') });
      return false;
    }
    return true;
  }

  async function handleCheckBalance() {
    if (!cardId.trim() || !password) {
      setResultBox({ type: 'err', text: 'Please enter both Card Number and Password.' });
      return;
    }
    setResultBox(null);
    setLoading(true);
    try {
      const ok = await ensureCardVerified();
      if (!ok) return;

      const r = await apiRequest('GET', `/card/${encodeURIComponent(cardId.trim())}/balance`, { token });
      if (r.ok) {
        setBalanceInfo(r.data);
      } else {
        setResultBox({ type: 'err', text: getErrorMessage(r, 'Cannot fetch balance') });
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleRecharge(e) {
    e.preventDefault();
    if (!cardId.trim() || !password) {
      setResultBox({ type: 'err', text: 'Please enter both Card Number and Password.' });
      return;
    }
    setResultBox(null);
    setLoading(true);
    try {
      const ok = await ensureCardVerified();
      if (!ok) return;

      const key = pendingKey || genKey('rec');
      const amount_paise = Math.round(Number(rechargeRupees) * 100);

      const r = await apiRequest('POST', `/card/${encodeURIComponent(cardId.trim())}/recharge`, {
        token,
        idempotencyKey: key,
        body: { amount_paise },
      });

      if (r.status === 200) {
        setPendingKey(null);
        setBalanceInfo((prev) => ({
          card_id: r.data.card_id,
          card_last4: prev?.card_last4 || r.data.card_id.slice(-4),
          balance_paise: r.data.balance_paise,
        }));
        setResultBox({
          type: 'ok',
          text: `Recharge successful! Added ${formatRs(r.data.amount_paise)}. New balance: ${formatRs(r.data.balance_paise)}`,
        });
      } else if (r.status === 202) {
        setPendingKey(key);
        setResultBox({
          type: 'warn',
          text: 'Recharge confirmation is pending. Click "Recharge Card" again to verify without double-charging.',
        });
      } else {
        setPendingKey(null);
        setResultBox({ type: 'err', text: getErrorMessage(r, 'Recharge failed') });
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleAddCard(e) {
    e.preventDefault();
    setAddCardMsg(null);
    const r = await apiRequest('POST', '/card', {
      token,
      body: { card_id: newCardNo.trim() },
    });
    if (r.ok) {
      setCardId(r.data.card_id);
      setNewCardNo('');
      setShowAddCard(false);
      setResultBox({
        type: 'ok',
        text: `Card ${r.data.card_id} added to your account.`,
      });
    } else {
      setAddCardMsg({ type: 'err', text: getErrorMessage(r, 'Unable to add card') });
    }
  }

  return (
    <div className="card">
      <div className="card-header">
        <h2>Chigari Smart Card Recharge</h2>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => { setShowAddCard(true); setAddCardMsg(null); }}
        >
          + Add Card
        </button>
      </div>

      <form className="form-grid" onSubmit={handleRecharge}>
        <div className="field">
          <label htmlFor="cardIdInput">Card Number (10 digits)</label>
          <input
            id="cardIdInput"
            type="text"
            inputMode="numeric"
            maxLength={10}
            pattern="[0-9]{10}"
            title="Enter a 10-digit card number"
            value={cardId}
            onChange={(e) => setCardId(e.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder="Enter 10-digit card number"
            required
          />
        </div>
        <div className="field">
          <label htmlFor="cardPasswordInput">Password</label>
          <input
            id="cardPasswordInput"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your login password"
            required
          />
        </div>

        <div className="field field-full">
          <label htmlFor="rechargeRupees">Recharge Amount (₹200 – ₹1,000)</label>
          <div className="quick-stops" style={{ marginBottom: 8 }}>
            <button type="button" className="chip" onClick={() => setRechargeRupees(200)}>₹200</button>
            <button type="button" className="chip" onClick={() => setRechargeRupees(500)}>₹500</button>
            <button type="button" className="chip" onClick={() => setRechargeRupees(1000)}>₹1,000</button>
          </div>
          <input
            id="rechargeRupees"
            type="number"
            min="200"
            max="1000"
            step="1"
            value={rechargeRupees}
            onChange={(e) => { setRechargeRupees(e.target.value); setPendingKey(null); }}
            required
          />
        </div>

        <div className="actions field-full">
          <button type="button" className="btn btn-secondary" onClick={handleCheckBalance} disabled={loading}>
            View Balance
          </button>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Processing…' : 'Recharge Card'}
          </button>
        </div>
      </form>

      {balanceInfo && (
        <div className="result-box ok">
          Card <strong>•••• {balanceInfo.card_last4}</strong> — Current Balance:{' '}
          <strong>{formatRs(balanceInfo.balance_paise)}</strong>
        </div>
      )}

      {resultBox && (
        <div className={`result-box ${resultBox.type}`}>
          {resultBox.text}
        </div>
      )}

      {showAddCard && (
        <div className="modal" role="dialog" aria-modal="true">
          <div className="modal-backdrop" onClick={() => setShowAddCard(false)} />
          <div className="modal-card">
            <div className="card-header">
              <h3>Add Chigari Card</h3>
              <button type="button" className="icon-btn" onClick={() => setShowAddCard(false)}>
                &times;
              </button>
            </div>
            <form className="form-stack" onSubmit={handleAddCard}>
              <div className="field">
                <label htmlFor="newCardNoInput">Card Number (10 digits)</label>
                <input
                  id="newCardNoInput"
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  pattern="[0-9]{10}"
                  title="Enter a 10-digit card number"
                  value={newCardNo}
                  onChange={(e) => setNewCardNo(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="Enter 10-digit card number"
                  required
                />
              </div>
              <button type="submit" className="btn btn-primary">Add Card</button>
            </form>
            {addCardMsg && (
              <div className={`result-box ${addCardMsg.type}`}>{addCardMsg.text}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
