const crypto = require('crypto');
const ticketRepo = require('../repositories/ticket.repo');

// returns unique id, or null after 3 collisions
async function generateUniqueTicketId(db) {
  for (let i = 0; i < 3; i++) {
    const id = 'TKT-' + crypto.randomBytes(5).toString('hex').toUpperCase();
    if (!(await ticketRepo.exists(id, db))) return id;
  }
  return null;
}

module.exports = { generateUniqueTicketId };
