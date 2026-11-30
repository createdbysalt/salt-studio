import assert from 'node:assert/strict'
import {before, describe, it, mock} from 'node:test'
import {encodeSignatureHeader, SIGNATURE_HEADER_NAME} from '@sanity/webhook'
import {NextRequest} from 'next/server'

const SECRET = 'test-only-webhook-secret'
const calls: Array<[string, string]> = []

mock.module('next/cache', {
  namedExports: {
    revalidateTag(tag: string, profile: string) {
      calls.push([tag, profile])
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
      const body = JSON.stringify({tags: ['sanity:s1:page']})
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
      const result = await post(JSON.stringify({tags: ['sanity:s1:page']}))
      assert.equal(result.status, 401)
      assert.equal(calls.length, 0)
    })
  })

  it('bad signature returns 401', async () => {
    await withSecret(SECRET, async () => {
      calls.length = 0
      const body = JSON.stringify({tags: ['sanity:s1:page']})
      const result = await post(body, `t=${Date.now()},v1=not-a-real-signature`)
      assert.equal(result.status, 401)
      assert.equal(calls.length, 0)
    })
  })

  it('valid signature revalidates the sent sanity tags', async () => {
    await withSecret(SECRET, async () => {
      calls.length = 0
      const body = JSON.stringify({
        tags: ['sanity:fetch-sync-tags', 'sanity:s1:page', 's1:raw-sync', 's1:raw-sync'],
      })
      const result = await post(body, await sign(body))
      assert.equal(result.status, 200)
      assert.deepEqual(JSON.parse(result.text), {
        revalidated: true,
        tags: ['sanity:fetch-sync-tags', 'sanity:s1:page', 'sanity:s1:raw-sync'],
      })
      assert.deepEqual(calls, [
        ['sanity:fetch-sync-tags', 'max'],
        ['sanity:s1:page', 'max'],
        ['sanity:s1:raw-sync', 'max'],
      ])
    })
  })

  it('bad body returns 400', async () => {
    await withSecret(SECRET, async () => {
      const bodies = [
        '{}',
        JSON.stringify({tags: []}),
        JSON.stringify({tags: ['']}),
        'not-json',
        ' ',
      ]
      for (const body of bodies) {
        calls.length = 0
        const result = await post(body, await sign(body))
        assert.equal(result.status, 400, body)
        assert.equal(calls.length, 0, body)
      }
    })
  })
})
