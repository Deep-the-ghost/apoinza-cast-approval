export type CastRole = 'seriousDoctor' | 'funnyDoctor' | 'receptionist'

export interface CastCharacter {
  id: string
  name: string
  roleLabel: string
  age: string
  image: string
  aspect: 'portrait' | 'landscape'
  tagline: string
  lookNotes: string
  voice: string
  voiceTone: string
  traits: string[]
}

export interface SelectionStep {
  key: CastRole
  stepNumber: number
  shortTitle: string
  title: string
  subtitle: string
  accent: string
  options: CastCharacter[]
}

export const SELECTION_STEPS: SelectionStep[] = [
  {
    key: 'seriousDoctor',
    stepNumber: 1,
    shortTitle: 'Serious Doctor',
    title: 'Choose 1 Serious Doctor',
    subtitle: 'Our grounded, trustworthy lead clinic doctor for credibility and straight-faced reactions.',
    accent: '#0f766e',
    options: [
      {
        id: 'dr-vikram',
        name: 'Dr Vikram',
        roleLabel: 'Senior Surgeon',
        age: '58 yrs',
        image: './cast/dr-vikram.jpg',
        aspect: 'portrait',
        tagline: 'Calm, deadpan senior specialist with effortless authority.',
        lookNotes: 'Navy surgical scrub cap & scrubs, silver-trimmed beard, flipped-up magnifying loupes, stethoscope.',
        voice: 'Algenib',
        voiceTone: 'Deep, gravelly, authoritative Hindi',
        traits: ['Surgeon vibe', 'Dry humor', 'Zero chaos'],
      },
      {
        id: 'dr-rajesh',
        name: 'Dr Rajesh',
        roleLabel: 'Family GP',
        age: '51 yrs',
        image: './cast/dr-rajesh.jpg',
        aspect: 'portrait',
        tagline: 'Smart, relatable neighbourhood doctor every Indian family recognizes.',
        lookNotes: 'Clean-shaven, pale mint half-sleeve shirt (no coat), dark trousers, matte black stethoscope.',
        voice: 'Charon',
        voiceTone: 'Clear, informative, lower-pitch Hindi',
        traits: ['Most relatable', 'No coat realism', 'Composed'],
      },
      {
        id: 'dr-arvind',
        name: 'Dr Arvind',
        roleLabel: 'Senior Specialist',
        age: '52 yrs',
        image: './cast/dr-arvind.jpg',
        aspect: 'portrait',
        tagline: 'Sharp, meticulous doctor who hates messy paper files and delays.',
        lookNotes: 'Swept salt-and-pepper hair, slim half-rim glasses, open white lab coat, blue pocket pen.',
        voice: 'Alnilam',
        voiceTone: 'Firm, articulate, confident Hindi',
        traits: ['Classic white coat', 'Scholarly', 'High authority'],
      },
    ],
  },
  {
    key: 'funnyDoctor',
    stepNumber: 2,
    shortTitle: 'Funny Doctor',
    title: 'Choose 1 Funny Doctor',
    subtitle: 'Our expressive, slightly chubby comedic doctor who brings warmth and shareability to ads.',
    accent: '#b45309',
    options: [
      {
        id: 'dr-harish',
        name: 'Dr Harish',
        roleLabel: 'Chaotic GP',
        age: '52 yrs',
        image: './cast/dr-harish.jpg',
        aspect: 'portrait',
        tagline: 'Lovable chaos — 4 pocket pens, orange stethoscope, and big goofy grin.',
        lookNotes: 'Bright green shirt, thick chevron moustache, wire glasses, orange stethoscope, 4 colored pens.',
        voice: 'Fenrir',
        voiceTone: 'Lively, excitable, energetic Hindi',
        traits: ['Signature props', 'Big energy', 'High recall'],
      },
      {
        id: 'dr-suresh',
        name: 'Dr Suresh',
        roleLabel: 'Uncle Doctor',
        age: '53 yrs',
        image: './cast/dr-suresh.jpg',
        aspect: 'portrait',
        tagline: "Everyone's favorite smiling family uncle-doctor with warm comic charm.",
        lookNotes: 'Cream striped half-sleeve shirt, bushy salt-and-pepper moustache, maroon stethoscope.',
        voice: 'Achird',
        voiceTone: 'Warm, friendly, cheerful Hindi',
        traits: ['Infectious laugh', 'Approachable', 'Family feel'],
      },
      {
        id: 'dr-manoj',
        name: 'Dr Manoj',
        roleLabel: 'Witty Clinic GP',
        age: '49 yrs',
        image: './cast/dr-manoj.jpg',
        aspect: 'portrait',
        tagline: 'Raised-eyebrow smirk of a busy doctor drowning in clinic paperwork.',
        lookNotes: 'Coral-red terracotta shirt, dark glasses, thick moustache, silver watch, black stethoscope.',
        voice: 'Algieba',
        voiceTone: 'Easy-going, witty, mid-low Hindi',
        traits: ['Dry timing', 'Bold shirt color', 'Sharp smirk'],
      },
    ],
  },
  {
    key: 'receptionist',
    stepNumber: 3,
    shortTitle: 'Receptionist',
    title: 'Choose 1 Receptionist',
    subtitle: 'Poised, naturally Indian, wearing an everyday saree — runs the front desk with quiet grace.',
    accent: '#9f1239',
    options: [
      {
        id: 'meera',
        name: 'Meera',
        roleLabel: 'Front-Desk Lead',
        age: '25 yrs',
        image: './cast/meera.jpg',
        aspect: 'portrait',
        tagline: 'Intelligent, calm, and hyper-organized — manages chaos with one look.',
        lookNotes: 'Charcoal-slate handloom cotton saree, rust-orange border & blouse, low bun, round wire glasses, jhumkas.',
        voice: 'Erinome',
        voiceTone: 'Clear, poised, polite Hindi',
        traits: ['Round glasses', 'Clipboard ready', 'Sharp & calm'],
      },
      {
        id: 'ananya',
        name: 'Ananya',
        roleLabel: 'Reception Executive',
        age: '25 yrs',
        image: './cast/ananya.jpg',
        aspect: 'portrait',
        tagline: 'Classic Indian warmth in crimson ikat — graceful, composed, memorable.',
        lookNotes: 'Crimson-red Sambalpuri ikat cotton saree, black blouse, soft low bun, tiny bindi, gold chain.',
        voice: 'Despina',
        voiceTone: 'Smooth, warm, gentle Hindi',
        traits: ['Red ikat contrast', 'Warm smile', 'Timeless look'],
      },
      {
        id: 'kavya',
        name: 'Kavya',
        roleLabel: 'Clinic Coordinator',
        age: '26 yrs',
        image: './cast/kavya.jpg',
        aspect: 'portrait',
        tagline: 'Fresh, modern-traditional clinic lobby presence that feels instantly trustworthy.',
        lookNotes: 'Ivory & royal-blue temple-border cotton saree, sleek straight hair, kajal eyes, pearl pendant.',
        voice: 'Aoede',
        voiceTone: 'Breezy, crisp, articulate Hindi',
        traits: ['Clinic-fresh palette', 'Modern grace', 'Sleek styling'],
      },
    ],
  },
]

export const LOCKED_FEMALE_PATIENTS: CastCharacter[] = [
  {
    id: 'riya',
    name: 'Riya',
    roleLabel: 'Female Patient',
    age: '24 yrs',
    image: './cast/riya.jpg',
    aspect: 'portrait',
    tagline: 'Young creative who loves fast WhatsApp bookings and hates queues.',
    lookNotes: 'Wavy bob, cat-eye glasses, indigo Ajrakh cotton shrug, olive trousers, jute tote.',
    voice: 'Autonoe',
    voiceTone: 'Bright, fast Mumbai Hinglish',
    traits: ['Gen-Z / Millennial', 'Ajrakh shrug'],
  },
  {
    id: 'neha',
    name: 'Neha',
    roleLabel: 'Female Patient',
    age: '36 yrs',
    image: './cast/neha.jpg',
    aspect: 'portrait',
    tagline: 'Busy working mom who values clear reminders and zero mix-ups.',
    lookNotes: 'Claw-clip twist, maroon bindi, mustard Lucknowi chikankari kurta, Kolhapuri flats.',
    voice: 'Callirrhoe',
    voiceTone: 'Easy-going, practical Hindi',
    traits: ['Working parent', 'Chikankari kurta'],
  },
  {
    id: 'asha-ji',
    name: 'Asha Ji',
    roleLabel: 'Female Patient',
    age: '58 yrs',
    image: './cast/asha-ji.jpg',
    aspect: 'landscape',
    tagline: 'Sharp-eyed retired teacher who remembers her exact token number.',
    lookNotes: 'Silver-streaked bun, beaded-cord glasses, ivory Bengali Tant saree with vermilion border.',
    voice: 'Gacrux',
    voiceTone: 'Mature, dignified, witty Hindi',
    traits: ['Senior regular', 'Tant cotton saree'],
  },
]

export const LOCKED_MALE_PATIENTS: CastCharacter[] = [
  {
    id: 'kabir',
    name: 'Kabir',
    roleLabel: 'Male Patient',
    age: '27 yrs',
    image: './cast/kabir.jpg',
    aspect: 'landscape',
    tagline: 'Design/tech guy who refuses to call reception 10 times for his slot.',
    lookNotes: 'Curly fade, matte-olive round glasses, rust Cuban-collar linen shirt, earphones, backpack.',
    voice: 'Iapetus',
    voiceTone: 'Clear, playful Hinglish',
    traits: ['Urban youth', 'Linen layering'],
  },
  {
    id: 'rohan',
    name: 'Rohan',
    roleLabel: 'Male Patient',
    age: '39 yrs',
    image: './cast/rohan.jpg',
    aspect: 'portrait',
    tagline: 'Practical business owner who values punctual clinics and clear billing.',
    lookNotes: 'Sage-green handloom khadi short kurta, silver kada, charcoal jeans, car key fob.',
    voice: 'Enceladus',
    voiceTone: 'Grounded, crisp Hindi',
    traits: ['Small business', 'Khadi kurta'],
  },
  {
    id: 'prakash-uncle',
    name: 'Prakash Uncle',
    roleLabel: 'Male Patient',
    age: '61 yrs',
    image: './cast/prakash-uncle.jpg',
    aspect: 'portrait',
    tagline: 'Retired engineer keeping every bill since 2009 in his cloth pouch.',
    lookNotes: 'Silver-grey hair & moustache, gunmetal glasses, slate-blue checked shirt, brown file pouch.',
    voice: 'Charon',
    voiceTone: 'Precise, wry senior Hindi',
    traits: ['Detail-obsessed', 'File pouch'],
  },
]

export function findCharacterById(id: string): CastCharacter | undefined {
  for (const step of SELECTION_STEPS) {
    const found = step.options.find((o) => o.id === id)
    if (found) return found
  }
  return [...LOCKED_FEMALE_PATIENTS, ...LOCKED_MALE_PATIENTS].find((p) => p.id === id)
}
