import assert from 'node:assert/strict'
import {before, describe, it, mock} from 'node:test'
import {SANITY_CACHE_TAG} from '@/sanity/lib/cache-tag'
import {encodeSignatureHeader, SIGNATURE_HEADER_NAME} from '@sanity/webhook'
import {NextRequest} from 'next/server'

const SECRET = 'test-only-webhook-secret'
const calls: Array<[string, string]> = []
const fetchTags: Array<string[] | undefined> = []

mock.module('next/cache', {
  namedExports: {
    revalidateTag(tag: string, profile: string) {
      calls.push([tag, profile])
    },
  },
})

mock.module('server-only', {
  defaultExport: {},
})

mock.module('next-sanity/live', {
  namedExports: {
    defineLive() {
      return {
        sanityFetch(options: {tags?: string[]}) {
          fetchTags.push(options.tags)
          return Promise.resolve({data: null, sourceMap: null, tags: options.tags ?? []})
        },
        SanityLive() {
          return null
        },
      }
    },
  },
})

let POST!: (request: NextRequest) => Promise<Response>

before(async () => {
  const route = await import('@/app/api/revalidate/route')
  POST = route.POST
})

async function post(body: string, signature?: string) {
  const headers = new Headers({'content-type': 'application/json'})
  if (signature !== undefined) headers.set(SIGNATURE_HEADER_NAME, signature)
  const response = await POST(
    new NextRequest('https://www.createdbysalt.com/api/revalidate', {
      method: 'POST',
      headers,
      body,
    }),
  )
  const text = await response.text()
  return {status: response.status, text}
}

async function sign(body: string) {
  return encodeSignatureHeader(body, Date.now(), SECRET)
}

async function withSecret(secret: string | undefined, run: () => Promise<void>) {
  const previous = process.env.SANITY_WEBHOOK_SECRET
  if (secret === undefined) delete process.env.SANITY_WEBHOOK_SECRET
  else process.env.SANITY_WEBHOOK_SECRET = secret
  try {
    await run()
  } finally {
    if (previous === undefined) delete process.env.SANITY_WEBHOOK_SECRET
    else process.env.SANITY_WEBHOOK_SECRET = previous
  }
}

describe('POST /api/revalidate', {concurrency: 1}, () => {
  it('missing secret returns 401 and does not revalidate', async () => {
    await withSecret(undefined, async () => {
      calls.length = 0
      const body = JSON.stringify({_id: 'home', _type: 'home'})
      const signed = await post(body, await sign(body))
      assert.equal(signed.status, 401)
      assert.equal(calls.length, 0)

      const unsigned = await post(body)
      assert.equal(unsigned.status, 401)
      assert.equal(calls.length, 0)
    })
  })

  it('missing signature returns 401', async () => {
    await withSecret(SECRET, async () => {
      calls.length = 0
      const result = await post(JSON.stringify({_id: 'home', _type: 'home'}))
      assert.equal(result.status, 401)
      assert.equal(calls.length, 0)
    })
  })

  it('bad signature returns 401', async () => {
    await withSecret(SECRET, async () => {
      calls.length = 0
      const body = JSON.stringify({_id: 'home', _type: 'home'})
      const result = await post(body, `t=${Date.now()},v1=not-a-real-signature`)
      assert.equal(result.status, 401)
      assert.equal(calls.length, 0)
    })
  })

  it('valid signature revalidates the shared sanity tag', async () => {
    await withSecret(SECRET, async () => {
      const bodies = [JSON.stringify({_id: 'home', _type: 'home'}), '{}']
      for (const body of bodies) {
        calls.length = 0
        const result = await post(body, await sign(body))
        assert.equal(result.status, 200, body)
        assert.deepEqual(JSON.parse(result.text), {
          revalidated: true,
          tags: [SANITY_CACHE_TAG],
        })
        assert.deepEqual(calls, [[SANITY_CACHE_TAG, 'max']])
      }
    })
  })

  it('bad body returns 400', async () => {
    await withSecret(SECRET, async () => {
      calls.length = 0
      const result = await post('not-json', await sign('not-json'))
      assert.equal(result.status, 400)
      assert.equal(calls.length, 0)
    })
  })
})

describe('sanityFetch cache tag', () => {
  it('passes the shared tag on every fetch', async () => {
    process.env.NEXT_PUBLIC_SANITY_PROJECT_ID ??= 'jkqf2ng5'
    process.env.NEXT_PUBLIC_SANITY_DATASET ??= 'production'
    process.env.SANITY_API_READ_TOKEN ??= 'test-token'
    const live = await import('@/sanity/lib/live')
    await live.sanityFetch({query: '*[_type == "home"][0]'})
    await live.sanityFetch({query: '*[_type == "home"][0]', tags: ['page']})
    await live.sanityFetchLive({query: '*[_type == "proposal"][0]'})
    assert.deepEqual(fetchTags, [
      [SANITY_CACHE_TAG],
      ['page', SANITY_CACHE_TAG],
      [SANITY_CACHE_TAG],
    ])
  })
})
