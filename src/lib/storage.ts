import { findCharacterById } from '../data/cast'

export const SUPABASE_URL = 'https://zuthmhmubsdqspnhadtc.supabase.co'
export const SUPABASE_ANON_KEY = 'sb_publishable_SCy_KP5FI893gaEPB3MaSA_Wd5vzYBm'

const SESSION_ID_KEY = 'apoinza_cast_session_id_v1'
const ADMIN_PASS_KEY = 'apoinza_cast_admin_pass_v1'

export interface CastSubmission {
  id: string
  sessionId: string
  submittedAt: string
  reviewerName: string
  note: string
  seriousDoctorId: string
  funnyDoctorId: string
  receptionistId: string
}

export interface CastSelectionEvent {
  id: string
  sessionId: string
  stepRole: string
  characterId: string
  characterName: string
  eventType: 'select' | 'preview' | 'submit'
  createdAt: string
}

function getHeaders(): Record<string, string> {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    'Content-Type': 'application/json',
  }
}

export function getSessionId(): string {
  try {
    let existing = localStorage.getItem(SESSION_ID_KEY)
    if (!existing) {
      existing = `sess-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
      localStorage.setItem(SESSION_ID_KEY, existing)
    }
    return existing
  } catch {
    return `sess-${Date.now().toString(36)}`
  }
}

export function getSavedAdminPasscode(): string {
  try {
    return sessionStorage.getItem(ADMIN_PASS_KEY) || ''
  } catch {
    return ''
  }
}

export function saveAdminPasscode(passcode: string): void {
  try {
    if (passcode) sessionStorage.setItem(ADMIN_PASS_KEY, passcode)
    else sessionStorage.removeItem(ADMIN_PASS_KEY)
  } catch {
    // ignore storage errors
  }
}

/**
 * Fires on every tap/select or portrait preview so every interaction is tracked in Supabase.
 */
export async function logSelectionEvent(
  stepRole: string,
  characterId: string,
  characterName: string,
  eventType: 'select' | 'preview' | 'submit',
): Promise<void> {
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/cast_selection_events`, {
      method: 'POST',
      headers: {
        ...getHeaders(),
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        session_id: getSessionId(),
        step_role: stepRole,
        character_id: characterId,
        character_name: characterName,
        event_type: eventType,
      }),
    })
  } catch {
    // non-blocking telemetry
  }
}

/**
 * Persists the co-founder's final cast approval permanently in Supabase Postgres.
 */
export async function submitApprovalToSupabase(params: {
  reviewerName: string
  note: string
  seriousDoctorId: string
  funnyDoctorId: string
  receptionistId: string
}): Promise<{ ok: boolean; record?: CastSubmission; error?: string }> {
  const sessionId = getSessionId()
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/cast_approvals`, {
      method: 'POST',
      headers: {
        ...getHeaders(),
        Prefer: 'return=representation',
      },
      body: JSON.stringify({
        session_id: sessionId,
        reviewer_name: params.reviewerName.trim() || 'Co-Founder',
        note: params.note.trim(),
        serious_doctor_id: params.seriousDoctorId,
        funny_doctor_id: params.funnyDoctorId,
        receptionist_id: params.receptionistId,
        locked_female_patients: ['riya', 'neha', 'asha-ji'],
        locked_male_patients: ['kabir', 'rohan', 'prakash-uncle'],
        user_agent: navigator.userAgent.slice(0, 240),
      }),
    })

    if (!res.ok) {
      const msg = await res.text()
      return { ok: false, error: msg || `HTTP ${res.status}` }
    }

    const rows = await res.json()
    const row = Array.isArray(rows) ? rows[0] : rows
    const record: CastSubmission = {
      id: row?.id || crypto.randomUUID(),
      sessionId: row?.session_id || sessionId,
      submittedAt: row?.created_at || new Date().toISOString(),
      reviewerName: row?.reviewer_name || params.reviewerName || 'Co-Founder',
      note: row?.note || '',
      seriousDoctorId: row?.serious_doctor_id || params.seriousDoctorId,
      funnyDoctorId: row?.funny_doctor_id || params.funnyDoctorId,
      receptionistId: row?.receptionist_id || params.receptionistId,
    }

    // Also record final submit events for quick per-character totals
    void logSelectionEvent(
      'seriousDoctor',
      params.seriousDoctorId,
      findCharacterById(params.seriousDoctorId)?.name || params.seriousDoctorId,
      'submit',
    )
    void logSelectionEvent(
      'funnyDoctor',
      params.funnyDoctorId,
      findCharacterById(params.funnyDoctorId)?.name || params.funnyDoctorId,
      'submit',
    )
    void logSelectionEvent(
      'receptionist',
      params.receptionistId,
      findCharacterById(params.receptionistId)?.name || params.receptionistId,
      'submit',
    )

    return { ok: true, record }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' }
  }
}

/**
 * Fetches all permanent approvals & selection events via the passcode-protected RPC.
 */
export async function fetchAdminData(passcode: string): Promise<{
  ok: boolean
  unauthorized?: boolean
  approvals: CastSubmission[]
  events: CastSelectionEvent[]
  error?: string
}> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_cast_admin_data`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ p_passcode: passcode }),
    })

    if (!res.ok) {
      const txt = await res.text()
      const unauthorized = res.status === 401 || res.status === 403 || txt.includes('Invalid admin passcode')
      return {
        ok: false,
        unauthorized,
        approvals: [],
        events: [],
        error: unauthorized ? 'Incorrect passcode. Please try again.' : txt || `HTTP ${res.status}`,
      }
    }

    const data = await res.json()
    const rawApprovals = Array.isArray(data?.approvals) ? data.approvals : []
    const rawEvents = Array.isArray(data?.events) ? data.events : []

    const approvals: CastSubmission[] = rawApprovals.map((r: Record<string, unknown>) => ({
      id: String(r.id || ''),
      sessionId: String(r.session_id || ''),
      submittedAt: String(r.created_at || ''),
      reviewerName: String(r.reviewer_name || 'Co-Founder'),
      note: String(r.note || ''),
      seriousDoctorId: String(r.serious_doctor_id || ''),
      funnyDoctorId: String(r.funny_doctor_id || ''),
      receptionistId: String(r.receptionist_id || ''),
    }))

    const events: CastSelectionEvent[] = rawEvents.map((e: Record<string, unknown>) => ({
      id: String(e.id || ''),
      sessionId: String(e.session_id || ''),
      stepRole: String(e.step_role || ''),
      characterId: String(e.character_id || ''),
      characterName: String(e.character_name || ''),
      eventType: (e.event_type === 'preview' || e.event_type === 'submit' ? e.event_type : 'select'),
      createdAt: String(e.created_at || ''),
    }))

    return { ok: true, approvals, events }
  } catch (err) {
    return {
      ok: false,
      approvals: [],
      events: [],
      error: err instanceof Error ? err.message : 'Network error',
    }
  }
}

export function buildSummaryText(sub: CastSubmission): string {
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
  ]
    .filter(Boolean)
    .join('\n')
}
