import React, { useEffect, useState } from 'react';
import { apiRequest, getErrorMessage } from '../api.js';

export default function AdminTab({ token }) {
  const [routes, setRoutes] = useState([]);
  const [stops, setStops] = useState([]);
  const [routesLoading, setRoutesLoading] = useState(true);
  const [routesError, setRoutesError] = useState('');

  // Section 1: Add Stop
  const [newStopName, setNewStopName] = useState('');
  const [stopMsg, setStopMsg] = useState(null);

  // Section 2: Add Route (select from added stops only)
  const [routeId, setRouteId] = useState('');
  const [sourceStopId, setSourceStopId] = useState('');
  const [destStopId, setDestStopId] = useState('');
  const [fareRupees, setFareRupees] = useState('');
  const [addRouteMsg, setAddRouteMsg] = useState(null);

  // Section 3: Edit Existing Route (opened via Pencil icon)
  const [editingRoute, setEditingRoute] = useState(null);
  const [editNewRouteId, setEditNewRouteId] = useState('');
  const [editRouteName, setEditRouteName] = useState('');
  const [editStatus, setEditStatus] = useState('ACTIVE');
  const [editStops, setEditStops] = useState([]);
  const [editRemoveStops, setEditRemoveStops] = useState([]);
  const [editFares, setEditFares] = useState([]);
  const [editRemoveFares, setEditRemoveFares] = useState([]);
  const [addExistingStopId, setAddExistingStopId] = useState('');
  const [newFareSrc, setNewFareSrc] = useState('');
  const [newFareDst, setNewFareDst] = useState('');
  const [newFareRs, setNewFareRs] = useState('');
  const [editMsg, setEditMsg] = useState(null);
  const [loading, setLoading] = useState(false);

  async function loadAll() {
    setRoutesLoading(true);
    setRoutesError('');
    try {
      const [rRes, sRes] = await Promise.all([
        apiRequest('GET', '/admin/routes', { token }),
        apiRequest('GET', '/admin/stops', { token }),
      ]);
      if (rRes.ok && Array.isArray(rRes.data.routes)) {
        setRoutes(rRes.data.routes);
      } else {
        setRoutesError(getErrorMessage(rRes, 'Could not load routes'));
      }
      if (sRes.ok && Array.isArray(sRes.data.stops)) {
        setStops(sRes.data.stops);
      }
    } finally {
      setRoutesLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [token]);

  const unassignedStops = stops.filter((s) => !s.route_id);

  async function handleAddStop(e) {
    e.preventDefault();
    setStopMsg(null);
    const r = await apiRequest('POST', '/admin/stops', {
      token,
      body: { stopname: newStopName.trim() },
    });
    if (r.ok) {
      setStopMsg({ type: 'ok', text: `Stop "${r.data.stopname}" (${r.data.stop_id}) added.` });
      setNewStopName('');
      await loadAll();
    } else {
      setStopMsg({ type: 'err', text: getErrorMessage(r, 'Could not add stop') });
    }
  }

  async function handleAddRoute(e) {
    e.preventDefault();
    setAddRouteMsg(null);
    if (!sourceStopId || !destStopId) {
      setAddRouteMsg({ type: 'err', text: 'Please select both Source and Destination stops.' });
      return;
    }
    setLoading(true);
    try {
      const srcObj = stops.find((s) => s.stop_id === sourceStopId);
      const dstObj = stops.find((s) => s.stop_id === destStopId);
      const amount_paise = Math.round(Number(fareRupees) * 100);
      const id = routeId.trim();

      const r = await apiRequest('POST', `/admin/route/${encodeURIComponent(id)}`, {
        token,
        body: {
          action: 'ADD',
          details: {
            route_name: `${srcObj.stopname} to ${dstObj.stopname}`,
            stops: [
              { stop_id: srcObj.stop_id, stopname: srcObj.stopname },
              { stop_id: dstObj.stop_id, stopname: dstObj.stopname },
            ],
            fares: [
              { source_id: srcObj.stop_id, dest_id: dstObj.stop_id, amount_paise },
            ],
          },
        },
      });

      if (r.ok) {
        setAddRouteMsg({ type: 'ok', text: `Route ${id} added.` });
        setRouteId('');
        setSourceStopId('');
        setDestStopId('');
        setFareRupees('');
        await loadAll();
      } else {
        setAddRouteMsg({ type: 'err', text: getErrorMessage(r, 'Could not add route') });
      }
    } finally {
      setLoading(false);
    }
  }

  function startEditRoute(rt) {
    setEditingRoute(rt);
    setEditNewRouteId(rt.route_id);
    setEditRouteName(rt.route_name);
    setEditStatus(rt.service_status);
    setEditStops(rt.stops.map((s) => ({ stop_id: s.stop_id, stopname: s.stopname })));
    setEditRemoveStops([]);
    setEditFares(rt.fares.map((f) => ({ source_id: f.source_id, dest_id: f.dest_id, rupees: (f.amount_paise / 100).toString() })));
    setEditRemoveFares([]);
    setAddExistingStopId('');
    setNewFareSrc(rt.stops[0]?.stop_id || '');
    setNewFareDst(rt.stops[1]?.stop_id || '');
    setNewFareRs('');
    setEditMsg(null);
  }

  function handleAddStopToEdit() {
    if (!addExistingStopId) return;
    const found = stops.find((s) => s.stop_id === addExistingStopId);
    if (!found || editStops.some((s) => s.stop_id === found.stop_id)) return;
    setEditStops([...editStops, { stop_id: found.stop_id, stopname: found.stopname }]);
    setEditRemoveStops(editRemoveStops.filter((id) => id !== found.stop_id));
    setAddExistingStopId('');
  }

  function handleRemoveStopFromEdit(stopId) {
    setEditStops(editStops.filter((s) => s.stop_id !== stopId));
    setEditFares(editFares.filter((f) => f.source_id !== stopId && f.dest_id !== stopId));
    if (editingRoute.stops.some((s) => s.stop_id === stopId)) {
      setEditRemoveStops([...new Set([...editRemoveStops, stopId])]);
    }
  }

  function handleAddFareToEdit() {
    if (!newFareSrc || !newFareDst || !newFareRs) return;
    const idx = editFares.findIndex((f) => f.source_id === newFareSrc && f.dest_id === newFareDst);
    if (idx >= 0) {
      const updated = [...editFares];
      updated[idx] = { ...updated[idx], rupees: newFareRs };
      setEditFares(updated);
    } else {
      setEditFares([...editFares, { source_id: newFareSrc, dest_id: newFareDst, rupees: newFareRs }]);
    }
    setEditRemoveFares(editRemoveFares.filter((f) => !(f.source_id === newFareSrc && f.dest_id === newFareDst)));
    setNewFareRs('');
  }

  function handleRemoveFareFromEdit(f) {
    setEditFares(editFares.filter((x) => !(x.source_id === f.source_id && x.dest_id === f.dest_id)));
    if (editingRoute.fares.some((x) => x.source_id === f.source_id && x.dest_id === f.dest_id)) {
      setEditRemoveFares([...editRemoveFares, { source_id: f.source_id, dest_id: f.dest_id }]);
    }
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    setEditMsg(null);
    setLoading(true);
    try {
      const details = {
        route_name: editRouteName.trim(),
        service_status: editStatus,
        stops: editStops.map((s) => ({ stop_id: s.stop_id, stopname: s.stopname.trim() })),
        fares: editFares.map((f) => ({
          source_id: f.source_id,
          dest_id: f.dest_id,
          amount_paise: Math.round(Number(f.rupees) * 100),
        })),
      };
      if (editNewRouteId.trim() && editNewRouteId.trim() !== editingRoute.route_id) {
        details.new_route_id = editNewRouteId.trim();
      }
      if (editRemoveStops.length > 0) details.remove_stops = editRemoveStops;
      if (editRemoveFares.length > 0) details.remove_fares = editRemoveFares;

      const r = await apiRequest('POST', `/admin/route/${encodeURIComponent(editingRoute.route_id)}`, {
        token,
        body: { action: 'UPDATE', details },
      });

      if (r.ok) {
        setEditingRoute(null);
        await loadAll();
      } else {
        setEditMsg({ type: 'err', text: getErrorMessage(r, 'Could not update route') });
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteRoute(routeIdToDelete) {
    setEditMsg(null);
    setLoading(true);
    try {
      const r = await apiRequest('POST', `/admin/route/${encodeURIComponent(routeIdToDelete)}`, {
        token,
        body: { action: 'REMOVE' },
      });
      if (r.ok) {
        setEditingRoute(null);
        await loadAll();
      } else {
        setEditMsg({ type: 'err', text: getErrorMessage(r, 'Could not remove route') });
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="admin-stack">
      {/* 1. Stops Section */}
      <div className="card">
        <div className="card-header">
          <h2>Stops Management</h2>
        </div>
        <form className="form-inline" onSubmit={handleAddStop}>
          <div className="field" style={{ flex: 1 }}>
            <label htmlFor="newStopName">Stop Name</label>
            <input
              id="newStopName"
              type="text"
              value={newStopName}
              onChange={(e) => setNewStopName(e.target.value)}
              placeholder="e.g. Railway Station"
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-end' }}>
            + Add Stop
          </button>
        </form>
        {stopMsg && <div className={`result-box ${stopMsg.type}`}>{stopMsg.text}</div>}

        {stops.length > 0 && (
          <div className="stops-chips-wrap">
            {stops.map((s) => (
              <span key={s.stop_id} className={`chip ${s.route_id ? 'chip-assigned' : ''}`}>
                {s.stopname} ({s.stop_id}){s.route_id ? ` • ${s.route_id}` : ' • Available'}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* 2. Add Route (or Edit Route when pencil clicked) */}
      {!editingRoute ? (
        <div className="card">
          <div className="card-header">
            <h2>Add New Route</h2>
          </div>

          <form className="form-grid" onSubmit={handleAddRoute}>
            <div className="field">
              <label htmlFor="adminRouteId">Route ID</label>
              <input
                id="adminRouteId"
                type="text"
                value={routeId}
                onChange={(e) => setRouteId(e.target.value)}
                placeholder="e.g. R2"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="adminFare">Fare (₹)</label>
              <input
                id="adminFare"
                type="number"
                min="10"
                max="80"
                step="1"
                value={fareRupees}
                onChange={(e) => setFareRupees(e.target.value)}
                placeholder="e.g. 25"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="adminSrc">Source Stop (Added Stops Only)</label>
              <select
                id="adminSrc"
                value={sourceStopId}
                onChange={(e) => setSourceStopId(e.target.value)}
                required
              >
                <option value="">Select source stop…</option>
                {unassignedStops.map((s) => (
                  <option key={s.stop_id} value={s.stop_id}>
                    {s.stopname} ({s.stop_id})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="adminDest">Destination Stop (Added Stops Only)</label>
              <select
                id="adminDest"
                value={destStopId}
                onChange={(e) => setDestStopId(e.target.value)}
                required
              >
                <option value="">Select destination stop…</option>
                {unassignedStops.map((s) => (
                  <option key={s.stop_id} value={s.stop_id}>
                    {s.stopname} ({s.stop_id})
                  </option>
                ))}
              </select>
            </div>

            <div className="actions field-full">
              <button type="submit" className="btn btn-primary" disabled={loading || unassignedStops.length < 2}>
                {loading ? 'Adding…' : 'Add Route'}
              </button>
              {unassignedStops.length < 2 && (
                <span className="hint" style={{ alignSelf: 'center' }}>
                  Add at least 2 available stops above to create a route.
                </span>
              )}
            </div>
          </form>

          {addRouteMsg && <div className={`result-box ${addRouteMsg.type}`}>{addRouteMsg.text}</div>}
        </div>
      ) : (
        <div className="card">
          <div className="card-header">
            <h2>Edit Route: {editingRoute.route_id}</h2>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingRoute(null)}>
              Cancel
            </button>
          </div>

          <form className="form-stack" onSubmit={handleSaveEdit}>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="editRouteId">Route ID</label>
                <input
                  id="editRouteId"
                  type="text"
                  value={editNewRouteId}
                  onChange={(e) => setEditNewRouteId(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="editStatus">Status</label>
                <select id="editStatus" value={editStatus} onChange={(e) => setEditStatus(e.target.value)}>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </div>
              <div className="field field-full">
                <label htmlFor="editRouteName">Route Name</label>
                <input
                  id="editRouteName"
                  type="text"
                  value={editRouteName}
                  onChange={(e) => setEditRouteName(e.target.value)}
                  required
                />
              </div>
            </div>

            <hr className="divider" />

            <div>
              <h4 style={{ margin: '0 0 8px' }}>Stops on Route</h4>
              {editStops.map((s) => (
                <div key={s.stop_id} className="edit-row">
                  <span style={{ flex: 1 }}>
                    <strong>{s.stopname}</strong> <span className="badge">{s.stop_id}</span>
                  </span>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => handleRemoveStopFromEdit(s.stop_id)}>
                    Remove
                  </button>
                </div>
              ))}
              <div className="edit-row" style={{ marginTop: 8 }}>
                <select value={addExistingStopId} onChange={(e) => setAddExistingStopId(e.target.value)} style={{ flex: 1 }}>
                  <option value="">Add available stop to route…</option>
                  {stops
                    .filter((s) => (!s.route_id || editRemoveStops.includes(s.stop_id)) && !editStops.some((es) => es.stop_id === s.stop_id))
                    .map((s) => (
                      <option key={s.stop_id} value={s.stop_id}>
                        {s.stopname} ({s.stop_id})
                      </option>
                    ))}
                </select>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleAddStopToEdit}>
                  + Add
                </button>
              </div>
            </div>

            <hr className="divider" />

            <div>
              <h4 style={{ margin: '0 0 8px' }}>Fares on Route</h4>
              {editFares.map((f, idx) => (
                <div key={`${f.source_id}-${f.dest_id}`} className="edit-row">
                  <span style={{ flex: 1 }}>
                    <strong>{f.source_id}</strong> → <strong>{f.dest_id}</strong>
                  </span>
                  <input
                    type="number"
                    min="10"
                    max="80"
                    step="1"
                    value={f.rupees}
                    onChange={(e) => {
                      const copy = [...editFares];
                      copy[idx] = { ...copy[idx], rupees: e.target.value };
                      setEditFares(copy);
                    }}
                    style={{ width: 90 }}
                  />
                  <span>₹</span>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => handleRemoveFareFromEdit(f)}>
                    Remove
                  </button>
                </div>
              ))}
              <div className="edit-row" style={{ marginTop: 8 }}>
                <select value={newFareSrc} onChange={(e) => setNewFareSrc(e.target.value)}>
                  <option value="">From…</option>
                  {editStops.map((s) => <option key={s.stop_id} value={s.stop_id}>{s.stop_id}</option>)}
                </select>
                <select value={newFareDst} onChange={(e) => setNewFareDst(e.target.value)}>
                  <option value="">To…</option>
                  {editStops.map((s) => <option key={s.stop_id} value={s.stop_id}>{s.stop_id}</option>)}
                </select>
                <input
                  type="number"
                  min="10"
                  max="80"
                  step="1"
                  placeholder="₹"
                  value={newFareRs}
                  onChange={(e) => setNewFareRs(e.target.value)}
                  style={{ width: 80 }}
                />
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleAddFareToEdit}>
                  + Fare
                </button>
              </div>
            </div>

            <div className="actions" style={{ justifyContent: 'space-between', marginTop: 12 }}>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => handleDeleteRoute(editingRoute.route_id)}
                disabled={loading}
              >
                Remove Route
              </button>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Saving…' : 'Save Updates'}
              </button>
            </div>
          </form>

          {editMsg && <div className={`result-box ${editMsg.type}`}>{editMsg.text}</div>}
        </div>
      )}

      {/* 3. Existing Routes Table with Pencil Icon */}
      <div className="card">
        <div className="card-header">
          <h3>Existing Routes</h3>
          <button type="button" className="link-btn" onClick={loadAll}>Refresh</button>
        </div>

        {routesLoading ? (
          <p className="muted">Loading routes…</p>
        ) : routesError ? (
          <div className="result-box err">{routesError}</div>
        ) : routes.length === 0 ? (
          <p className="muted">No routes found.</p>
        ) : (
          <div className="table-wrap">
            <table className="routes-table">
              <thead>
                <tr>
                  <th>Route</th>
                  <th>Status</th>
                  <th>Stops</th>
                  <th>Fares</th>
                  <th style={{ width: 60 }}>Edit</th>
                </tr>
              </thead>
              <tbody>
                {routes.map((rt) => (
                  <tr key={rt.route_id}>
                    <td>
                      <strong>{rt.route_id}</strong>
                      <div className="muted" style={{ fontSize: '0.78rem', margin: 0 }}>{rt.route_name}</div>
                    </td>
                    <td>
                      <span
                        className={`pill ${rt.service_status === 'ACTIVE' ? 'pill-ok' : 'pill-err'}`}
                        style={rt.service_status === 'ACTIVE'
                          ? { color: '#15803d', background: '#dcfce7' }
                          : { color: '#b91c1c', background: '#fee2e2' }}
                      >
                        {rt.service_status}
                      </span>
                    </td>
                    <td>
                      {rt.stops.length > 0
                        ? rt.stops.map((s) => `${s.stop_id} (${s.stopname})`).join(', ')
                        : '—'}
                    </td>
                    <td>
                      {rt.fares.length > 0
                        ? rt.fares.map((f, i) => (
                            <div key={i}>
                              {f.source_id} → {f.dest_id}: <strong>₹{(f.amount_paise / 100).toFixed(2)}</strong>
                            </div>
                          ))
                        : '—'}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="pencil-btn"
                        title={`Edit ${rt.route_id}`}
                        onClick={() => startEditRoute(rt)}
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12 20h9" />
                          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
