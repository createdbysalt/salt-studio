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
 * Copy approved by Matt on 2026-12-09, as written in
 * `~/Salt Studio/AI Implementation/04 Landing Page/04-cold-nurture-emails.md`.
 * Edit there first, then here. Voice: calm, plain, short sentences, no em
 * dashes, no hype, no promises about attendance or giving.
 *
 * Day 7 stays `ready: false` until [STARTER KIT LINK] is replaced with the real
 * $297 checkout link (or the "reply KIT" fallback). Until then the whole
 * sequence is blocked, because it only runs when all 7 are ready.
 */
export const CHURCH_AI_NURTURE: NurtureEmail[] = [
  {
    day: 1,
    topic: 'Why policy comes first',
    subject: 'The question nobody at church has asked yet',
    body: "Hi {firstName},\n\nPicture a Tuesday at the church office. The admin is using ChatGPT for the bulletin. The youth pastor used it for a game night flyer. The lead pastor tried it once, late at night, and closed the tab.\n\nThree people. Three sets of rules. None of them written down.\n\nThat's normal. 64% of church leaders say an AI policy matters. Only 5% have one. (Pushpay and Barna, 2026)\n\nSo before any tool, start with one page. Four questions are enough:\n\n1. What will we use AI for? Drafts, schedules, summaries.\n2. What will we never use it for? Sermons, prayer, counseling.\n3. What will we never paste in? Giving records, prayer requests with names, anything about kids.\n4. Who reads it before it goes out? A person. Every time.\n\nWrite your answers down and share them with your staff this week.\n\nOne page of rules will do more for your church than any app.\n\nTomorrow: the weekly task where AI helps first.\n\nMatt and Gabi",
    ready: true,
  },
  {
    day: 2,
    topic: 'The weekly email',
    subject: "It's Thursday and the email isn't done",
    body: "Hi {firstName},\n\nIt's Thursday. The weekly email still isn't written. Someone is copying last week's layout and digging through a text thread for the potluck time.\n\nThis is the best first job for AI at a church. It happens every week, it follows a pattern, and a person already reads it before it goes out.\n\nTry this. Paste it into ChatGPT, Claude or Gemini. The free plan is fine.\n\n  Write this week's church email from my notes.\n  Notes: [three messy bullets, or a voice memo]\n  Start with a warm two-sentence note from the pastor.\n  Give each item a short section, then a \"This Week\" list with day, time and place.\n  Keep it under 300 words. Don't invent names, dates or times.\n  Write [CHECK] wherever something is missing.\n\nThe last line matters most. It stops AI from making up a time.\n\nRead it once, fix what's wrong, and send it.\n\nTomorrow: the family who visited on Sunday.\n\nMatt and Gabi",
    ready: true,
  },
  {
    day: 3,
    topic: 'Guest follow-up',
    subject: 'The family who sat in the back row',
    body: "Hi {firstName},\n\nA family visited on Sunday. They filled out the card. Monday got busy, then Wednesday, and the card is still in the basket.\n\nWelcome rarely fails because nobody cares. It fails because the note never gets written.\n\nAI can write the first draft in seconds. A person still sends it. Use first names only:\n\n  Write a short, warm note to a family who visited our church for the first time on Sunday.\n  First name: [name]. They came to the [time] service.\n  Thank them for coming and mention one thing coming up: [event, day, time].\n  Keep it under 100 words. Sound like a person. No pressure to come back.\n\nRead it, change one line so it sounds like you, and send it from your own email or phone.\n\nThe words can be drafted. The care can't. AI just makes sure the note goes out.\n\nTomorrow: where AI belongs at church, and where it never does.\n\nMatt and Gabi",
    ready: true,
  },
  {
    day: 4,
    topic: 'Admin, not the altar',
    subject: 'What AI should never do at your church',
    body: "Hi {firstName},\n\nSunday morning. The pastor stands to pray for a family going through a hard week. Nobody in that room wants those words to come from a chatbot. We don't either.\n\n71% of pastors describe themselves as cautious about AI. (Barna, 2025)\n\nCautious is the right instinct. The question isn't whether to use it. It's where.\n\nHere's the line we draw with every church.\n\nWhat AI can do: draft the weekly email, write a first version of a guest note, turn Sunday's message into small group questions, plan events and volunteer reminders.\n\nWhat it never does: write your sermon, pray for you, counsel anyone, hear from God for you, or send anything a person hasn't read.\n\nAdmin, not the altar. The office work gets lighter so the people work gets more of you.\n\nTomorrow: what never goes into an AI tool.\n\nMatt and Gabi",
    ready: true,
  },
  {
    day: 5,
    topic: 'Privacy',
    subject: 'Before you paste that prayer list',
    body: 'Hi {firstName},\n\nThe prayer list is right there in the shared drive. It would be easy to paste it in and ask for a tidy version for the newsletter.\n\nDon\'t. What you paste into an AI tool leaves your church\'s hands.\n\nHere\'s a rule your whole team can remember.\n\nPaste freely: event details, sermon transcripts, your public calendar, your own drafts.\n\nPaste with care: first names and roles, meeting notes with the sensitive parts taken out.\n\nNever paste: giving records, prayer requests with names, counseling or care notes, anything about children or youth, health or HR matters, passwords.\n\nTwo habits that help:\n\nSwap names for roles, like "a member" or "a volunteer," and add the real details back after.\n\nIn ChatGPT, open Settings, then Data Controls, and turn off "Improve the model for everyone." Ask your team to do the same.\n\nPeople trusted the church with those words. Keep them there.\n\nTomorrow: what it looks like when a church sets this up for the whole team.\n\nMatt and Gabi',
    ready: true,
  },
  {
    day: 6,
    topic: 'What a setup looks like',
    subject: 'When the one person who knows leaves',
    body: "Hi {firstName},\n\nEverything this week works with one person and a free app. That's a good start.\n\nIt's also where most churches get stuck. One person knows the prompts. Nobody else does. When that person moves on, the know-how leaves with them.\n\nThat's the difference between a person with an app and a church with a system.\n\nHere's what we do when we set up a church. It takes 14 days, with a date on the calendar from day one.\n\nWe load four assistants with your church's voice, calendar, ministries and FAQs: communications, guest follow-up, sermon to the week, and admin and events.\n\nYour team gets five short training videos and a live handoff call. No prompts to learn.\n\nYou get a one-page AI policy for your board and a short script to tell your congregation what AI does and doesn't do.\n\nEverything we build is yours to keep.\n\nAnd it's backed. If your team isn't saving at least 5 hours a week within 30 days of handoff, we keep working free until they are. If you still aren't happy, we refund your setup fee. Two fair terms: attend the handoff call, and have one staff member use it for those 30 days.\n\nThe prompts are the easy part. The system is what lasts.\n\nTomorrow: one last email.\n\nMatt and Gabi",
    ready: true,
  },
  {
    day: 7,
    topic: 'The invitation',
    subject: 'Where to start, if you want to',
    body: "Hi {firstName},\n\nThis is the last email in this series.\n\nIf this week was useful and you'd like it all in one place, we made the Church AI Starter Kit. It's $297, one time, with no setup needed:\n\nA one-page AI policy, ready for your board\nA script to tell your congregation\n10 church prompts, including the ones from this week\n2 short training videos\n\nGet it here: [STARTER KIT LINK]\n\nIf a full setup makes sense later, we'd love to talk. Just reply to this email. It comes straight to us.\n\nAnd if now isn't the time, that's fine. Keep the four questions from the first email. They're free, and they'll serve your church well.\n\nGrateful for what you do,\n\nMatt and Gabi",
    ready: false,
  },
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
  /** Where replies go: the studio inbox (CONTACT_EMAIL). */
  replyTo?: string
  /** e.g. https://www.createdbysalt.com */
  siteUrl: string
}

export function nurtureConfigFromEnv(env: NodeJS.ProcessEnv = process.env): NurtureConfig {
  return {
    enabled: env.CHURCH_AI_NURTURE_ENABLED === 'true',
    secret: env.CHURCH_AI_NURTURE_SECRET || undefined,
    mailingAddress: env.MAILING_ADDRESS || undefined,
    from: env.RESEND_FROM_EMAIL || 'onboarding@resend.dev',
    replyTo: env.CONTACT_EMAIL || undefined,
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
    replyTo?: string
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
        replyTo: config.replyTo,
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
