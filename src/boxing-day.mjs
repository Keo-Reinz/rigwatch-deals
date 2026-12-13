const sydney = new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Sydney', day: 'numeric', month: 'numeric', year: 'numeric' });
export function boxingDate(at) {
  const parts = Object.fromEntries(sydney.formatToParts(new Date(at ?? Date.now())).map(p => [p.type, Number(p.value)]));
  const january = parts.month === 1 && parts.day <= 7;
  const year = parts.year - Number(january);
  // Compare calendar days, independent of the build machine's time zone and daylight saving.
  const daysTo = (Date.UTC(year, 11, 26) - Date.UTC(parts.year, parts.month - 1, parts.day)) / 86400000;
  const status = daysTo > 1 ? daysTo + ' days to Boxing Day' : daysTo === 1 ? 'Boxing Day is tomorrow'
    : daysTo === 0 ? 'Today is Boxing Day' : 'Boxing Day ' + year + ' is over';
  return { year, daysTo, status, seasonal: parts.month === 12 || january };
}

export function boxingAnswer(d) {
  if (d.drops && d.previousLow > d.p && d.priorCount > 0) return 'Lowest price in 14 days';
  if (d.peers >= 3 && d.med > d.p) return 'Good price compared with similar PCs';
  return 'Not enough price history yet';
}
