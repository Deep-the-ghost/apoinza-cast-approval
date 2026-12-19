import { findCharacterById } from '../data/cast'

export const CLOUD_TOPIC = 'apoinza-cast-vote-0760999322726e34'
export const ADMIN_PASSCODE_HASH = '10133303bba6d8ee89db9837053ab45f176f8c131f44b252ec4f126aecc38cf6'

const LOCAL_SUBMISSIONS_KEY = 'apoinza_cast_submissions_v1'
const ADMIN_SESSION_KEY = 'apoinza_cast_admin_unlocked_v1'

export interface CastSubmission {
  id: string
  submittedAt: string
  reviewerName: string
  note: string
  seriousDoctorId: string
  funnyDoctorId: string
  receptionistId: string
  source?: 'cloud' | 'local' | 'imported'
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input)
  const buf = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export function isAdminUnlocked(): boolean {
  try {
    return sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true'
  } catch {
    return false
  }
}

export function setAdminUnlocked(unlocked: boolean): void {
  try {
    if (unlocked) sessionStorage.setItem(ADMIN_SESSION_KEY, 'true')
    else sessionStorage.removeItem(ADMIN_SESSION_KEY)
  } catch {
    // ignore storage restrictions
  }
}

export function readLocalSubmissions(): CastSubmission[] {
  try {
    const raw = localStorage.getItem(LOCAL_SUBMISSIONS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveLocalSubmission(sub: CastSubmission): void {
  const existing = readLocalSubmissions()
  const deduped = [sub, ...existing.filter((item) => item.id !== sub.id)]
  try {
    localStorage.setItem(LOCAL_SUBMISSIONS_KEY, JSON.stringify(deduped))
  } catch {
    // ignore quota errors
  }
}

export function encodeReceipt(sub: CastSubmission): string {
  const payload = {
    i: sub.id,
    t: sub.submittedAt,
    n: sub.reviewerName,
    m: sub.note,
    s: sub.seriousDoctorId,
    f: sub.funnyDoctorId,
    r: sub.receptionistId,
  }
  const bytes = new TextEncoder().encode(JSON.stringify(payload))
  let bin = ''
  bytes.forEach((b) => {
    bin += String.fromCharCode(b)
  })
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function decodeReceipt(tokenOrUrl: string): CastSubmission | null {
  try {
    let token = tokenOrUrl.trim()
    const match = token.match(/receipt=([A-Za-z0-9\-_]+)/)
    if (match) token = match[1]
    const padded = token.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((token.length + 3) % 4)
    const bin = atob(padded)
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
    const p = JSON.parse(new TextDecoder().decode(bytes))
    if (!p?.s || !p?.f || !p?.r) return null
    return {
      id: String(p.i || crypto.randomUUID()),
      submittedAt: String(p.t || new Date().toISOString()),
      reviewerName: String(p.n || 'Co-Founder'),
      note: String(p.m || ''),
      seriousDoctorId: String(p.s),
      funnyDoctorId: String(p.f),
      receptionistId: String(p.r),
      source: 'imported',
    }
  } catch {
    return null
  }
}

export async function publishSubmissionToCloud(sub: CastSubmission): Promise<boolean> {
  try {
    const res = await fetch(`https://ntfy.sh/${CLOUD_TOPIC}`, {
      method: 'POST',
      headers: {
        'Title': `Apoinza Cast Approved by ${sub.reviewerName}`,
        'Tags': 'white_check_mark',
      },
      body: JSON.stringify(sub),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function fetchCloudSubmissions(): Promise<{
  items: CastSubmission[]
  cloudOk: boolean
}> {
  const localItems = readLocalSubmissions()
  let cloudItems: CastSubmission[] = []
  let cloudOk = false

  try {
    const res = await fetch(`https://ntfy.sh/${CLOUD_TOPIC}/json?poll=1&since=all`, {
      cache: 'no-store',
    })
    if (res.ok) {
      cloudOk = true
      const text = await res.text()
      const lines = text
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)

      for (const line of lines) {
        try {
          const env = JSON.parse(line)
          if (env.event !== 'message' || typeof env.message !== 'string') continue
          const parsed = JSON.parse(env.message)
          if (parsed?.id && parsed?.seriousDoctorId && parsed?.funnyDoctorId && parsed?.receptionistId) {
            cloudItems.push({ ...parsed, source: 'cloud' })
          }
        } catch {
          // skip malformed line
        }
      }
    }
  } catch {
    cloudOk = false
  }

  const byId = new Map<string, CastSubmission>()
  for (const item of localItems) byId.set(item.id, item)
  for (const item of cloudItems) byId.set(item.id, item)

  const merged = Array.from(byId.values()).sort(
    (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
  )

  return { items: merged, cloudOk }
}

export function buildSummaryText(sub: CastSubmission, receiptUrl: string): string {
  const s = findCharacterById(sub.seriousDoctorId)?.name || sub.seriousDoctorId
  const f = findCharacterById(sub.funnyDoctorId)?.name || sub.funnyDoctorId
  const r = findCharacterById(sub.receptionistId)?.name || sub.receptionistId
  const date = new Date(sub.submittedAt).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })

  return [
    `Apoinza Ad Cast Approved`,
    `By: ${sub.reviewerName} (${date})`,
    ``,
    `1. Serious Doctor: ${s}`,
    `2. Funny Doctor: ${f}`,
    `3. Receptionist (Saree): ${r}`,
    ``,
    `Locked Female Patients: Riya, Neha, Asha Ji`,
    `Locked Male Patients: Kabir, Rohan, Prakash Uncle`,
    sub.note ? `\nNotes: ${sub.note}` : '',
    `\nReceipt Link: ${receiptUrl}`,
  ]
    .filter(Boolean)
    .join('\n')
}
