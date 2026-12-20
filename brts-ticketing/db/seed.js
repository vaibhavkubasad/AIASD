// usage: ADMIN_USER_ID=admin ADMIN_PASSWORD=... node db/seed.js
// SEED_DEMO=true also creates a demo route, stops, fares, user and Chigari card
const bcrypt = require('bcryptjs');
const config = require('../src/config');
const { pool } = require('../src/config/db');
const userRepo = require('../src/repositories/user.repo');
const routeRepo = require('../src/repositories/route.repo');
const stopRepo = require('../src/repositories/stop.repo');
const fareRepo = require('../src/repositories/fare.repo');
const cardRepo = require('../src/repositories/card.repo');

async function seed() {
  const adminId = process.env.ADMIN_USER_ID;
  const adminPw = process.env.ADMIN_PASSWORD;
  if (!adminId || !adminPw) throw new Error('ADMIN_USER_ID and ADMIN_PASSWORD env vars required');

  if (!(await userRepo.exists(adminId))) {
    await userRepo.insert({
      user_id: adminId,
      password_hash: await bcrypt.hash(adminPw, config.BCRYPT_ROUNDS),
      role: 'ADMIN',
    });
    console.log('admin created');
  }

  if (process.env.SEED_DEMO !== 'true') return;

  const demoId = process.env.DEMO_USER_ID;
  const demoPw = process.env.DEMO_PASSWORD;
  const demoPin = process.env.DEMO_CARD_PIN;
  if (!demoId || !demoPw || !demoPin) throw new Error('DEMO_USER_ID, DEMO_PASSWORD, DEMO_CARD_PIN required for SEED_DEMO');

  if (!(await userRepo.exists(demoId))) {
    await userRepo.insert({ user_id: demoId, password_hash: await bcrypt.hash(demoPw, config.BCRYPT_ROUNDS), role: 'USER' });
    await cardRepo.insertCard({
      card_id: 'CARD-DEMO-1', user_id: demoId, card_last4: '0001',
      pin_hash: await bcrypt.hash(demoPin, config.BCRYPT_ROUNDS), balance_paise: 0,
    });
  }
  if (!(await routeRepo.exists('R1'))) {
    await routeRepo.insert('R1', 'Hubballi - Dharwad BRTS');
    for (const [id, name] of [['S1', 'Hubballi CBT'], ['S2', 'Unkal Lake'], ['S3', 'Dharwad New Bus Stand']]) {
      await stopRepo.insert({ stop_id: id, route_id: 'R1', stopname: name });
    }
    await fareRepo.insert({ source_id: 'S1', dest_id: 'S2', amount_paise: 1000 });
    await fareRepo.insert({ source_id: 'S1', dest_id: 'S3', amount_paise: 2500 });
    await fareRepo.insert({ source_id: 'S2', dest_id: 'S3', amount_paise: 1500 });
    console.log('demo route created');
  }
}

if (require.main === module) {
  seed()
    .then(() => pool.end())
    .catch((e) => { console.error(e.message); process.exit(1); });
}

module.exports = { seed };
