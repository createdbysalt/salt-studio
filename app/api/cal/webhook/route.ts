import {createHmac, timingSafeEqual} from 'node:crypto'
import {CHURCH_AI_QUIZ_SLUG} from '@/lib/crm/churchAiLead'
import {hubSpotFromEnv, syncChurchBooking} from '@/lib/crm/hubspot'
import {resendNurtureMailer, sanityNurtureStore} from '@/lib/nurture/adapters'
import {stopChurchAiNurture} from '@/lib/nurture/churchAiNurture'
import {apiVersion, dataset, projectId} from '@/sanity/lib/api'
import {createClient} from 'next-sanity'
import {NextResponse} from 'next/server'
import {Resend} from 'resend'

/**
 * Cal.com webhook (BOOKING_CREATED). The record of every booked call with where it
 * came from, independent of cookies, consent or ad blockers.
 *
 * Setup in Cal.com: Settings > Developer > Webhooks > New. URL:
 * https://www.createdbysalt.com/api/cal/webhook, trigger "Booking created",
 * secret = CAL_WEBHOOK_SECRET (set the same value in Vercel).
 *
 * Sends one email to CONTACT_EMAIL with the attendee, the time, the landing page
 * and the ad source (UTMs and booking metadata from the decorated Cal.com link).
 */

export const runtime = 'nodejs'

type CalPayload = {
  triggerEvent?: string
  payload?: {
    uid?: string
    /** Event type slug, e.g. "church-ai". */
    type?: string
    title?: string
    startTime?: string
    attendees?: Array<{name?: string; email?: string; timeZone?: string}>
    metadata?: Record<string, unknown>
    tracking?: Record<string, unknown>
  }
}

function verify(raw: string, signature: string | null, secret: string): boolean {
  if (!signature) return false
  const expected = createHmac('sha256', secret).update(raw).digest('hex')
  const a = Buffer.from(expected)
  const b = Buffer.from(signature)
  return a.length === b.length && timingSafeEqual(a, b)
}

const str = (value: unknown) =>
  typeof value === 'string' ? value : value == null ? '' : String(value)

export async function POST(request: Request) {
  const secret = process.env.CAL_WEBHOOK_SECRET
  if (!secret) {
    return NextResponse.json({error: 'Webhook not configured'}, {status: 503})
  }

  const raw = await request.text()
  if (!verify(raw, request.headers.get('x-cal-signature-256'), secret)) {
    return NextResponse.json({error: 'Bad signature'}, {status: 401})
  }

  let body: CalPayload
  try {
    body = JSON.parse(raw) as CalPayload
  } catch {
    return NextResponse.json({error: 'Bad JSON'}, {status: 400})
  }

  // Cal.com sends a PING when the webhook is saved; acknowledge it.
  if (body.triggerEvent !== 'BOOKING_CREATED') {
    return NextResponse.json({ok: true, ignored: body.triggerEvent ?? 'unknown'})
  }

  const p = body.payload ?? {}
  const meta = {...(p.metadata ?? {})}
  const tracking = {...(p.tracking ?? {})}
  const attendee = p.attendees?.[0] ?? {}
  const source = {
    landing_page: str(meta.landing_page) || '(none)',
    landing_segment: str(meta.landing_segment) || '(none)',
    utm_source: str(tracking.utm_source ?? meta.utm_source) || '(direct)',
    utm_medium: str(tracking.utm_medium ?? meta.utm_medium) || '(none)',
    utm_campaign: str(tracking.utm_campaign ?? meta.utm_campaign) || '(none)',
    utm_term: str(tracking.utm_term ?? meta.utm_term) || '(none)',
    gclid: str(meta.gclid) ? 'yes' : 'no',
  }

  console.info('Cal booking', {uid: p.uid, start: p.startTime, ...source})

  const resendKey = process.env.RESEND_API_KEY
  const to = process.env.CONTACT_EMAIL
  if (resendKey && to) {
    const lines = [
      `Who: ${str(attendee.name)} <${str(attendee.email)}>`,
      `When: ${str(p.startTime)} (${str(attendee.timeZone)})`,
      `Event: ${str(p.title)}`,
      '',
      `Landing page: ${source.landing_page} (${source.landing_segment})`,
      `Source: ${source.utm_source} / ${source.utm_medium}`,
      `Campaign: ${source.utm_campaign}`,
      `Keyword: ${source.utm_term}`,
      `Google Ads click id: ${source.gclid}`,
      `Booking id: ${str(p.uid)}`,
    ]
    const resend = new Resend(resendKey)
    const {error} = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev',
      to,
      subject: `Call booked from ${source.landing_page}: ${str(attendee.name) || 'new lead'}`,
      text: lines.join('\n'),
    })
    if (error) console.error('Cal webhook: Resend error', error)
  }

  // Church AI call → HubSpot contact + deal at "Call booked". This webhook is
  // the only path that writes bookings to HubSpot; keep the Cal.com HubSpot app
  // disconnected so bookings aren't counted twice.
  if (p.type === CHURCH_AI_QUIZ_SLUG && attendee.email) {
    const hubspot = hubSpotFromEnv()
    if (hubspot) {
      try {
        await syncChurchBooking(hubspot.client, hubspot.config, {
          email: str(attendee.email),
          name: str(attendee.name) || undefined,
          startTime: str(p.startTime) || undefined,
          bookingUid: str(p.uid) || undefined,
        })
      } catch (error) {
        console.error('Cal webhook: HubSpot sync failed', error)
      }
    }

    // They booked, so the Cold nurture stops: cancel the emails not sent yet.
    const writeToken = process.env.SANITY_API_WRITE_TOKEN
    if (resendKey && writeToken) {
      try {
        const sanity = createClient({
          projectId,
          dataset,
          apiVersion,
          token: writeToken,
          useCdn: false,
        })
        await stopChurchAiNurture(
          resendNurtureMailer(new Resend(resendKey)),
          sanityNurtureStore(sanity),
          str(attendee.email),
          'booked',
        )
      } catch (error) {
        console.error('Cal webhook: stopping church AI nurture failed', error)
      }
    }
  }

  return NextResponse.json({ok: true})
}
