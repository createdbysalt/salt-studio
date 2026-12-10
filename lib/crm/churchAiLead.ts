/**
 * Church AI quiz (/quiz/church-ai) → HubSpot contact properties.
 *
 * Pure: no network, no env. The source of truth for questions, points and
 * routing is `~/Salt Studio/AI Implementation/01 Strategy/12-lead-funnel-and-scoring.md`
 * and section 2 of `04 Landing Page/01-copy-draft.md`.
 *
 * The /quiz/[slug] engine stores the selected option's `_key`; callers pass the
 * visitor-facing option LABEL here (see answerLabel in lib/quiz/dynamic.ts),
 * so this module doesn't depend on Sanity-generated keys. Labels are matched
 * loosely (lowercase, keywords) so small copy edits in the Studio don't break
 * the mapping.
 *
 * Hard rule: only quiz answers, contact details and attribution go to HubSpot.
 * Never giving records, counseling notes, prayer requests or anything about minors.
 */

export const CHURCH_AI_QUIZ_SLUG = 'church-ai'

/** Question keys the Sanity `quiz` document must use for the church-ai quiz. */
export const CHURCH_AI_QUESTION_KEYS = {
  role: 'role',
  attendance: 'attendance',
  paidStaff: 'paidStaff',
  timeDrain: 'timeDrain',
  timeline: 'timeline',
  budget: 'budget',
} as const

export type ChurchRole = 'Lead or executive pastor' | 'Staff or admin' | 'Volunteer'
export type Attendance = 'Under 75' | '75 to 150' | '150 to 500' | '500+'
export type PaidStaff = '0' | '1' | '2 to 8' | '9+'
export type TimeDrain =
  | 'Communications'
  | 'Guest follow-up'
  | 'Volunteers'
  | 'Sermon to the week'
  | 'Admin and events'
  | 'Just curious'
export type StartTimeline = 'Before Easter or 30 days' | 'This quarter' | 'Just exploring'
export type BudgetFit = 'Can approve' | 'Board approval' | 'Not right now'
export type QuizBand = 'Hot' | 'Warm' | 'Cold'

export type ChurchAiContactInput = {
  email: string
  firstName?: string
  churchName?: string
  mobile?: string
  smsOptIn?: boolean
}

export type ChurchAiAttribution = {
  utmSource?: string
  utmMedium?: string
  utmCampaign?: string
  landingPath?: string
}

const norm = (s: string | undefined) => (s ?? '').toLowerCase()

export function mapRole(label?: string): ChurchRole | undefined {
  const s = norm(label)
  if (!s) return undefined
  if (s.includes('volunteer')) return 'Volunteer'
  if (s.includes('pastor')) return 'Lead or executive pastor'
  if (s.includes('staff') || s.includes('admin')) return 'Staff or admin'
  return undefined
}

export function mapAttendance(label?: string): Attendance | undefined {
  const s = norm(label)
  if (!s) return undefined
  if (s.includes('under 75')) return 'Under 75'
  if (s.includes('more than 500') || s.includes('500+')) return '500+'
  if (s.includes('150') && s.includes('500')) return '150 to 500'
  if (s.includes('75') && s.includes('150')) return '75 to 150'
  return undefined
}

export function mapPaidStaff(label?: string): PaidStaff | undefined {
  const s = norm(label).trim()
  if (!s) return undefined
  if (s.includes('none') || s === '0') return '0'
  if (s.includes('9')) return '9+'
  if (s.includes('2') && s.includes('8')) return '2 to 8'
  if (s === '1') return '1'
  return undefined
}

export function mapTimeDrain(label?: string): TimeDrain | undefined {
  const s = norm(label)
  if (!s) return undefined
  if (s.includes('curious')) return 'Just curious'
  if (s.includes('communication')) return 'Communications'
  if (s.includes('guest')) return 'Guest follow-up'
  if (s.includes('volunteer')) return 'Volunteers'
  if (s.includes('sermon') || s.includes('sunday')) return 'Sermon to the week'
  if (s.includes('admin') || s.includes('event')) return 'Admin and events'
  return undefined
}

export function mapTimeline(label?: string): StartTimeline | undefined {
  const s = norm(label)
  if (!s) return undefined
  if (s.includes('easter') || s.includes('30 days')) return 'Before Easter or 30 days'
  if (s.includes('quarter')) return 'This quarter'
  if (s.includes('exploring')) return 'Just exploring'
  return undefined
}

export function mapBudget(label?: string): BudgetFit | undefined {
  const s = norm(label)
  if (!s) return undefined
  if (s.includes('not right now')) return 'Not right now'
  if (s.includes('board')) return 'Board approval'
  if (s.includes('approve')) return 'Can approve'
  return undefined
}

/** Score bands from 12-lead-funnel-and-scoring.md section 3. */
export function bandForScore(score: number): QuizBand {
  if (score >= 70) return 'Hot'
  if (score >= 45) return 'Warm'
  return 'Cold'
}

/**
 * HubSpot Free allows about 10 custom properties, so the account has exactly
 * these (decided 2026-12-09: stay on Free). paid_staff, quiz_band, the three
 * flags, the UTMs and landing_page are computed but not sent: the flags come
 * from the answers (see CHURCH_AI_LISTS) and the UTMs stay in Sanity.
 * On an upgrade to Starter, add names here and in scripts/hubspot-church-ai-setup.mjs.
 */
export const HUBSPOT_CUSTOM_PROPERTIES = [
  'church_name',
  'church_role',
  'weekly_attendance',
  'top_time_drain',
  'start_timeline',
  'budget_fit',
  'quiz_score',
  'sms_opt_in',
  'sms_opt_in_date',
  'quiz_completed_at',
] as const

/** HubSpot's built-in contact properties we fill (free on every plan). */
const HUBSPOT_STANDARD_PROPERTIES = ['email', 'firstname', 'phone'] as const

const HUBSPOT_PROPERTIES = new Set<string>([
  ...HUBSPOT_CUSTOM_PROPERTIES,
  ...HUBSPOT_STANDARD_PROPERTIES,
])

export type ChurchAiLead = {
  email: string
  band: QuizBand
  score: number
  role?: ChurchRole
  budget?: BudgetFit
  flags: {volunteer: boolean; boardApproval: boolean; partnerTier: boolean}
  /** A deal is opened for Hot leads that can actually buy (not volunteers, not "Not right now"). */
  createDeal: boolean
  /** HubSpot contact properties, all as strings (HubSpot's wire format). */
  properties: Record<string, string>
}

export function buildChurchAiLead(args: {
  contact: ChurchAiContactInput
  /** Question key → option label. */
  answerLabels: Record<string, string>
  score: number
  attribution?: ChurchAiAttribution
  completedAt: Date
}): ChurchAiLead {
  const {contact, answerLabels: a, attribution, completedAt} = args
  const k = CHURCH_AI_QUESTION_KEYS
  const score = Math.max(0, Math.min(100, Math.round(args.score)))
  const band = bandForScore(score)

  const role = mapRole(a[k.role])
  const attendance = mapAttendance(a[k.attendance])
  const paidStaff = mapPaidStaff(a[k.paidStaff])
  const timeDrain = mapTimeDrain(a[k.timeDrain])
  const timeline = mapTimeline(a[k.timeline])
  const budget = mapBudget(a[k.budget])

  const flags = {
    volunteer: role === 'Volunteer',
    boardApproval: budget === 'Board approval',
    partnerTier: attendance === '500+',
  }

  const smsOptIn = contact.smsOptIn === true && Boolean(contact.mobile)
  const iso = completedAt.toISOString()

  const properties: Record<string, string> = {
    email: contact.email,
    quiz_score: String(score),
    quiz_band: band,
    flag_volunteer: String(flags.volunteer),
    flag_board_approval: String(flags.boardApproval),
    flag_partner_tier: String(flags.partnerTier),
    sms_opt_in: String(smsOptIn),
    quiz_completed_at: iso,
  }
  // Only record the opt-in date when they actually ticked the box. A later
  // submission without the tick sets sms_opt_in false but keeps the old date
  // as the record of when consent was given.
  if (smsOptIn) properties.sms_opt_in_date = iso

  const optional: Record<string, string | undefined> = {
    firstname: contact.firstName?.trim(),
    phone: contact.mobile?.trim(),
    church_name: contact.churchName?.trim(),
    church_role: role,
    weekly_attendance: attendance,
    paid_staff: paidStaff,
    top_time_drain: timeDrain,
    start_timeline: timeline,
    budget_fit: budget,
    utm_source: attribution?.utmSource,
    utm_medium: attribution?.utmMedium,
    utm_campaign: attribution?.utmCampaign,
    landing_page: attribution?.landingPath,
  }
  for (const [key, value] of Object.entries(optional)) {
    if (value) properties[key] = value.slice(0, 200)
  }
  // HubSpot rejects writes to properties that don't exist, so only send what
  // the account has. Everything else stays in the Sanity record.
  for (const key of Object.keys(properties)) {
    if (!HUBSPOT_PROPERTIES.has(key)) delete properties[key]
  }

  return {
    email: contact.email,
    band,
    score,
    role,
    budget,
    flags,
    createDeal: band === 'Hot' && !flags.volunteer && budget !== 'Not right now',
    properties,
  }
}

/**
 * The HubSpot active lists, as code. Each entry's filter is exactly what the
 * list is built with in HubSpot (see 03-hubspot-setup.md), so the tests can
 * prove a lead lands where the routing rules say. On Free the flags are read
 * from the answers themselves. Booked and No-show filter on the associated
 * deal's stage, so they're not here.
 */
export const CHURCH_AI_LISTS: Record<string, (p: Record<string, string>) => boolean> = {
  'Church AI: Hot (70+)': (p) => Number(p.quiz_score) >= 70,
  'Church AI: Warm (45 to 69)': (p) => Number(p.quiz_score) >= 45 && Number(p.quiz_score) < 70,
  'Church AI: Cold (under 45)': (p) => p.quiz_score !== undefined && Number(p.quiz_score) < 45,
  'Church AI: Starter Kit': (p) => p.budget_fit === 'Not right now',
  'Church AI: Volunteers to forward': (p) => p.church_role === 'Volunteer',
  'Church AI: Board kit needed': (p) => p.budget_fit === 'Board approval',
  'Church AI: Partner tier (500+)': (p) => p.weekly_attendance === '500+',
}

export function churchAiListsFor(properties: Record<string, string>): string[] {
  return Object.entries(CHURCH_AI_LISTS)
    .filter(([, matches]) => matches(properties))
    .map(([name]) => name)
}
