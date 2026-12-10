import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildChurchAiLead,
  churchAiListsFor,
  HUBSPOT_CUSTOM_PROPERTIES,
} from '@/lib/crm/churchAiLead'
import {
  createHubSpotHttpClient,
  syncChurchBooking,
  syncChurchQuizLead,
  type HubSpotClient,
  type HubSpotConfig,
} from '@/lib/crm/hubspot'

/** In-memory HubSpot. Records every call so tests can see exactly what was written. */
class FakeHubSpot implements HubSpotClient {
  contacts = new Map<string, Record<string, string>>()
  deals = new Map<string, {properties: Record<string, string>; contactId: string}>()
  private nextId = 1
  findContactByEmail = async (email: string) => {
    for (const [id, p] of this.contacts) if (p.email === email) return {id}
    return null
  }
  createContact = async (properties: Record<string, string>) => {
    const id = `c${this.nextId++}`
    this.contacts.set(id, {...properties})
    return {id}
  }
  updateContact = async (id: string, properties: Record<string, string>) => {
    this.contacts.set(id, {...this.contacts.get(id)!, ...properties})
  }
  findDealsForContact = async (contactId: string, pipelineId: string) =>
    [...this.deals]
      .filter(([, d]) => d.contactId === contactId && d.properties.pipeline === pipelineId)
      .map(([id, d]) => ({id, stage: d.properties.dealstage}))
  createDeal = async (properties: Record<string, string>, contactId: string) => {
    const id = `d${this.nextId++}`
    this.deals.set(id, {properties: {...properties}, contactId})
    return {id}
  }
  updateDeal = async (id: string, properties: Record<string, string>) => {
    const d = this.deals.get(id)!
    d.properties = {...d.properties, ...properties}
  }
  /** "Delete" the test leads: the test run must leave nothing behind. */
  deleteAll() {
    this.contacts.clear()
    this.deals.clear()
  }
}

const config: HubSpotConfig = {
  pipelineId: 'church-ai',
  stageQuizCompleted: 'quiz_completed',
  stageCallBooked: 'call_booked',
  ownerId: 'owner-gabi',
}

// Option labels exactly as written in 01-copy-draft.md section 2.2, with the points from 12-lead-funnel-and-scoring.md.
const LEADS = {
  hot: {
    contact: {
      email: 'hot@test.invalid',
      firstName: 'Hope',
      churchName: 'Grace Test Church',
      mobile: '+15035550101',
      smsOptIn: true,
    },
    answerLabels: {
      role: 'Lead or executive pastor', // 20
      attendance: '150 to 500', // 20
      paidStaff: '2 to 8', // 15
      timeDrain: 'Communications: the email, bulletin and announcements', // 10
      timeline: 'Before Easter, or within 30 days', // 15
      budget: 'Yes, I can approve it', // 20
    },
    score: 100,
  },
  warm: {
    contact: {
      email: 'warm@test.invalid',
      firstName: 'Will',
      churchName: 'Warm Test Church',
      mobile: '+15035550102',
      smsOptIn: false,
    },
    answerLabels: {
      role: 'Staff or church admin', // 10
      attendance: '75 to 150', // 12
      paidStaff: '2 to 8', // 15
      timeDrain: 'Following up with guests', // 10
      timeline: 'This quarter', // 8
      budget: 'Yes, with board approval', // 12
    },
    score: 67,
  },
  cold: {
    contact: {email: 'cold@test.invalid', firstName: 'Cole', churchName: 'Cold Test Church'},
    answerLabels: {
      role: 'Staff or church admin', // 10
      attendance: 'Under 75', // 0
      paidStaff: '1', // 5
      timeDrain: "Nothing yet, I'm just curious", // 0
      timeline: 'Just exploring', // 0
      budget: 'Not right now', // 0
    },
    score: 15,
  },
  volunteer: {
    contact: {
      email: 'volunteer@test.invalid',
      firstName: 'Val',
      churchName: 'Big Test Church',
      mobile: '+15035550104',
      smsOptIn: true,
    },
    answerLabels: {
      role: 'Volunteer', // 0
      attendance: 'More than 500', // 12
      paidStaff: '9 or more', // 10
      timeDrain: 'Coordinating volunteers', // 10
      timeline: 'Before Easter, or within 30 days', // 15
      budget: 'Yes, I can approve it', // 20
    },
    score: 67,
  },
}

const at = new Date('2026-12-09T18:00:00.000Z')

test('Hot lead: contact, Hot list, deal in "Quiz completed" assigned to Gabi', async () => {
  const hs = new FakeHubSpot()
  const r = await syncChurchQuizLead(hs, config, {
    ...LEADS.hot,
    completedAt: at,
    attribution: {utmSource: 'meta', landingPath: '/church-ai'},
  })
  const c = hs.contacts.get(r.contactId)!
  assert.equal(r.band, 'Hot')
  assert.equal(c.quiz_band, undefined)
  assert.equal(c.church_role, 'Lead or executive pastor')
  assert.equal(c.weekly_attendance, '150 to 500')
  assert.equal(c.top_time_drain, 'Communications')
  assert.equal(c.start_timeline, 'Before Easter or 30 days')
  assert.equal(c.budget_fit, 'Can approve')
  assert.equal(c.sms_opt_in, 'true')
  assert.equal(c.sms_opt_in_date, at.toISOString())
  assert.equal(c.utm_source, undefined, 'UTMs stay in Sanity on Free')
  assert.deepEqual(churchAiListsFor(c), ['Church AI: Hot (70+)'])
  const deal = hs.deals.get(r.dealId!)!
  assert.equal(deal.properties.dealstage, 'quiz_completed')
  assert.equal(deal.properties.pipeline, 'church-ai')
  assert.equal(deal.properties.hubspot_owner_id, 'owner-gabi')
  assert.equal(deal.properties.dealname, 'Church AI: Grace Test Church')
  hs.deleteAll()
  assert.equal(hs.contacts.size + hs.deals.size, 0)
})

test('Warm lead with board approval: Warm + Board kit lists, no deal, no SMS opt-in date', async () => {
  const hs = new FakeHubSpot()
  const r = await syncChurchQuizLead(hs, config, {...LEADS.warm, completedAt: at})
  const c = hs.contacts.get(r.contactId)!
  assert.equal(r.band, 'Warm')
  assert.equal(c.quiz_band, undefined)
  assert.equal(c.sms_opt_in, 'false')
  assert.equal(c.sms_opt_in_date, undefined)
  assert.deepEqual(churchAiListsFor(c), [
    'Church AI: Warm (45 to 69)',
    'Church AI: Board kit needed',
  ])
  assert.equal(r.dealId, undefined)
  assert.equal(hs.deals.size, 0)
  hs.deleteAll()
})

test('Cold lead with "Not right now": Cold + Starter Kit lists, no deal', async () => {
  const hs = new FakeHubSpot()
  const r = await syncChurchQuizLead(hs, config, {...LEADS.cold, completedAt: at})
  const c = hs.contacts.get(r.contactId)!
  assert.equal(r.band, 'Cold')
  assert.equal(c.quiz_band, undefined)
  assert.equal(c.sms_opt_in, 'false', 'no mobile means no opt-in')
  assert.deepEqual(churchAiListsFor(c), ['Church AI: Cold (under 45)', 'Church AI: Starter Kit'])
  assert.equal(hs.deals.size, 0)
  hs.deleteAll()
})

test('Volunteer at 500+: Warm + Volunteers + Partner tier lists, never a deal', async () => {
  const hs = new FakeHubSpot()
  const r = await syncChurchQuizLead(hs, config, {...LEADS.volunteer, completedAt: at})
  const c = hs.contacts.get(r.contactId)!
  assert.equal(c.church_role, 'Volunteer')
  assert.equal(c.weekly_attendance, '500+')
  assert.deepEqual(churchAiListsFor(c), [
    'Church AI: Warm (45 to 69)',
    'Church AI: Volunteers to forward',
    'Church AI: Partner tier (500+)',
  ])
  assert.equal(hs.deals.size, 0)
  hs.deleteAll()
})

test('Overrides beat the score: a Hot volunteer or Hot "Not right now" gets no deal', () => {
  const volunteer = buildChurchAiLead({...LEADS.volunteer, score: 80, completedAt: at})
  assert.equal(volunteer.band, 'Hot')
  assert.equal(volunteer.createDeal, false)
  const notNow = buildChurchAiLead({
    ...LEADS.hot,
    answerLabels: {...LEADS.hot.answerLabels, budget: 'Not right now'},
    score: 80,
    completedAt: at,
  })
  assert.equal(notNow.createDeal, false)
})

test('Retaking the quiz updates the contact and does not duplicate the deal', async () => {
  const hs = new FakeHubSpot()
  await syncChurchQuizLead(hs, config, {...LEADS.hot, completedAt: at})
  await syncChurchQuizLead(hs, config, {...LEADS.hot, completedAt: at})
  assert.equal(hs.contacts.size, 1)
  assert.equal(hs.deals.size, 1)
  hs.deleteAll()
})

test('Opt-out on a retake keeps the original consent date', async () => {
  const hs = new FakeHubSpot()
  await syncChurchQuizLead(hs, config, {...LEADS.hot, completedAt: at})
  const later = new Date('2026-12-20T00:00:00.000Z')
  const r = await syncChurchQuizLead(hs, config, {
    ...LEADS.hot,
    contact: {...LEADS.hot.contact, smsOptIn: false},
    completedAt: later,
  })
  const c = hs.contacts.get(r.contactId)!
  assert.equal(c.sms_opt_in, 'false')
  assert.equal(c.sms_opt_in_date, at.toISOString())
  hs.deleteAll()
})

test('Booking moves the Hot deal to "Call booked" without creating a second one', async () => {
  const hs = new FakeHubSpot()
  const q = await syncChurchQuizLead(hs, config, {...LEADS.hot, completedAt: at})
  const b = await syncChurchBooking(hs, config, {
    email: 'hot@test.invalid',
    name: 'Hope Tester',
    startTime: '2026-12-12T17:00:00Z',
  })
  assert.equal(b.dealId, q.dealId)
  assert.equal(b.created, false)
  assert.equal(hs.deals.get(b.dealId)!.properties.dealstage, 'call_booked')
  assert.equal(hs.deals.size, 1)
  hs.deleteAll()
})

test('Booking by a Warm lead (no deal yet) creates one at "Call booked"', async () => {
  const hs = new FakeHubSpot()
  await syncChurchQuizLead(hs, config, {...LEADS.warm, completedAt: at})
  const b = await syncChurchBooking(hs, config, {email: 'warm@test.invalid', name: 'Will'})
  assert.equal(b.created, true)
  assert.equal(hs.deals.get(b.dealId)!.properties.dealstage, 'call_booked')
  assert.equal(hs.contacts.size, 1)
  hs.deleteAll()
})

test('HTTP client sends the right HubSpot v3 requests', async () => {
  const calls: Array<{url: string; method: string; body: any; auth: string}> = []
  const fakeFetch = (async (url: string, init: RequestInit) => {
    calls.push({
      url,
      method: init.method!,
      body: init.body ? JSON.parse(String(init.body)) : undefined,
      auth: (init.headers as Record<string, string>).Authorization,
    })
    const json = url.endsWith('/search') ? {results: []} : {id: '42'}
    return new Response(JSON.stringify(json), {status: 200})
  }) as typeof fetch
  const client = createHubSpotHttpClient('pat-test', fakeFetch, 'https://hubspot.test')
  assert.equal(await client.findContactByEmail('a@test.invalid'), null)
  await client.createDeal({dealname: 'x'}, '7')
  assert.equal(calls[0].url, 'https://hubspot.test/crm/v3/objects/contacts/search')
  assert.equal(calls[0].auth, 'Bearer pat-test')
  assert.equal(calls[1].body.associations[0].to.id, '7')
  assert.equal(calls[1].body.associations[0].types[0].associationTypeId, 3)
})

test('HTTP client surfaces HubSpot errors', async () => {
  const fakeFetch = (async () =>
    new Response('{"message":"bad"}', {status: 400})) as unknown as typeof fetch
  const client = createHubSpotHttpClient('pat-test', fakeFetch)
  await assert.rejects(
    client.createContact({email: 'a@test.invalid'}),
    /HubSpot POST .* failed: 400/,
  )
})

test('Free plan: only the 10 custom properties plus email, firstname, phone are ever sent', async () => {
  assert.equal(HUBSPOT_CUSTOM_PROPERTIES.length, 10)
  const allowed = new Set<string>([...HUBSPOT_CUSTOM_PROPERTIES, 'email', 'firstname', 'phone'])
  const hs = new FakeHubSpot()
  for (const lead of Object.values(LEADS)) {
    await syncChurchQuizLead(hs, config, {
      ...lead,
      completedAt: at,
      attribution: {utmSource: 'meta', utmCampaign: 'x', landingPath: '/church-ai'},
    })
  }
  await syncChurchBooking(hs, config, {
    email: 'new@test.invalid',
    name: 'New Person',
    startTime: '2026-12-12T17:00:00Z',
  })
  for (const c of hs.contacts.values()) {
    for (const key of Object.keys(c)) assert.ok(allowed.has(key), `unexpected property ${key}`)
  }
  hs.deleteAll()
})
