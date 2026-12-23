const directionKeys = {
  morning: 'directionMorning',
  afternoon: 'directionAfternoon',
  night: 'directionNight',
  'before food': 'directionBeforeFood',
  'after food': 'directionAfterFood',
  'once daily': 'directionOnceDaily',
  'twice daily': 'directionTwiceDaily',
  'three times daily': 'directionThreeTimesDaily'
};

export function translateClinicalDirection(value, t) {
  if (typeof value !== 'string') return value;
  const key = directionKeys[value.trim().toLowerCase()];
  return key ? t(key) : value;
}

export function translateClinicalDuration(value, t) {
  if (typeof value !== 'string') return value;
  const match = value.trim().match(/^(\d+(?:\.\d+)?)\s*days?$/i);
  if (!match) return value;
  return `${match[1]} ${t(Number(match[1]) === 1 ? 'rxDay' : 'rxDays')}`;
}
