import {parseBody} from 'next-sanity/webhook'
import {revalidateTag} from 'next/cache'
import {NextResponse, type NextRequest} from 'next/server'

/**
 * Sanity calls this when content is published. `defineLive` caches each query
 * under `sanity:<syncTag>`, and the sync-tag lookup under `sanity:fetch-sync-tags`.
 * Nothing else expires those tags, so a publish stays on the previous render
 * until a visitor has the page open.
 *
 * The body is `{tags: string[]}`. A tag that already starts with `sanity:` is
 * cleared as-is. Any other tag is prefixed, so a raw sync tag `s1:…` hits the
 * same key `defineLive` wrote. `revalidateTag` uses the `max` profile, which
 * serves the current render once while the next one is fetched.
 *
 * `SANITY_WEBHOOK_SECRET` verifies the signature. A missing secret, a missing
 * signature, and a bad signature all refuse the call and clear nothing.
 */
const TAG_PREFIX = 'sanity:'

type WebhookBody = {
  tags?: unknown
}

export async function POST(req: NextRequest) {
  const secret = process.env.SANITY_WEBHOOK_SECRET?.trim()
  if (!secret) {
    return new NextResponse('Missing secret', {status: 401})
  }

  try {
    const {body, isValidSignature} = await parseBody<WebhookBody>(req, secret)
    if (!isValidSignature) {
      return new NextResponse('Invalid signature', {status: 401})
    }

    const tags = cacheTags(body)
    if (!tags) {
      return new NextResponse('Bad request', {status: 400})
    }

    for (const tag of tags) {
      revalidateTag(tag, 'max')
    }

    return NextResponse.json({revalidated: true, tags})
  } catch (error: unknown) {
    if (error instanceof SyntaxError) {
      return new NextResponse('Bad request', {status: 400})
    }
    console.error('Revalidation error:', error)
    return new NextResponse('Error', {status: 500})
  }
}

/** Tags `defineLive` actually stored. An unusable list is a bad body. */
function cacheTags(body: WebhookBody | null): string[] | null {
  if (!body || !Array.isArray(body.tags) || body.tags.length === 0) return null

  const tags: string[] = []
  const seen = new Set<string>()
  for (const tag of body.tags) {
    if (typeof tag !== 'string' || tag.length === 0 || /\s/.test(tag)) return null
    const cacheTag = tag.startsWith(TAG_PREFIX) ? tag : `${TAG_PREFIX}${tag}`
    if (seen.has(cacheTag)) continue
    seen.add(cacheTag)
    tags.push(cacheTag)
  }
  return tags
}
