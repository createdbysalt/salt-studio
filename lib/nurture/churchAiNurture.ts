import {createHmac, timingSafeEqual} from 'node:crypto'
import type {ChurchAiLead} from '@/lib/crm/churchAiLead'

/**
 * The 7-day Cold nurture for the church AI quiz, sent through Resend.
 *
 * Who gets it: Cold leads (score under 45) and anyone who answered "Not right
 * now" on budget (the Starter Kit route). Never volunteers: they get the
 * "share this with your pastor" page instead.
 *
 * How: all 7 emails are scheduled in Resend the moment the quiz is submitted
 * (Resend schedules up to 30 days ahead), one a day for 7 days. Their ids are
 * saved on the Sanity quizSubmission so the rest can be cancelled when the
 * lead books a call or unsubscribes. No cron job.
 *
 * Safety: nothing is scheduled unless ALL of these are true:
 * - CHURCH_AI_NURTURE_ENABLED is "true" (off by default)
 * - every email in CHURCH_AI_NURTURE has real, approved copy (`ready: true`)
 * - CHURCH_AI_NURTURE_SECRET (signs unsubscribe links) and MAILING_ADDRESS
 *   (the postal address US law requires in marketing email) are set
 */

export type NurtureEmail = {
  day: number
  topic: string
  subject: string
  /** Plain text. `{firstName}` is replaced; the unsubscribe footer is added for you. */
  body: string
  /** Flip to true only once Matt has approved this email's copy. */
  ready: boolean
}

/**
 * Topics from 01-copy-draft.md section 4. The copy is NOT written yet.
 * Voice: calm, plain, short sentences, no em dashes, no hype, no promises
 * about attendance or giving. Draft with /salt-write, get Matt's approval,
 * then set `ready: true`.
 */
export const CHURCH_AI_NURTURE: NurtureEmail[] = [
  {day: 1, topic: 'Why policy comes first', subject: 'TODO', body: 'TODO', ready: false},
  {day: 2, topic: 'The weekly email', subject: 'TODO', body: 'TODO', ready: false},
  {day: 3, topic: 'Guest follow-up', subject: 'TODO', body: 'TODO', ready: false},
  {day: 4, topic: 'Admin, not the altar', subject: 'TODO', body: 'TODO', ready: false},
  {day: 5, topic: 'Privacy', subject: 'TODO', body: 'TODO', ready: false},
  {day: 6, topic: 'What a setup looks like', subject: 'TODO', body: 'TODO', ready: false},
  {day: 7, topic: 'The invitation', subject: 'TODO', body: 'TODO', ready: false},
]

const DAY_MS = 24 * 60 * 60 * 1000

export function shouldEnrollInNurture(
  lead: Pick<ChurchAiLead, 'band' | 'budget' | 'flags'>,
): boolean {
  if (lead.flags.volunteer) return false
  return lead.band === 'Cold' || lead.budget === 'Not right now'
}

export type NurtureConfig = {
  enabled: boolean
  secret?: string
  mailingAddress?: string
  from: string
  /** e.g. https://www.createdbysalt.com */
  siteUrl: string
}

export function nurtureConfigFromEnv(env: NodeJS.ProcessEnv = process.env): NurtureConfig {
  return {
    enabled: env.CHURCH_AI_NURTURE_ENABLED === 'true',
    secret: env.CHURCH_AI_NURTURE_SECRET || undefined,
    mailingAddress: env.MAILING_ADDRESS || undefined,
    from: env.RESEND_FROM_EMAIL || 'onboarding@resend.dev',
    siteUrl: (env.NEXT_PUBLIC_SITE_URL || 'https://www.createdbysalt.com').replace(/\/$/, ''),
  }
}

/** Why the nurture can't run yet, or [] when it can. */
export function nurtureBlockers(
  config: NurtureConfig,
  emails: NurtureEmail[] = CHURCH_AI_NURTURE,
): string[] {
  const blockers: string[] = []
  if (!config.enabled) blockers.push('CHURCH_AI_NURTURE_ENABLED is not "true"')
  const notReady = emails.filter((e) => !e.ready).map((e) => e.day)
  if (notReady.length) blockers.push(`copy not approved for day ${notReady.join(', ')}`)
  if (!config.secret) blockers.push('CHURCH_AI_NURTURE_SECRET is not set')
  if (!config.mailingAddress) blockers.push('MAILING_ADDRESS is not set')
  return blockers
}

// --- Unsubscribe tokens: HMAC of the Sanity submission id, so links can't be
// forged and no email address ends up in a URL (or a server log).

export function unsubscribeToken(submissionId: string, secret: string): string {
  return createHmac('sha256', secret)
    .update(`church-ai-nurture:${submissionId}`)
    .digest('base64url')
}

export function verifyUnsubscribeToken(
  submissionId: string,
  token: string,
  secret: string,
): boolean {
  const a = Buffer.from(unsubscribeToken(submissionId, secret))
  const b = Buffer.from(token)
  return a.length === b.length && timingSafeEqual(a, b)
}

export function unsubscribeUrl(config: NurtureConfig, submissionId: string): string {
  const params = new URLSearchParams({
    s: submissionId,
    t: unsubscribeToken(submissionId, config.secret ?? ''),
  })
  return `${config.siteUrl}/api/church-ai/unsubscribe?${params}`
}

// --- Sending, behind a small interface so tests use a fake Resend.

export interface NurtureMailer {
  send(email: {
    from: string
    to: string
    subject: string
    text: string
    scheduledAt: string
    headers: Record<string, string>
  }): Promise<{id: string}>
  cancel(id: string): Promise<void>
}

export function renderNurtureEmail(
  email: NurtureEmail,
  args: {firstName?: string; unsubscribeUrl: string; mailingAddress: string},
): string {
  const body = email.body.replaceAll('{firstName}', args.firstName?.trim() || 'friend')
  return [
    body,
    '',
    '--',
    'Salt Studio',
    args.mailingAddress,
    `You got this because you took the church AI check. Unsubscribe: ${args.unsubscribeUrl}`,
  ].join('\n')
}

/** Schedules all 7 emails. Returns their Resend ids, or [] if blocked. */
export async function scheduleChurchAiNurture(
  mailer: NurtureMailer,
  config: NurtureConfig,
  lead: {email: string; firstName?: string; submissionId: string},
  now: Date = new Date(),
  emails: NurtureEmail[] = CHURCH_AI_NURTURE,
): Promise<string[]> {
  const blockers = nurtureBlockers(config, emails)
  if (blockers.length) {
    console.warn(`Church AI nurture not scheduled: ${blockers.join('; ')}`)
    return []
  }
  const url = unsubscribeUrl(config, lead.submissionId)
  const ids: string[] = []
  try {
    for (const email of emails) {
      const {id} = await mailer.send({
        from: config.from,
        to: lead.email,
        subject: email.subject,
        text: renderNurtureEmail(email, {
          firstName: lead.firstName,
          unsubscribeUrl: url,
          mailingAddress: config.mailingAddress!,
        }),
        scheduledAt: new Date(now.getTime() + email.day * DAY_MS).toISOString(),
        headers: {
          'List-Unsubscribe': `<${url}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        },
      })
      ids.push(id)
    }
  } catch (error) {
    // Half a sequence is worse than none: cancel what was scheduled.
    await cancelChurchAiNurture(mailer, ids)
    throw error
  }
  return ids
}

/** Cancels scheduled emails. Already-sent ones fail to cancel, which is fine. */
export async function cancelChurchAiNurture(mailer: NurtureMailer, ids: string[]): Promise<number> {
  let cancelled = 0
  for (const id of ids) {
    try {
      await mailer.cancel(id)
      cancelled++
    } catch {
      // Already sent, or already cancelled.
    }
  }
  return cancelled
}

// --- Where the ids live: the lead's Sanity quizSubmission.

export interface NurtureStore {
  /** Submissions for this email with a nurture still scheduled. */
  findScheduled(email: string): Promise<Array<{docId: string; emailIds: string[]}>>
  markStopped(docId: string, reason: 'booked' | 'unsubscribed'): Promise<void>
  /** The email on a submission, for the unsubscribe link. */
  emailForSubmission(docId: string): Promise<string | null>
}

/** Stops every scheduled nurture for this email. Returns how many emails were cancelled. */
export async function stopChurchAiNurture(
  mailer: NurtureMailer,
  store: NurtureStore,
  email: string,
  reason: 'booked' | 'unsubscribed',
): Promise<number> {
  let cancelled = 0
  for (const run of await store.findScheduled(email)) {
    cancelled += await cancelChurchAiNurture(mailer, run.emailIds)
    await store.markStopped(run.docId, reason)
  }
  return cancelled
}
