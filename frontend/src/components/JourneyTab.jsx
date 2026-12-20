import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { apiRequest, genKey, getErrorMessage } from '../api.js';

function formatRs(paise) {
  if (!Number.isInteger(paise)) return '—';
  return `₹${(paise / 100).toFixed(2)}`;
}

export default function JourneyTab({ token }) {
  const [routes, setRoutes] = useState([]);
  const [stops, setStops] = useState([]);
  const [sourceStopId, setSourceStopId] = useState('');
  const [destStopId, setDestStopId] = useState('');
  const [passengerCount, setPassengerCount] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [pendingKey, setPendingKey] = useState(null);
  const [farePreview, setFarePreview] = useState(null);
  const [statusMsg, setStatusMsg] = useState(null);
  const [ticket, setTicket] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      const r = await apiRequest('GET', '/journey/routes', { token });
      if (r.ok && Array.isArray(r.data.routes)) {
        setRoutes(r.data.routes);
        const allStops = [];
        const seen = new Set();
        for (const rt of r.data.routes) {
          for (const s of rt.stops || []) {
            if (!seen.has(s.stop_id)) {
              seen.add(s.stop_id);
              allStops.push({ ...s, route_id: rt.route_id });
            }
          }
        }
        setStops(allStops);
        if (allStops.length >= 2) {
          setSourceStopId((prev) => prev || allStops[0].stop_id);
          setDestStopId((prev) => prev || allStops[1].stop_id);
        }
      }
    })();
  }, [token]);

  async function handlePreviewFare() {
    setStatusMsg(null);
    const r = await apiRequest('POST', '/journey/fare', {
      token,
      body: {
        source_stop_id: sourceStopId.trim(),
        dest_stop_id: destStopId.trim(),
        passenger_count: Number(passengerCount),
      },
    });
    if (r.ok) {
      setFarePreview({ type: 'ok', data: r.data });
    } else {
      setFarePreview({ type: 'err', message: getErrorMessage(r, 'Unable to calculate fare') });
    }
  }

  async function handlePayAndGenerateTicket(e) {
    e.preventDefault();
    setStatusMsg(null);
    setTicket(null);
    setQrDataUrl('');
    setLoading(true);

    try {
      const key = pendingKey || genKey('pay');
      const payRes = await apiRequest('POST', '/journey/pay', {
        token,
        idempotencyKey: key,
        body: {
          source_stop_id: sourceStopId.trim(),
          dest_stop_id: destStopId.trim(),
          passenger_count: Number(passengerCount),
          payment_method: paymentMethod,
        },
      });

      if (payRes.status === 202) {
        setPendingKey(key);
        setStatusMsg({
          type: 'warn',
          message: 'Payment confirmation is pending. Click "Pay & Book Journey" again to verify without being charged twice.',
        });
        return;
      }

      if (payRes.status !== 200) {
        setPendingKey(null);
        setStatusMsg({ type: 'err', message: getErrorMessage(payRes, 'Payment could not be completed') });
        return;
      }

      setPendingKey(null);
      const tRes = await apiRequest('POST', '/ticket', {
        token,
        body: { payment_id: payRes.data.payment_id },
      });

      if (tRes.ok && tRes.data.ticket) {
        const t = tRes.data.ticket;
        const qrPayload = JSON.stringify({
          ticket_id: t.ticket_id,
          from: t.source_stop.stop_id,
          to: t.destination_stop.stop_id,
          date: t.date,
          time: t.time,
          passengers: t.passenger_count,
          fare_paise: t.fare_paise,
        });
        const dataUrl = await QRCode.toDataURL(qrPayload, {
          width: 170,
          margin: 1,
          color: { dark: '#0f2942', light: '#ffffff' },
        });
        setQrDataUrl(dataUrl);
        setTicket(t);
      } else {
        setStatusMsg({
          type: 'err',
          message: getErrorMessage(tRes, 'Payment succeeded, but ticket could not be generated.'),
        });
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="admin-stack">
      <div className="card">
        <div className="card-header">
          <h2>Book Your Journey</h2>
        </div>

        <form className="form-grid" onSubmit={handlePayAndGenerateTicket}>
          <div className="field">
            <label htmlFor="sourceStopId">Source Stop</label>
            {stops.length > 0 ? (
              <select
                id="sourceStopId"
                value={sourceStopId}
                onChange={(e) => { setSourceStopId(e.target.value); setPendingKey(null); }}
                required
              >
                {stops.map((s) => (
                  <option key={s.stop_id} value={s.stop_id}>
                    {s.stopname} ({s.stop_id})
                  </option>
                ))}
              </select>
            ) : (
              <input
                id="sourceStopId"
                type="text"
                value={sourceStopId}
                onChange={(e) => { setSourceStopId(e.target.value); setPendingKey(null); }}
                placeholder="e.g. S1"
                required
              />
            )}
          </div>
          <div className="field">
            <label htmlFor="destStopId">Destination Stop</label>
            {stops.length > 0 ? (
              <select
                id="destStopId"
                value={destStopId}
                onChange={(e) => { setDestStopId(e.target.value); setPendingKey(null); }}
                required
              >
                {stops.map((s) => (
                  <option key={s.stop_id} value={s.stop_id}>
                    {s.stopname} ({s.stop_id})
                  </option>
                ))}
              </select>
            ) : (
              <input
                id="destStopId"
                type="text"
                value={destStopId}
                onChange={(e) => { setDestStopId(e.target.value); setPendingKey(null); }}
                placeholder="e.g. S2"
                required
              />
            )}
          </div>
          <div className="field">
            <label htmlFor="passengerCount">Passengers (1–10)</label>
            <input
              id="passengerCount"
              type="number"
              min="1"
              max="10"
              value={passengerCount}
              onChange={(e) => { setPassengerCount(e.target.value); setPendingKey(null); }}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="paymentMethod">Payment Method</label>
            <select id="paymentMethod" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
              <option value="UPI">UPI</option>
              <option value="CARD">Card</option>
              <option value="NETBANKING">NetBanking</option>
            </select>
          </div>

          <div className="actions field-full">
            <button type="button" className="btn btn-secondary" onClick={handlePreviewFare} disabled={loading}>
              Check Fare
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Processing…' : 'Pay & Book Journey'}
            </button>
          </div>
        </form>

        {farePreview && (
          <div className={`result-box ${farePreview.type}`}>
            {farePreview.type === 'ok' ? (
              <>
                <strong>Total Fare:</strong> {farePreview.data.source_stop.stopname} → {farePreview.data.destination_stop.stopname}{' '}
                ({farePreview.data.passenger_count} passenger{farePreview.data.passenger_count > 1 ? 's' : ''}) —{' '}
                <strong>{formatRs(farePreview.data.fare_paise)}</strong>
              </>
            ) : (
              farePreview.message
            )}
          </div>
        )}

        {statusMsg && (
          <div className={`result-box ${statusMsg.type}`}>
            {statusMsg.message}
          </div>
        )}

        {ticket && (
          <div className="receipt-ticket">
            <div className="receipt-header">
              <div className="receipt-title-kn">ಟಿಕೆಟ್ ಮತ್ತು ರಸೀತಿ</div>
              <div className="receipt-title-en">HUBBALLI–DHARWAD BRTS • TICKET &amp; RECEIPT</div>
            </div>

            <div className="receipt-body">
              <div className="receipt-qr-col">
                {qrDataUrl && <img src={qrDataUrl} alt="Ticket QR Code" className="receipt-qr" />}
                <span className="receipt-status">{ticket.status}</span>
              </div>

              <div className="receipt-info-col">
                <div className="receipt-row"><span>Ticket No</span><strong>{ticket.ticket_id}</strong></div>
                <div className="receipt-row"><span>Date</span><strong>{ticket.date}</strong></div>
                <div className="receipt-row"><span>Time</span><strong>{ticket.time}</strong></div>
                <div className="receipt-row"><span>From Station</span><strong>{ticket.source_stop.stopname}</strong></div>
                <div className="receipt-row"><span>To Station</span><strong>{ticket.destination_stop.stopname}</strong></div>
                <div className="receipt-row"><span>Passengers</span><strong>{ticket.passenger_count}</strong></div>
                <div className="receipt-row receipt-price"><span>Ticket Price</span><strong>{formatRs(ticket.fare_paise)}</strong></div>
              </div>
            </div>

            <div className="receipt-footer">
              This ticket is valid for single journey • Have a nice journey!
            </div>
          </div>
        )}
      </div>

      {routes.length > 0 && (
        <div className="card">
          <div className="card-header">
            <h3>Available Routes &amp; Fares</h3>
          </div>
          <div className="table-wrap">
            <table className="routes-table">
              <thead>
                <tr>
                  <th>Route</th>
                  <th>Stops</th>
                  <th>Fares</th>
                </tr>
              </thead>
              <tbody>
                {routes.map((rt) => (
                  <tr key={rt.route_id}>
                    <td>
                      <strong>{rt.route_name}</strong>
                      <div className="muted" style={{ fontSize: '0.78rem', margin: 0 }}>{rt.route_id}</div>
                    </td>
                    <td>
                      {rt.stops.map((s) => `${s.stopname} (${s.stop_id})`).join(', ')}
                    </td>
                    <td>
                      {rt.fares.map((f, i) => (
                        <div key={i}>
                          {f.source_id} → {f.dest_id}: <strong>{formatRs(f.amount_paise)}</strong>
                        </div>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
