import assert from 'node:assert/strict'
import test from 'node:test'
import {buildChurchAiLead} from '@/lib/crm/churchAiLead'
import {
  CHURCH_AI_NURTURE,
  nurtureBlockers,
  renderNurtureEmail,
  scheduleChurchAiNurture,
  shouldEnrollInNurture,
  stopChurchAiNurture,
  unsubscribeToken,
  unsubscribeUrl,
  verifyUnsubscribeToken,
  type NurtureConfig,
  type NurtureEmail,
  type NurtureMailer,
  type NurtureStore,
} from '@/lib/nurture/churchAiNurture'

/** Fake Resend: keeps scheduled emails; cancel fails once an email has "sent". */
class FakeResend implements NurtureMailer {
  scheduled = new Map<
    string,
    {
      to: string
      subject: string
      text: string
      scheduledAt: string
      headers: Record<string, string>
      status: 'scheduled' | 'sent' | 'cancelled'
    }
  >()
  failOnSend?: number
  private n = 0
  send = async (e: Parameters<NurtureMailer['send']>[0]) => {
    this.n++
    if (this.failOnSend === this.n) throw new Error('Resend down')
    const id = `re_${this.n}`
    this.scheduled.set(id, {...e, status: 'scheduled'})
    return {id}
  }
  cancel = async (id: string) => {
    const e = this.scheduled.get(id)
    if (!e || e.status !== 'scheduled') throw new Error('cannot cancel')
    e.status = 'cancelled'
  }
}

class FakeStore implements NurtureStore {
  runs: Array<{docId: string; email: string; emailIds: string[]; status: string; reason?: string}> =
    []
  findScheduled = async (email: string) =>
    this.runs.filter(
      (r) => r.email.toLowerCase() === email.toLowerCase() && r.status === 'scheduled',
    )
  markStopped = async (docId: string, reason: 'booked' | 'unsubscribed') => {
    const r = this.runs.find((x) => x.docId === docId)!
    r.status = 'stopped'
    r.reason = reason
  }
  emailForSubmission = async (docId: string) =>
    this.runs.find((r) => r.docId === docId)?.email ?? null
}

const approved: NurtureEmail[] = CHURCH_AI_NURTURE.map((e) => ({
  ...e,
  subject: `Day ${e.day}: ${e.topic}`,
  body: `Hi {firstName}, test copy for day ${e.day}.`,
  ready: true,
}))

const on: NurtureConfig = {
  enabled: true,
  secret: 'test-secret',
  mailingAddress: '123 Test St, Portland, OR 97200',
  from: 'Salt <hello@test.invalid>',
  replyTo: 'inbox@test.invalid',
  siteUrl: 'https://www.createdbysalt.com',
}

const now = new Date('2026-12-09T18:00:00.000Z')
const lead = {email: 'cold@test.invalid', firstName: 'Cole', submissionId: 'sub-1'}

const leadFor = (role: string, budget: string, score: number) =>
  buildChurchAiLead({
    contact: {email: 'x@test.invalid'},
    answerLabels: {role, budget},
    score,
    completedAt: now,
  })

test('Who gets the nurture: Cold, or "Not right now" at any score; never volunteers', () => {
  assert.equal(
    shouldEnrollInNurture(leadFor('Staff or church admin', 'Yes, I can approve it', 30)),
    true,
  )
  assert.equal(
    shouldEnrollInNurture(leadFor('Lead or executive pastor', 'Not right now', 75)),
    true,
  )
  assert.equal(
    shouldEnrollInNurture(leadFor('Lead or executive pastor', 'Yes, I can approve it', 60)),
    false,
  )
  assert.equal(shouldEnrollInNurture(leadFor('Volunteer', 'Not right now', 20)), false)
})

test('Off by default: the shipped config and copy block everything', async () => {
  const blockers = nurtureBlockers({enabled: false, from: 'x', siteUrl: 'x'})
  assert.equal(blockers.length, 4)
  assert.match(blockers.join(' '), /copy not approved for day 7/)
  const resend = new FakeResend()
  assert.deepEqual(
    await scheduleChurchAiNurture(resend, on, lead, now),
    [],
    'unapproved day 7 blocks the whole sequence',
  )
  assert.equal(resend.scheduled.size, 0)
})

test('Schedules 7 emails, one a day, with unsubscribe link, header and mailing address', async () => {
  const resend = new FakeResend()
  const ids = await scheduleChurchAiNurture(resend, on, lead, now, approved)
  assert.equal(ids.length, 7)
  const emails = [...resend.scheduled.values()]
  emails.forEach((e, i) => {
    assert.equal(e.scheduledAt, new Date(now.getTime() + (i + 1) * 86_400_000).toISOString())
    assert.equal(e.to, 'cold@test.invalid')
    assert.equal((e as {replyTo?: string}).replyTo, 'inbox@test.invalid')
    assert.match(e.text, /^Hi Cole,/)
    assert.match(e.text, /123 Test St, Portland/)
    assert.match(
      e.text,
      /Unsubscribe: https:\/\/www\.createdbysalt\.com\/api\/church-ai\/unsubscribe\?s=sub-1&t=/,
    )
    assert.equal(e.headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click')
    assert.ok(!e.text.includes('cold@test.invalid'), 'no email address in the link')
  })
})

test('A failure halfway cancels what was already scheduled', async () => {
  const resend = new FakeResend()
  resend.failOnSend = 4
  await assert.rejects(scheduleChurchAiNurture(resend, on, lead, now, approved), /Resend down/)
  assert.ok([...resend.scheduled.values()].every((e) => e.status === 'cancelled'))
})

test('Booking stops the rest; emails already sent stay sent', async () => {
  const resend = new FakeResend()
  const store = new FakeStore()
  const ids = await scheduleChurchAiNurture(resend, on, lead, now, approved)
  store.runs.push({docId: 'sub-1', email: lead.email, emailIds: ids, status: 'scheduled'})
  resend.scheduled.get(ids[0])!.status = 'sent'
  resend.scheduled.get(ids[1])!.status = 'sent'
  const cancelled = await stopChurchAiNurture(resend, store, 'COLD@test.invalid', 'booked')
  assert.equal(cancelled, 5)
  assert.equal(store.runs[0].status, 'stopped')
  assert.equal(store.runs[0].reason, 'booked')
  assert.equal(
    await stopChurchAiNurture(resend, store, lead.email, 'booked'),
    0,
    'second stop is a no-op',
  )
})

test('Unsubscribe links: valid for their own submission only, and not forgeable', async () => {
  const t = unsubscribeToken('sub-1', 'test-secret')
  assert.equal(verifyUnsubscribeToken('sub-1', t, 'test-secret'), true)
  assert.equal(verifyUnsubscribeToken('sub-2', t, 'test-secret'), false)
  assert.equal(verifyUnsubscribeToken('sub-1', t, 'other-secret'), false)
  assert.equal(verifyUnsubscribeToken('sub-1', 'garbage', 'test-secret'), false)
  const url = new URL(unsubscribeUrl(on, 'sub-1'))
  assert.equal(url.searchParams.get('t'), t)
  const store = new FakeStore()
  store.runs.push({docId: 'sub-1', email: lead.email, emailIds: [], status: 'scheduled'})
  assert.equal(await store.emailForSubmission('sub-1'), lead.email)
})

test('Rendering: missing first name falls back politely', () => {
  const text = renderNurtureEmail(approved[0], {unsubscribeUrl: 'u', mailingAddress: 'a'})
  assert.match(text, /^Hi friend,/)
})

test('Approved copy: days 1 to 6 ready, day 7 held until the Starter Kit link exists', () => {
  assert.deepEqual(
    CHURCH_AI_NURTURE.map((e) => e.ready),
    [true, true, true, true, true, true, false],
  )
  const day7 = CHURCH_AI_NURTURE[6]
  assert.ok(
    day7.body.includes('[STARTER KIT LINK]'),
    'flip day 7 to ready only after the link is in',
  )
  assert.deepEqual(nurtureBlockers({...on}), ['copy not approved for day 7'])
})

test('Approved copy follows the voice rules', () => {
  for (const e of CHURCH_AI_NURTURE) {
    const all = `${e.subject}\n${e.body}`
    assert.ok(!/[\u2013\u2014]/.test(all), `day ${e.day} has an em or en dash`)
    assert.ok(e.subject.length < 50, `day ${e.day} subject too long`)
    assert.ok(e.body.startsWith('Hi {firstName},'), `day ${e.day} greeting`)
    assert.ok(/Matt and Gabi$/.test(e.body), `day ${e.day} sign-off`)
    assert.ok(!/TODO/.test(all), `day ${e.day} still has TODO`)
  }
})
