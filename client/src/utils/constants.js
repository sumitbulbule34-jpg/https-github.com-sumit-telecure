export const KARNATAKA_PRESETS = [
  {
    key: 'presetYelahanka',
    name: 'Yelahanka',
    lat: 13.1007,
    lng: 77.5963,
    address: 'Yelahanka, Bengaluru Rural, Karnataka'
  },
  {
    key: 'presetDevanahalli',
    name: 'Devanahalli',
    lat: 13.2473,
    lng: 77.7131,
    address: 'Devanahalli, Bengaluru Rural, Karnataka'
  },
  {
    key: 'presetDoddaballapura',
    name: 'Doddaballapura',
    lat: 13.2927,
    lng: 77.5389,
    address: 'Doddaballapura, Bengaluru Rural, Karnataka'
  }
];

export const SYMPTOM_CARDS = [
  { id: 'chest pain', labelKey: 'symChestPain', redFlag: true, icon: 'HeartPulse' },
  { id: 'breathing', labelKey: 'symBreathing', redFlag: true, icon: 'Wind' },
  { id: 'fever', labelKey: 'symFever', redFlag: false, icon: 'Thermometer' },
  { id: 'injury', labelKey: 'symInjury', redFlag: false, icon: 'Bandage' },
  { id: 'heavy bleeding', labelKey: 'symBleeding', redFlag: true, icon: 'Droplets' },
  { id: 'snakebite', labelKey: 'symSnakebite', redFlag: true, icon: 'ShieldAlert' },
  { id: 'pregnancy emergency', labelKey: 'symPregnancy', redFlag: true, icon: 'Baby' },
  { id: 'other', labelKey: 'symOther', redFlag: false, icon: 'Stethoscope' }
];

export const FIRST_AID_CARDS = [
  {
    id: 'cpr',
    title: 'CPR',
    subtitle: 'Unresponsive & not breathing',
    steps:
      '1. Confirm patient is unresponsive and not breathing normally.\n2. Call 108 immediately and put phone on speaker.\n3. Place heel of hand at center of chest; push hard and fast (100–120/min, ~5 cm deep).\n4. Continue uninterrupted compressions until breathing returns or responders arrive.'
  },
  {
    id: 'recovery',
    title: 'Recovery Position',
    subtitle: 'Unconscious but breathing',
    steps:
      '1. Use ONLY if patient is breathing normally.\n2. Place nearest arm at a right angle to the body.\n3. Bring far hand across chest against the near cheek.\n4. Bend far knee and gently roll patient onto their side, tilting head slightly back to keep airway clear.'
  },
  {
    id: 'bleeding',
    title: 'Bleeding Control',
    subtitle: 'Active wound hemorrhage',
    steps:
      '1. Apply firm, continuous direct pressure using a clean cloth or sterile gauze.\n2. Do NOT remove blood-soaked cloth—layer fresh cloth on top.\n3. Elevate the injured limb above heart level if no fracture is suspected.\n4. Keep patient warm and watch for dizziness.'
  },
  {
    id: 'snakebite',
    title: 'Snakebite First Aid',
    subtitle: 'Suspected venomous bite',
    steps:
      '1. Keep the patient calm and completely still to slow venom spread.\n2. Immobilize the bitten limb with a loose splint below heart level.\n3. Remove rings, watches, or bangles before swelling begins.\n4. Do NOT cut the wound, suck venom, or tie a tight tourniquet. Move to PHC for anti-venom.'
  }
];
