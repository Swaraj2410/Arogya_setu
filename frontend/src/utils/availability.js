// startsAt is an absolute instant generated in the backend's configured clinic timezone.
export function isBookableSlot(slot, now = Date.now()) {
  return !slot.isBooked && !slot.started && slot.status !== 'cancelled'
    && (!slot.startsAt || Date.parse(slot.startsAt) > now);
}

export function clinicDate(slots = [], now = Date.now()) {
  const timeZone = slots.find(slot => slot.clinicTimeZone)?.clinicTimeZone || 'Asia/Kolkata';
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(now));
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}
