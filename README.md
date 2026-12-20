# BRTS Digital Ticketing System (AIASD)

Node.js + Express + PostgreSQL. JWT auth. Layers: routes -> middleware -> controllers -> services -> repositories.

## Structure
- `backend/` — Node.js + Express + PostgreSQL API (`config/`, `controllers/`, `services/`, `repositories/`, `routes/`, `middleware/`, `errors/`, `db/`, `tests/`, `app.js`, `server.js`)
- `frontend/` — React + Vite web UI (`src/`, `index.html`, `vite.config.js`)
- `docs/` — Project documentation

## Run
### Backend
```
cd backend
npm install
cp .env.example .env            # set JWT_SECRET, DATABASE_URL, ADMIN_*
npm run migrate
npm run seed                    # admin (+ demo route/user/card if SEED_DEMO=true)
npm start
```

### Frontend (React + Vite)
```
cd frontend
npm install
npm run dev                     # dev server on http://localhost:5173 (proxies API to :3000)
# or: npm run build             # outputs frontend/dist served by backend on :3000
```

## Test
```
npm test                                                    # in-memory (pg-mem), no DB needed
TEST_DATABASE_URL=postgres://user@localhost/brts_test npm run test:pg   # real Postgres, includes rollback test
```

## Endpoints
| Method | Path | Guard |
|---|---|---|
| POST | /auth/register, /auth/login | public |
| POST | /auth/logout | JWT |
| POST | /journey/fare | hours + JWT |
| POST | /journey/pay | hours + JWT + `Idempotency-Key` |
| POST | /ticket | JWT |
| POST | /card/:id/verify-pin | hours + JWT |
| GET | /card/:id/balance | hours + JWT + PIN |
| POST | /card/:id/recharge | hours + JWT + PIN + `Idempotency-Key` |
| POST | /admin/route/:id | JWT ADMIN |

## To replace before real use
- `src/config/gateway.js` is a MOCK. Plug in real payment gateway SDK (keep charge/query contract in file header).
- ASSUMPTION values live in `src/config/index.js`.
- Run behind HTTPS (`NODE_ENV=production`, `TRUST_PROXY=true` behind proxy).
