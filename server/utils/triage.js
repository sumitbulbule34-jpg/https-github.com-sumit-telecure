const RED_FLAG_RULES = [
  { keyword: 'chest pain', label: 'chest pain' },
  { keyword: 'chest tightness', label: 'chest pain' },
  { keyword: 'heart attack', label: 'chest pain' },
  { keyword: 'breathing', label: 'breathing difficulty' },
  { keyword: 'breathless', label: 'breathing difficulty' },
  { keyword: 'shortness of breath', label: 'breathing difficulty' },
  { keyword: 'unconscious', label: 'unconsciousness' },
  { keyword: 'not responding', label: 'unconsciousness' },
  { keyword: 'fainted', label: 'unconsciousness' },
  { keyword: 'heavy bleeding', label: 'heavy bleeding' },
  { keyword: 'severe bleeding', label: 'heavy bleeding' },
  { keyword: 'snakebite', label: 'snakebite' },
  { keyword: 'snake bite', label: 'snakebite' },
  { keyword: 'stroke', label: 'stroke' },
  { keyword: 'paralysis', label: 'stroke' },
  { keyword: 'slurred speech', label: 'stroke' },
  { keyword: 'seizure', label: 'seizure' },
  { keyword: 'convulsion', label: 'seizure' },
  { keyword: 'fits', label: 'seizure' },
  { keyword: 'pregnancy emergency', label: 'pregnancy emergency' },
  { keyword: 'obstetric', label: 'pregnancy emergency' },
  { keyword: 'pregnant bleeding', label: 'pregnancy emergency' },
  { keyword: 'labor pain', label: 'pregnancy emergency' }
];

const VALID_URGENCIES = new Set(['critical', 'high', 'moderate']);

/**
 * Evaluates symptoms and tags for clinical red flags.
 * Automatically promotes urgency to 'critical' if any red flag matches.
 */
export function evaluateTriage({ symptoms = '', symptomTags = [], requestedUrgency = 'moderate' }) {
  const normalizedInput = [
    String(symptoms || ''),
    ...(Array.isArray(symptomTags) ? symptomTags.map((t) => String(t || '')) : [])
  ]
    .join(' ')
    .toLowerCase();

  const matchedLabels = [];
  for (const rule of RED_FLAG_RULES) {
    if (normalizedInput.includes(rule.keyword) && !matchedLabels.includes(rule.label)) {
      matchedLabels.push(rule.label);
    }
  }

  const baseUrgency = VALID_URGENCIES.has(requestedUrgency) ? requestedUrgency : 'moderate';

  if (matchedLabels.length > 0) {
    return {
      urgency: 'critical',
      isRedFlag: true,
      matchedFlags: matchedLabels,
      triageReason: `Red-flag auto-triage triggered: ${matchedLabels.join(', ')}`
    };
  }

  return {
    urgency: baseUrgency,
    isRedFlag: false,
    matchedFlags: [],
    triageReason:
      baseUrgency === 'critical'
        ? 'Caller flagged critical urgency'
        : baseUrgency === 'high'
        ? 'Elevated urgency symptom triage'
        : 'Standard urgency triage'
  };
}
