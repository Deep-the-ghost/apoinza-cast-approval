import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  Eye,
  Lock,
  LogOut,
  Mic,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import {
  findCharacterById,
  LOCKED_FEMALE_PATIENTS,
  LOCKED_MALE_PATIENTS,
  SELECTION_STEPS,
  type CastCharacter,
  type CastRole,
} from './data/cast'
import {
  ADMIN_PASSCODE_HASH,
  buildSummaryText,
  decodeReceipt,
  encodeReceipt,
  fetchCloudSubmissions,
  isAdminUnlocked,
  publishSubmissionToCloud,
  saveLocalSubmission,
  setAdminUnlocked,
  sha256Hex,
  type CastSubmission,
} from './lib/storage'

type ViewMode = 'wizard' | 'submitted' | 'admin'

function getInitialRoute(): { view: ViewMode; receipt?: CastSubmission } {
  const hash = window.location.hash || ''
  if (hash.startsWith('#/admin')) {
    return { view: 'admin' }
  }
  const receiptMatch = hash.match(/receipt=([A-Za-z0-9\-_]+)/)
  if (receiptMatch) {
    const decoded = decodeReceipt(receiptMatch[1])
    if (decoded) return { view: 'submitted', receipt: decoded }
  }
  return { view: 'wizard' }
}

function CharacterCard({
  character,
  selected,
  onSelect,
  onPreview,
  compact = false,
}: {
  character: CastCharacter
  selected?: boolean
  onSelect?: () => void
  onPreview: (char: CastCharacter) => void
  compact?: boolean
}) {
  const interactive = Boolean(onSelect)

  return (
    <div
      role={interactive ? 'radio' : undefined}
      aria-checked={interactive ? selected : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (interactive && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault()
          onSelect?.()
        }
      }}
      className={[
        'group relative flex flex-col overflow-hidden rounded-2xl bg-white transition-all duration-200',
        interactive ? 'cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700' : '',
        selected ? 'card-selected -translate-y-0.5' : 'card-idle hover:-translate-y-0.5',
      ].join(' ')}
    >
      <div className={`relative w-full overflow-hidden bg-slate-100 ${compact ? 'aspect-[4/5]' : 'aspect-[3/4]'}`}>
        <img
          src={character.image}
          alt={character.name}
          loading="lazy"
          className={[
            'h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]',
            character.aspect === 'landscape' ? 'object-center' : 'object-top',
          ].join(' ')}
        />

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/55 via-slate-950/15 to-transparent" />

        {selected && (
          <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-teal-700 px-3 py-1 text-xs font-semibold text-white shadow-md">
            <Check className="h-3.5 w-3.5 stroke-[2.75]" />
            Selected
          </div>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onPreview(character)
          }}
          aria-label={`View full portrait of ${character.name}`}
          className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-sm backdrop-blur-sm transition hover:bg-white active:scale-95"
        >
          <Eye className="h-4 w-4" />
        </button>

        <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2 text-white">
          <div>
            <p className="text-lg font-bold leading-tight tracking-tight drop-shadow-sm">{character.name}</p>
            <p className="text-xs font-medium text-white/90">
              {character.roleLabel} · {character.age}
            </p>
          </div>
        </div>
      </div>

      <div className={`flex flex-1 flex-col ${compact ? 'p-3' : 'p-4'}`}>
        <p className={`${compact ? 'text-xs' : 'text-sm'} leading-relaxed text-slate-600`}>{character.tagline}</p>

        {!compact && (
          <>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {character.traits.map((trait) => (
                <span
                  key={trait}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                >
                  {trait}
                </span>
              ))}
            </div>

            <div className="mt-3 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-xs text-slate-500">
              <Mic className="h-3.5 w-3.5 shrink-0 text-teal-700" />
              <span className="truncate">{character.voiceTone}</span>
            </div>

            <div className="mt-3">
              <div
                className={[
                  'flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-semibold transition',
                  selected
                    ? 'bg-teal-700 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-800 group-hover:border-teal-600/40 group-hover:bg-teal-50 group-hover:text-teal-800',
                ].join(' ')}
              >
                {selected ? (
                  <>
                    <Check className="h-4 w-4 stroke-[2.5]" />
                    Chosen for Cast
                  </>
                ) : (
                  'Tap to Select'
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default function App() {
  const initial = useMemo(() => getInitialRoute(), [])
  const [view, setView] = useState<ViewMode>(initial.view)
  const [stepIndex, setStepIndex] = useState(0) // 0=serious, 1=funny, 2=receptionist, 3=review
  const [selections, setSelections] = useState<Record<CastRole, string>>({
    seriousDoctor: '',
    funnyDoctor: '',
    receptionist: '',
  })
  const [reviewerName, setReviewerName] = useState('')
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submittedRecord, setSubmittedRecord] = useState<CastSubmission | null>(initial.receipt || null)
  const [cloudSynced, setCloudSynced] = useState<boolean | null>(null)
  const [previewChar, setPreviewChar] = useState<CastCharacter | null>(null)
  const [copied, setCopied] = useState(false)

  // Admin state
  const [adminAuth, setAdminAuth] = useState<boolean>(() => isAdminUnlocked())
  const [passcodeInput, setPasscodeInput] = useState('')
  const [authError, setAuthError] = useState('')
  const [submissions, setSubmissions] = useState<CastSubmission[]>([])
  const [loadingAdmin, setLoadingAdmin] = useState(false)
  const [adminCloudOk, setAdminCloudOk] = useState<boolean | null>(null)
  const [importInput, setImportInput] = useState('')
  const [importMessage, setImportMessage] = useState('')
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('')

  useEffect(() => {
    const onHashChange = () => {
      const route = getInitialRoute()
      setView(route.view)
      if (route.receipt) setSubmittedRecord(route.receipt)
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const loadAdminData = async () => {
    setLoadingAdmin(true)
    const { items, cloudOk } = await fetchCloudSubmissions()
    setSubmissions(items)
    setAdminCloudOk(cloudOk)
    setLastSyncedAt(
      new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    )
    setLoadingAdmin(false)
  }

  useEffect(() => {
    if (view === 'admin' && adminAuth) {
      loadAdminData()
    }
  }, [view, adminAuth])

  const goAdmin = () => {
    window.location.hash = '#/admin'
    setView('admin')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const goWizard = () => {
    window.location.hash = ''
    setView('wizard')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const currentStep = stepIndex < 3 ? SELECTION_STEPS[stepIndex] : null
  const canProceed = currentStep ? Boolean(selections[currentStep.key]) : true
  const progressPct = ((stepIndex + 1) / 4) * 100

  const handleNext = () => {
    if (stepIndex < 3 && canProceed) {
      setStepIndex((s) => s + 1)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const handleBack = () => {
    if (stepIndex > 0) {
      setStepIndex((s) => s - 1)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const handleSubmit = async () => {
    if (!selections.seriousDoctor || !selections.funnyDoctor || !selections.receptionist) return
    setSubmitting(true)
    const record: CastSubmission = {
      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      submittedAt: new Date().toISOString(),
      reviewerName: reviewerName.trim() || 'Co-Founder',
      note: note.trim(),
      seriousDoctorId: selections.seriousDoctor,
      funnyDoctorId: selections.funnyDoctor,
      receptionistId: selections.receptionist,
      source: 'local',
    }

    saveLocalSubmission(record)
    const ok = await publishSubmissionToCloud(record)
    setCloudSynced(ok)
    setSubmittedRecord(record)
    const token = encodeReceipt(record)
    window.location.hash = `#receipt=${token}`
    setView('submitted')
    setSubmitting(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const receiptUrl = useMemo(() => {
    if (!submittedRecord) return ''
    const base = window.location.href.split('#')[0]
    return `${base}#receipt=${encodeReceipt(submittedRecord)}`
  }, [submittedRecord])

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2200)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
      setCopied(true)
      setTimeout(() => setCopied(false), 2200)
    }
  }

  const handleAdminUnlock = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthError('')
    const hash = await sha256Hex(passcodeInput.trim())
    if (hash === ADMIN_PASSCODE_HASH) {
      setAdminUnlocked(true)
      setAdminAuth(true)
      setPasscodeInput('')
    } else {
      setAuthError('Incorrect passcode. Please try again.')
    }
  }

  const handleImportReceipt = () => {
    setImportMessage('')
    const decoded = decodeReceipt(importInput)
    if (!decoded) {
      setImportMessage('Invalid receipt link or code.')
      return
    }
    saveLocalSubmission(decoded)
    setImportInput('')
    setImportMessage(`Imported approval from ${decoded.reviewerName}.`)
    loadAdminData()
  }

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(submissions, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `apoinza-cast-approvals-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const selectedLeads = useMemo(
    () => [
      findCharacterById(selections.seriousDoctor),
      findCharacterById(selections.funnyDoctor),
      findCharacterById(selections.receptionist),
    ],
    [selections],
  )

  return (
    <div className="min-h-screen bg-[#F6F5F1] text-slate-900">
      {/* Top Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-[#F6F5F1]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={goWizard}
            className="flex items-center gap-2.5 text-left transition hover:opacity-80"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-sm font-extrabold text-white shadow-sm">
              A
            </span>
            <div>
              <p className="text-sm font-extrabold leading-tight tracking-tight text-slate-900">Apoinza</p>
              <p className="text-[11px] font-medium text-slate-500">Ad Cast Approval</p>
            </div>
          </button>

          <div className="flex items-center gap-2">
            {view === 'wizard' && (
              <span className="hidden rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600 sm:inline-flex">
                Step {stepIndex + 1} of 4
              </span>
            )}
            <button
              type="button"
              onClick={view === 'admin' ? goWizard : goAdmin}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-teal-600/40 hover:text-teal-800"
            >
              {view === 'admin' ? (
                <>
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Picker
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3.5 w-3.5 text-teal-700" />
                  Admin
                </>
              )}
            </button>
          </div>
        </div>

        {view === 'wizard' && (
          <div className="h-1 w-full bg-slate-200/70">
            <div
              className="h-full bg-teal-700 transition-all duration-300 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className={`mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8 ${view === 'wizard' ? 'pb-32' : 'pb-16'}`}>
        {/* ==================== WIZARD VIEW ==================== */}
        {view === 'wizard' && (
          <>
            {/* Compact Step Pills */}
            <nav aria-label="Approval steps" className="mb-6 flex items-center gap-2 overflow-x-auto pb-1">
              {['Serious Dr', 'Funny Dr', 'Receptionist', 'Review'].map((label, idx) => {
                const done =
                  idx === 0
                    ? Boolean(selections.seriousDoctor)
                    : idx === 1
                      ? Boolean(selections.funnyDoctor)
                      : idx === 2
                        ? Boolean(selections.receptionist)
                        : false
                const active = idx === stepIndex
                const unlocked =
                  idx === 0 ||
                  (idx === 1 && Boolean(selections.seriousDoctor)) ||
                  (idx === 2 && Boolean(selections.seriousDoctor && selections.funnyDoctor)) ||
                  (idx === 3 &&
                    Boolean(selections.seriousDoctor && selections.funnyDoctor && selections.receptionist))

                return (
                  <button
                    key={label}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => unlocked && setStepIndex(idx)}
                    className={[
                      'inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
                      active
                        ? 'bg-slate-900 text-white shadow-sm'
                        : done
                          ? 'bg-teal-50 text-teal-800 ring-1 ring-teal-200'
                          : unlocked
                            ? 'bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-900'
                            : 'cursor-not-allowed bg-slate-100 text-slate-400',
                    ].join(' ')}
                  >
                    {done && !active ? (
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                    ) : (
                      <span className="tabular-nums">{idx + 1}.</span>
                    )}
                    {label}
                  </button>
                )
              })}
            </nav>

            {/* Step 1-3: Pick 1 of 3 */}
            {currentStep && (
              <section key={currentStep.key} className="space-y-6">
                <div className="max-w-2xl">
                  <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-teal-800 ring-1 ring-slate-200">
                    <Sparkles className="h-3.5 w-3.5 text-teal-700" />
                    Step {currentStep.stepNumber} of 3 · Pick 1 lead character
                  </div>
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                    {currentStep.title}
                  </h1>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 sm:text-base">
                    {currentStep.subtitle}
                  </p>
                </div>

                <div
                  role="radiogroup"
                  aria-label={currentStep.title}
                  className="grid grid-cols-1 gap-5 sm:grid-cols-3"
                >
                  {currentStep.options.map((char) => (
                    <CharacterCard
                      key={char.id}
                      character={char}
                      selected={selections[currentStep.key] === char.id}
                      onSelect={() => setSelections((prev) => ({ ...prev, [currentStep.key]: char.id }))}
                      onPreview={setPreviewChar}
                    />
                  ))}
                </div>

                <p className="text-center text-xs text-slate-500">
                  Tip: Tap the <span className="font-semibold">eye icon</span> on any card to inspect the full portrait
                  up close.
                </p>
              </section>
            )}

            {/* Step 4: Review & Submit */}
            {stepIndex === 3 && (
              <section className="space-y-8">
                <div className="max-w-2xl">
                  <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 ring-1 ring-teal-200">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Step 4 of 4 · Review Final Cast
                  </div>
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                    Confirm Your Apoinza Ad Cast
                  </h1>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 sm:text-base">
                    Review your 3 chosen leads below along with our 6 locked-in recurring patients (3 female + 3 male).
                  </p>
                </div>

                {/* Selected 3 Leads */}
                <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-sm font-bold uppercase tracking-wider text-teal-800">
                      Your 3 Chosen Lead Characters
                    </h2>
                    <button
                      type="button"
                      onClick={() => setStepIndex(0)}
                      className="text-xs font-semibold text-slate-500 underline-offset-2 hover:text-teal-800 hover:underline"
                    >
                      Change picks
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    {selectedLeads.map((char, idx) =>
                      char ? (
                        <div
                          key={char.id}
                          className="relative overflow-hidden rounded-2xl border border-teal-200 bg-teal-50/30 p-2"
                        >
                          <div className="mb-2 flex items-center justify-between px-1">
                            <span className="text-[11px] font-bold uppercase tracking-wide text-teal-800">
                              {['Serious Doctor', 'Funny Doctor', 'Receptionist'][idx]}
                            </span>
                            <button
                              type="button"
                              onClick={() => setStepIndex(idx)}
                              className="text-[11px] font-semibold text-slate-500 hover:text-teal-800"
                            >
                              Edit
                            </button>
                          </div>
                          <CharacterCard character={char} onPreview={setPreviewChar} compact />
                        </div>
                      ) : null,
                    )}
                  </div>
                </div>

                {/* Locked-in 6 Patients */}
                <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
                  <div className="mb-4 flex items-center gap-2">
                    <Users className="h-4 w-4 text-teal-700" />
                    <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                      Locked-In Recurring Patients (6 Total)
                    </h2>
                  </div>

                  <p className="mb-2.5 text-xs font-semibold text-slate-500">Female Patients (3)</p>
                  <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
                    {LOCKED_FEMALE_PATIENTS.map((p) => (
                      <CharacterCard key={p.id} character={p} onPreview={setPreviewChar} compact />
                    ))}
                  </div>

                  <p className="mb-2.5 text-xs font-semibold text-slate-500">Male Patients (3)</p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
                    {LOCKED_MALE_PATIENTS.map((p) => (
                      <CharacterCard key={p.id} character={p} onPreview={setPreviewChar} compact />
                    ))}
                  </div>
                </div>

                {/* Optional Reviewer Info */}
                <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
                  <h2 className="text-base font-bold text-slate-900">Your Details (Optional)</h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Add your name or any quick note for Deep before submitting.
                  </p>
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="reviewerName" className="mb-1.5 block text-xs font-semibold text-slate-700">
                        Your Name
                      </label>
                      <input
                        id="reviewerName"
                        type="text"
                        value={reviewerName}
                        onChange={(e) => setReviewerName(e.target.value)}
                        placeholder="e.g., Co-Founder Name"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/15"
                      />
                    </div>
                    <div>
                      <label htmlFor="reviewerNote" className="mb-1.5 block text-xs font-semibold text-slate-700">
                        Feedback / Notes
                      </label>
                      <input
                        id="reviewerNote"
                        type="text"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="e.g., Love Dr Rajesh + Meera combo"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/15"
                      />
                    </div>
                  </div>
                </div>
              </section>
            )}
          </>
        )}

        {/* ==================== SUBMITTED / RECEIPT VIEW ==================== */}
        {view === 'submitted' && submittedRecord && (
          <section className="mx-auto max-w-3xl space-y-6">
            <div className="rounded-3xl border border-teal-200 bg-white p-6 text-center shadow-xs sm:p-8">
              <div className="mx-auto mb-3 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 ring-1 ring-teal-200">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Cast Approval Submitted
              </h1>
              <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
                Thank you, <span className="font-semibold text-slate-900">{submittedRecord.reviewerName}</span>. Your
                approved Apoinza lead characters have been recorded for the team.
              </p>

              {cloudSynced === true && (
                <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200">
                  <Check className="h-3.5 w-3.5" />
                  Synced live to Admin Dashboard
                </div>
              )}
              {cloudSynced === false && (
                <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                  Saved locally — please send the WhatsApp/receipt link below to Deep
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {[
                { label: 'Serious Doctor', id: submittedRecord.seriousDoctorId },
                { label: 'Funny Doctor', id: submittedRecord.funnyDoctorId },
                { label: 'Receptionist', id: submittedRecord.receptionistId },
              ].map((pick) => {
                const c = findCharacterById(pick.id)
                if (!c) return null
                return (
                  <div key={pick.label} className="rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs">
                    <p className="mb-2 px-1 text-[11px] font-bold uppercase tracking-wider text-teal-800">
                      {pick.label}
                    </p>
                    <CharacterCard character={c} onPreview={setPreviewChar} compact />
                  </div>
                )
              })}
            </div>

            <div className="flex flex-col gap-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
              <div className="text-left">
                <p className="text-sm font-bold text-slate-900">Share Backup Receipt</p>
                <p className="text-xs text-slate-500">Permanent link with your exact picks + timestamp.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(receiptUrl)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 sm:flex-none"
                >
                  {copied ? <ClipboardCheck className="h-4 w-4 text-teal-700" /> : <Copy className="h-4 w-4" />}
                  {copied ? 'Copied Link' : 'Copy Link'}
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(buildSummaryText(submittedRecord, receiptUrl))}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 sm:flex-none"
                >
                  <Share2 className="h-4 w-4" />
                  Share on WhatsApp
                </a>
              </div>
            </div>

            <div className="text-center">
              <button
                type="button"
                onClick={() => {
                  setStepIndex(0)
                  goWizard()
                }}
                className="text-xs font-semibold text-slate-500 underline-offset-2 hover:text-teal-800 hover:underline"
              >
                Start a new selection
              </button>
            </div>
          </section>
        )}

        {/* ==================== ADMIN VIEW ==================== */}
        {view === 'admin' && !adminAuth && (
          <section className="mx-auto max-w-md py-8">
            <form
              onSubmit={handleAdminUnlock}
              className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
            >
              <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-white">
                <Lock className="h-5 w-5" />
              </div>
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900">Admin Access</h1>
              <p className="mt-1 text-sm text-slate-500">
                Enter your admin passcode to view the co-founder&apos;s approved cast selections.
              </p>

              <div className="mt-5">
                <label htmlFor="adminPass" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Passcode
                </label>
                <input
                  id="adminPass"
                  type="password"
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="Enter passcode"
                  autoFocus
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/15"
                />
                {authError && <p className="mt-2 text-xs font-medium text-rose-600">{authError}</p>}
              </div>

              <button
                type="submit"
                className="mt-5 w-full rounded-xl bg-teal-700 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
              >
                Unlock Admin Dashboard
              </button>
            </form>
          </section>
        )}

        {view === 'admin' && adminAuth && (
          <section className="space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Approval Dashboard</h1>
                <p className="mt-0.5 text-xs text-slate-500">
                  {adminCloudOk === true ? 'Live cloud sync active' : adminCloudOk === false ? 'Offline / local mode' : 'Checking cloud…'}
                  {lastSyncedAt ? ` · Last checked ${lastSyncedAt}` : ''}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={loadAdminData}
                  disabled={loadingAdmin}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingAdmin ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
                {submissions.length > 0 && (
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-xs transition hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export JSON
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setAdminUnlocked(false)
                    setAdminAuth(false)
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 shadow-xs transition hover:bg-rose-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Lock
                </button>
              </div>
            </div>

            {submissions.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <p className="text-base font-bold text-slate-800">No submissions yet</p>
                <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
                  Once the co-founder picks his 3 characters and hits Submit, his approval will appear right here.
                </p>
              </div>
            ) : (
              <>
                {/* Latest Approval Highlight */}
                {(() => {
                  const latest = submissions[0]
                  const latestUrl = `${window.location.href.split('#')[0]}#receipt=${encodeReceipt(latest)}`
                  return (
                    <div className="rounded-3xl border border-teal-200 bg-white p-5 shadow-xs sm:p-6">
                      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-teal-800">
                            Latest Approved Cast
                          </span>
                          <h2 className="mt-1.5 text-lg font-extrabold text-slate-900">
                            {latest.reviewerName}{' '}
                            <span className="text-xs font-medium text-slate-500">
                              · {new Date(latest.submittedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                            </span>
                          </h2>
                          {latest.note && (
                            <p className="mt-1 text-sm text-slate-600">&ldquo;{latest.note}&rdquo;</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(buildSummaryText(latest, latestUrl))}
                          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-800"
                        >
                          {copied ? <ClipboardCheck className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                          {copied ? 'Copied Summary' : 'Copy Summary'}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        {[
                          { label: 'Serious Doctor', id: latest.seriousDoctorId },
                          { label: 'Funny Doctor', id: latest.funnyDoctorId },
                          { label: 'Receptionist', id: latest.receptionistId },
                        ].map((pick) => {
                          const c = findCharacterById(pick.id)
                          if (!c) return null
                          return (
                            <div key={pick.label} className="rounded-2xl border border-slate-200 bg-slate-50 p-2">
                              <p className="mb-1.5 px-1 text-[11px] font-bold uppercase tracking-wider text-teal-800">
                                {pick.label}
                              </p>
                              <CharacterCard character={c} onPreview={setPreviewChar} compact />
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                })()}

                {/* All Submissions Table */}
                <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
                  <div className="border-b border-slate-100 px-5 py-3.5">
                    <h3 className="text-sm font-bold text-slate-900">Submission History ({submissions.length})</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Reviewer</th>
                          <th className="px-4 py-3 font-semibold">Serious Dr</th>
                          <th className="px-4 py-3 font-semibold">Funny Dr</th>
                          <th className="px-4 py-3 font-semibold">Receptionist</th>
                          <th className="px-4 py-3 font-semibold">When</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {submissions.map((sub) => (
                          <tr key={sub.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-semibold text-slate-900">
                              {sub.reviewerName}
                              {sub.note && <p className="text-xs font-normal text-slate-500">{sub.note}</p>}
                            </td>
                            <td className="px-4 py-3 text-slate-700">
                              {findCharacterById(sub.seriousDoctorId)?.name || sub.seriousDoctorId}
                            </td>
                            <td className="px-4 py-3 text-slate-700">
                              {findCharacterById(sub.funnyDoctorId)?.name || sub.funnyDoctorId}
                            </td>
                            <td className="px-4 py-3 text-slate-700">
                              {findCharacterById(sub.receptionistId)?.name || sub.receptionistId}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                              {new Date(sub.submittedAt).toLocaleString('en-IN', {
                                dateStyle: 'short',
                                timeStyle: 'short',
                              })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {/* Permanent Receipt Importer */}
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-bold text-slate-900">Import Receipt Link (Permanent Backup)</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Paste any shared receipt link from WhatsApp to save it permanently inside this browser.
              </p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={importInput}
                  onChange={(e) => setImportInput(e.target.value)}
                  placeholder="https://...#receipt=..."
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-teal-600 focus:bg-white"
                />
                <button
                  type="button"
                  onClick={handleImportReceipt}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                >
                  Import
                </button>
              </div>
              {importMessage && <p className="mt-2 text-xs font-medium text-teal-700">{importMessage}</p>}
            </div>
          </section>
        )}
      </main>

      {/* Sticky Bottom Action Bar (Wizard Only) */}
      {view === 'wizard' && (
        <div className="safe-pb fixed inset-x-0 bottom-0 z-20 border-t border-slate-200/90 bg-white/95 px-4 pt-3 backdrop-blur-md">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleBack}
              disabled={stepIndex === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>

            <div className="hidden text-center text-xs font-medium text-slate-500 sm:block">
              {currentStep
                ? selections[currentStep.key]
                  ? `Selected: ${findCharacterById(selections[currentStep.key])?.name}`
                  : `Select 1 ${currentStep.shortTitle.toLowerCase()} to continue`
                : 'Ready to lock in the final cast'}
            </div>

            {stepIndex < 3 ? (
              <button
                type="button"
                onClick={handleNext}
                disabled={!canProceed}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300 sm:flex-none"
              >
                {stepIndex === 2 ? 'Review Final Cast' : 'Next'}
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-60 sm:flex-none"
              >
                <CheckCircle2 className="h-4 w-4" />
                {submitting ? 'Submitting…' : 'Submit Approval'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Full Portrait Lightbox */}
      {previewChar && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewChar.name}
          onClick={() => setPreviewChar(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setPreviewChar(null)}
              aria-label="Close preview"
              className="absolute right-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-950/65 text-white transition hover:bg-slate-950"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="max-h-[68vh] w-full overflow-hidden bg-slate-900">
              <img
                src={previewChar.image}
                alt={previewChar.name}
                className="h-full max-h-[68vh] w-full object-contain"
              />
            </div>
            <div className="p-4">
              <h3 className="text-lg font-extrabold text-slate-900">
                {previewChar.name}{' '}
                <span className="text-sm font-medium text-slate-500">· {previewChar.age}</span>
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{previewChar.lookNotes}</p>
              <div className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-teal-800">
                <Mic className="h-3.5 w-3.5" />
                Voice: {previewChar.voice} — {previewChar.voiceTone}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
