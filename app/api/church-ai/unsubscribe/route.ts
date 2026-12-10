import {resendNurtureMailer, sanityNurtureStore} from '@/lib/nurture/adapters'
import {
  nurtureConfigFromEnv,
  stopChurchAiNurture,
  verifyUnsubscribeToken,
} from '@/lib/nurture/churchAiNurture'
import {apiVersion, dataset, projectId} from '@/sanity/lib/api'
import {createClient} from 'next-sanity'
import {NextResponse} from 'next/server'
import {Resend} from 'resend'

/**
 * Unsubscribe from the church AI 7-day nurture. The link in every nurture
 * email is /api/church-ai/unsubscribe?s=<submission id>&t=<HMAC token>,
 * so no email address appears in the URL.
 *
 * GET: the person clicked the link. POST: one-click unsubscribe from the mail
 * app (List-Unsubscribe-Post header). Both cancel every email not sent yet.
 */

export const runtime = 'nodejs'

const page = (message: string, status = 200) =>
  new NextResponse(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Salt Studio</title></head><body style="font-family:system-ui,sans-serif;max-width:32rem;margin:4rem auto;padding:0 1.5rem;line-height:1.5"><p>${message}</p></body></html>`,
    {status, headers: {'Content-Type': 'text/html; charset=utf-8'}},
  )

async function unsubscribe(request: Request): Promise<{ok: boolean; status: number}> {
  const url = new URL(request.url)
  const submissionId = url.searchParams.get('s') ?? ''
  const token = url.searchParams.get('t') ?? ''
  const {secret} = nurtureConfigFromEnv()
  if (!secret || !submissionId || !token || !verifyUnsubscribeToken(submissionId, token, secret)) {
    return {ok: false, status: 400}
  }
  const resendKey = process.env.RESEND_API_KEY
  const writeToken = process.env.SANITY_API_WRITE_TOKEN
  if (!resendKey || !writeToken) return {ok: false, status: 503}
  const sanity = createClient({projectId, dataset, apiVersion, token: writeToken, useCdn: false})
  const store = sanityNurtureStore(sanity)
  const email = await store.emailForSubmission(submissionId)
  if (!email) return {ok: false, status: 404}
  await stopChurchAiNurture(
    resendNurtureMailer(new Resend(resendKey)),
    store,
    email,
    'unsubscribed',
  )
  return {ok: true, status: 200}
}

export async function GET(request: Request) {
  try {
    const {ok, status} = await unsubscribe(request)
    return ok
      ? page("You're unsubscribed. You won't get any more of these emails.")
      : page(
          "This link didn't work. Reply to any of our emails and we'll take you off the list.",
          status,
        )
  } catch (error) {
    console.error('Church AI unsubscribe failed', error)
    return page(
      "Something went wrong. Reply to any of our emails and we'll take you off the list.",
      500,
    )
  }
}

export async function POST(request: Request) {
  try {
    const {ok, status} = await unsubscribe(request)
    return NextResponse.json({ok}, {status})
  } catch (error) {
    console.error('Church AI unsubscribe failed', error)
    return NextResponse.json({ok: false}, {status: 500})
  }
}
