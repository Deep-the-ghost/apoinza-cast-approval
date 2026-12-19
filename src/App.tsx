import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Database,
  Download,
  Eye,
  Lock,
  LogOut,
  Mic,
  RefreshCw,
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
  buildSummaryText,
  fetchAdminData,
  getSavedAdminPasscode,
  logSelectionEvent,
  saveAdminPasscode,
  submitApprovalToSupabase,
  type CastSelectionEvent,
  type CastSubmission,
} from './lib/storage'

type ViewMode = 'wizard' | 'submitted' | 'admin'

function getInitialView(): ViewMode {
  return (window.location.hash || '').startsWith('#/admin') ? 'admin' : 'wizard'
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
  const [view, setView] = useState<ViewMode>(() => getInitialView())
  const [stepIndex, setStepIndex] = useState(0)
  const [selections, setSelections] = useState<Record<CastRole, string>>({
    seriousDoctor: '',
    funnyDoctor: '',
    receptionist: '',
  })
  const [reviewerName, setReviewerName] = useState('')
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submittedRecord, setSubmittedRecord] = useState<CastSubmission | null>(null)
  const [previewChar, setPreviewChar] = useState<CastCharacter | null>(null)
  const [copied, setCopied] = useState(false)

  // Admin state
  const [adminPasscode, setAdminPasscode] = useState<string>(() => getSavedAdminPasscode())
  const [adminUnlocked, setAdminUnlocked] = useState<boolean>(false)
  const [passcodeInput, setPasscodeInput] = useState('')
  const [authError, setAuthError] = useState('')
  const [approvals, setApprovals] = useState<CastSubmission[]>([])
  const [events, setEvents] = useState<CastSelectionEvent[]>([])
  const [loadingAdmin, setLoadingAdmin] = useState(false)
  const [lastSyncedAt, setLastSyncedAt] = useState('')

  useEffect(() => {
    const onHashChange = () => setView(getInitialView())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const loadAdminFromSupabase = async (pass: string, isLoginAttempt = false) => {
    if (!pass) return
    setLoadingAdmin(true)
    setAuthError('')
    const res = await fetchAdminData(pass)
    setLoadingAdmin(false)

    if (!res.ok) {
      if (res.unauthorized) {
        setAdminUnlocked(false)
        saveAdminPasscode('')
        setAdminPasscode('')
        setAuthError(isLoginAttempt ? 'Incorrect passcode. Please try again.' : '')
      } else {
        setAuthError(res.error || 'Could not reach Supabase.')
      }
      return
    }

    setAdminUnlocked(true)
    setAdminPasscode(pass)
    saveAdminPasscode(pass)
    setApprovals(res.approvals)
    setEvents(res.events)
    setLastSyncedAt(
      new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    )
  }

  useEffect(() => {
    if (view === 'admin' && adminPasscode && !adminUnlocked) {
      void loadAdminFromSupabase(adminPasscode, false)
    }
  }, [view, adminPasscode, adminUnlocked])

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

  const handleSelectCharacter = (role: CastRole, char: CastCharacter) => {
    setSelections((prev) => ({ ...prev, [role]: char.id }))
    // Immediately record selection click in Supabase
    void logSelectionEvent(role, char.id, char.name, 'select')
  }

  const handlePreviewCharacter = (char: CastCharacter, role = 'patient') => {
    setPreviewChar(char)
    void logSelectionEvent(role, char.id, char.name, 'preview')
  }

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
    setSubmitError('')

    const res = await submitApprovalToSupabase({
      reviewerName,
      note,
      seriousDoctorId: selections.seriousDoctor,
      funnyDoctorId: selections.funnyDoctor,
      receptionistId: selections.receptionist,
    })

    setSubmitting(false)
    if (!res.ok || !res.record) {
      setSubmitError(res.error || 'Could not save approval. Please check your connection and try again.')
      return
    }

    setSubmittedRecord(res.record)
    setView('submitted')
    window.scrollTo({ top: 0, behavior: 'auto' })
  }

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2200)
  }

  const handleAdminUnlock = async (e: React.FormEvent) => {
    e.preventDefault()
    await loadAdminFromSupabase(passcodeInput.trim(), true)
    setPasscodeInput('')
  }

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify({ approvals, events }, null, 2)], { type: 'application/json' })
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

  const breakdownByStep = useMemo(() => {
    return SELECTION_STEPS.map((step) => {
      const rows = step.options.map((char) => {
        const finalVotes = approvals.filter((a) => {
          if (step.key === 'seriousDoctor') return a.seriousDoctorId === char.id
          if (step.key === 'funnyDoctor') return a.funnyDoctorId === char.id
          return a.receptionistId === char.id
        }).length
        const selectClicks = events.filter((e) => e.characterId === char.id && e.eventType === 'select').length
        const previewClicks = events.filter((e) => e.characterId === char.id && e.eventType === 'preview').length
        return { char, finalVotes, selectClicks, previewClicks }
      })
      const maxVotes = Math.max(1, ...rows.map((r) => r.finalVotes))
      const maxClicks = Math.max(1, ...rows.map((r) => r.selectClicks))
      return { step, rows, maxVotes, maxClicks }
    })
  }, [approvals, events])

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
                      onSelect={() => handleSelectCharacter(currentStep.key, char)}
                      onPreview={(c) => handlePreviewCharacter(c, currentStep.key)}
                    />
                  ))}
                </div>

                <p className="text-center text-xs text-slate-500">
                  Tip: Tap the <span className="font-semibold">eye icon</span> on any card to inspect the full portrait
                  up close.
                </p>
              </section>
            )}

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
                          <CharacterCard
                            character={char}
                            onPreview={(c) => handlePreviewCharacter(c, SELECTION_STEPS[idx].key)}
                            compact
                          />
                        </div>
                      ) : null,
                    )}
                  </div>
                </div>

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
                      <CharacterCard
                        key={p.id}
                        character={p}
                        onPreview={(c) => handlePreviewCharacter(c, 'femalePatient')}
                        compact
                      />
                    ))}
                  </div>

                  <p className="mb-2.5 text-xs font-semibold text-slate-500">Male Patients (3)</p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
                    {LOCKED_MALE_PATIENTS.map((p) => (
                      <CharacterCard
                        key={p.id}
                        character={p}
                        onPreview={(c) => handlePreviewCharacter(c, 'malePatient')}
                        compact
                      />
                    ))}
                  </div>
                </div>

                <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
                  <h2 className="text-base font-bold text-slate-900">Your Details (Optional)</h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Add your name or any quick feedback before submitting.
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
                  {submitError && (
                    <p className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
                      {submitError}
                    </p>
                  )}
                </div>
              </section>
            )}
          </>
        )}

        {/* ==================== SUBMITTED VIEW ==================== */}
        {view === 'submitted' && submittedRecord && (
          <section className="mx-auto max-w-3xl space-y-6 py-2 sm:py-4">
            {/* Unmistakable Top Banner */}
            <div className="animate-submit-pop flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3.5 text-center text-sm font-extrabold tracking-wide text-white shadow-md sm:text-base">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              Submitted successfully
            </div>

            <div className="animate-submit-pop rounded-3xl border border-emerald-200 bg-white p-7 text-center shadow-sm sm:p-10">
              <div className="relative mx-auto mb-5 flex h-24 w-24 items-center justify-center">
                <span className="animate-check-ring pointer-events-none absolute inset-0 rounded-full bg-emerald-400/35" />
                <span className="relative flex h-24 w-24 items-center justify-center rounded-full bg-emerald-50">
                  <svg viewBox="0 0 80 80" className="h-20 w-20" fill="none" aria-hidden="true">
                    <circle
                      cx="40"
                      cy="40"
                      r="36"
                      stroke="#059669"
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      className="animate-check-circle"
                    />
                    <path
                      d="M25 41.5L35.2 51.5L55.5 30"
                      stroke="#059669"
                      strokeWidth="5.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="animate-check-mark"
                    />
                  </svg>
                </span>
              </div>

              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-800 ring-1 ring-emerald-200">
                <Database className="h-3.5 w-3.5" />
                Confirmed &amp; Saved
              </div>

              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Submitted successfully
              </h1>
              <p className="mx-auto mt-2.5 max-w-lg text-sm leading-relaxed text-slate-600 sm:text-base">
                Thank you, <span className="font-semibold text-slate-900">{submittedRecord.reviewerName}</span>. Your
                approved Apoinza cast has been saved permanently for Deep.{' '}
                <span className="font-semibold text-emerald-800">You can safely close this page now.</span>
              </p>

              <p className="mt-3 text-xs text-slate-400">
                Submitted{' '}
                {new Date(submittedRecord.submittedAt).toLocaleString('en-IN', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {[
                { label: 'Serious Doctor', id: submittedRecord.seriousDoctorId },
                { label: 'Funny Doctor', id: submittedRecord.funnyDoctorId },
                { label: 'Receptionist', id: submittedRecord.receptionistId },
              ].map((pick, idx) => {
                const c = findCharacterById(pick.id)
                if (!c) return null
                return (
                  <div
                    key={pick.label}
                    style={{ animationDelay: `${0.18 + idx * 0.1}s` }}
                    className="animate-fade-up rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs"
                  >
                    <p className="mb-2 px-1 text-[11px] font-bold uppercase tracking-wider text-teal-800">
                      {pick.label}
                    </p>
                    <CharacterCard character={c} onPreview={setPreviewChar} compact />
                  </div>
                )
              })}
            </div>

            <div className="animate-fade-up flex flex-wrap items-center justify-center gap-3" style={{ animationDelay: '0.5s' }}>
              <button
                type="button"
                onClick={() => handleCopy(buildSummaryText(submittedRecord))}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
              >
                {copied ? <ClipboardCheck className="h-4 w-4 text-teal-700" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied Summary' : 'Copy Summary'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStepIndex(0)
                  goWizard()
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
              >
                Change / Pick Again
              </button>
            </div>
          </section>
        )}

        {/* ==================== ADMIN VIEW ==================== */}
        {view === 'admin' && !adminUnlocked && (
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
                Enter your passcode to load live approvals and click tracking from Supabase.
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
                disabled={loadingAdmin}
                className="mt-5 w-full rounded-xl bg-teal-700 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
              >
                {loadingAdmin ? 'Verifying…' : 'Unlock Admin Dashboard'}
              </button>
            </form>
          </section>
        )}

        {view === 'admin' && adminUnlocked && (
          <section className="space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Approval Dashboard</h1>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                  <Database className="h-3.5 w-3.5 text-teal-700" />
                  Connected to Supabase · {approvals.length} approvals · {events.length} tracked clicks
                  {lastSyncedAt ? ` · Updated ${lastSyncedAt}` : ''}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void loadAdminFromSupabase(adminPasscode, false)}
                  disabled={loadingAdmin}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingAdmin ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
                {(approvals.length > 0 || events.length > 0) && (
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
                    saveAdminPasscode('')
                    setAdminPasscode('')
                    setAdminUnlocked(false)
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 shadow-xs transition hover:bg-rose-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Lock
                </button>
              </div>
            </div>

            {/* Latest Approval Highlight */}
            {approvals.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <p className="text-base font-bold text-slate-800">No final submissions yet</p>
                <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
                  Once the co-founder clicks Submit, his permanent approval appears here. Even before he submits, his
                  clicks are tracked below.
                </p>
              </div>
            ) : (
              (() => {
                const latest = approvals[0]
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
                        {latest.note && <p className="mt-1 text-sm text-slate-600">&ldquo;{latest.note}&rdquo;</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(buildSummaryText(latest))}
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
              })()
            )}

            {/* Per-Character Vote & Click Breakdown */}
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
              <div className="mb-4 flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-teal-700" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800">
                  Votes &amp; Click Tracking by Character
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                {breakdownByStep.map(({ step, rows, maxVotes, maxClicks }) => (
                  <div key={step.key} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                    <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-600">
                      {step.shortTitle}
                    </h3>
                    <div className="space-y-3">
                      {rows.map(({ char, finalVotes, selectClicks, previewClicks }) => (
                        <div key={char.id}>
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-900">{char.name}</span>
                            <span className="tabular-nums text-slate-500">
                              <strong className="text-teal-800">{finalVotes}</strong> vote{finalVotes === 1 ? '' : 's'} ·{' '}
                              {selectClicks} tap{selectClicks === 1 ? '' : 's'} · {previewClicks} zoom
                            </span>
                          </div>
                          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              className="h-full rounded-full bg-teal-700 transition-all"
                              style={{
                                width: `${
                                  finalVotes > 0
                                    ? Math.round((finalVotes / maxVotes) * 100)
                                    : selectClicks > 0
                                      ? Math.round((selectClicks / maxClicks) * 45)
                                      : 0
                                }%`,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Submission History */}
            {approvals.length > 0 && (
              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
                <div className="border-b border-slate-100 px-5 py-3.5">
                  <h3 className="text-sm font-bold text-slate-900">Submission History ({approvals.length})</h3>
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
                      {approvals.map((sub) => (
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
            )}

            {/* Live Click Activity Feed */}
            {events.length > 0 && (
              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
                <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-3.5">
                  <Activity className="h-4 w-4 text-teal-700" />
                  <h3 className="text-sm font-bold text-slate-900">Recent Click Activity ({events.length})</h3>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {events.slice(0, 40).map((ev) => (
                    <div key={ev.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className={[
                            'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                            ev.eventType === 'submit'
                              ? 'bg-emerald-50 text-emerald-800'
                              : ev.eventType === 'select'
                                ? 'bg-teal-50 text-teal-800'
                                : 'bg-slate-100 text-slate-600',
                          ].join(' ')}
                        >
                          {ev.eventType}
                        </span>
                        <span className="font-semibold text-slate-900">{ev.characterName}</span>
                        <span className="hidden text-slate-400 sm:inline">({ev.stepRole})</span>
                      </div>
                      <span className="whitespace-nowrap text-slate-400">
                        {new Date(ev.createdAt).toLocaleString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                          day: '2-digit',
                          month: 'short',
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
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
                : 'Ready to save the final cast'}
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
                {submitting ? 'Saving…' : 'Submit Approval'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Submitting Overlay */}
      {submitting && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
        >
          <div className="animate-submit-pop flex w-full max-w-xs flex-col items-center rounded-3xl bg-white p-7 text-center shadow-2xl">
            <RefreshCw className="h-9 w-9 animate-spin text-teal-700" />
            <p className="mt-4 text-base font-extrabold text-slate-900">Submitting Approval…</p>
            <p className="mt-1 text-xs text-slate-500">Saving your approved cast securely.</p>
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
