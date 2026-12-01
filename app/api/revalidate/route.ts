import {SANITY_CACHE_TAG} from '@/sanity/lib/cache-tag'
import {parseBody} from 'next-sanity/webhook'
import {revalidateTag} from 'next/cache'
import {NextResponse, type NextRequest} from 'next/server'

/**
 * Sanity calls this on create, update, and delete. The body is whatever the
 * webhook sends. A GROQ projection cannot produce the `sanity:<syncTag>` keys
 * `defineLive` writes, so the route ignores the body and expires the shared
 * `sanity` tag that `sanityFetch` adds to every fetch.
 *
 * `revalidateTag` uses the `max` profile, which serves the current render once
 * while the next one is fetched.
 *
 * `SANITY_WEBHOOK_SECRET` verifies the signature. A missing secret, a missing
 * signature, and a bad signature all refuse the call and clear nothing.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.SANITY_WEBHOOK_SECRET?.trim()
  if (!secret) {
    return new NextResponse('Missing secret', {status: 401})
  }

  try {
    const {isValidSignature} = await parseBody(req, secret)
    if (!isValidSignature) {
      return new NextResponse('Invalid signature', {status: 401})
    }

    revalidateTag(SANITY_CACHE_TAG, 'max')
    return NextResponse.json({revalidated: true, tags: [SANITY_CACHE_TAG]})
  } catch (error: unknown) {
    if (error instanceof SyntaxError) {
      return new NextResponse('Bad request', {status: 400})
    }
    console.error('Revalidation error:', error)
    return new NextResponse('Error', {status: 500})
  }
}
