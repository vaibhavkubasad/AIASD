const config = require('../config');

function parts(date = new Date()) {
  const f = new Intl.DateTimeFormat('en-GB', {
    timeZone: config.OPERATING_TZ,
    hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
  const o = {};
  for (const p of f.formatToParts(date)) o[p.type] = p.value;
  return o;
}

const localDate = (d) => { const p = parts(d); return `${p.year}-${p.month}-${p.day}`; };
const localTime = (d) => { const p = parts(d); return `${p.hour}:${p.minute}:${p.second}`; };
const isOpenNow = (d) => {
  const p = parts(d);
  const hm = `${p.hour}:${p.minute}`;
  return hm >= config.OPEN_TIME && hm < config.CLOSE_TIME;
};

module.exports = { localDate, localTime, isOpenNow };
