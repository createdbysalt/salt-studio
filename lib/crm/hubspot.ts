import {
  buildChurchAiLead,
  type ChurchAiAttribution,
  type ChurchAiContactInput,
} from './churchAiLead'

/**
 * HubSpot sync for the church AI funnel.
 *
 * Why the code creates deals (and not a HubSpot workflow): "create a deal" as a
 * workflow action needs a Professional hub. Doing it here keeps the funnel
 * working on Free or Starter. HubSpot workflows still handle emails and tasks.
 *
 * Auth: a private app token in HUBSPOT_PRIVATE_APP_TOKEN with scopes
 * crm.objects.contacts.read/write and crm.objects.deals.read/write.
 * Stage ids come from env because HubSpot generates them when the pipeline is
 * created (scripts/hubspot-church-ai-setup.mjs prints them).
 *
 * Every function here is best effort from the caller's side: the Sanity save
 * and the Resend email stay the backup record of a lead.
 */

export type HubSpotConfig = {
  pipelineId: string
  stageQuizCompleted: string
  stageCallBooked: string
  /** HubSpot owner id for Gabi. Optional: unassigned deals still work. */
  ownerId?: string
}

/** The four calls the funnel needs. The tests swap in a fake. */
export interface HubSpotClient {
  findContactByEmail(email: string): Promise<{id: string} | null>
  createContact(properties: Record<string, string>): Promise<{id: string}>
  updateContact(id: string, properties: Record<string, string>): Promise<void>
  /** Open deals in the pipeline associated with the contact. */
  findDealsForContact(
    contactId: string,
    pipelineId: string,
  ): Promise<Array<{id: string; stage: string}>>
  createDeal(properties: Record<string, string>, contactId: string): Promise<{id: string}>
  updateDeal(id: string, properties: Record<string, string>): Promise<void>
}

export function hubSpotConfigFromEnv(env: NodeJS.ProcessEnv = process.env): HubSpotConfig | null {
  const pipelineId = env.HUBSPOT_CHURCH_PIPELINE_ID
  const stageQuizCompleted = env.HUBSPOT_STAGE_QUIZ_COMPLETED
  const stageCallBooked = env.HUBSPOT_STAGE_CALL_BOOKED
  if (!pipelineId || !stageQuizCompleted || !stageCallBooked) return null
  return {pipelineId, stageQuizCompleted, stageCallBooked, ownerId: env.HUBSPOT_OWNER_ID_GABI}
}

async function upsertContact(
  client: HubSpotClient,
  email: string,
  properties: Record<string, string>,
): Promise<{id: string; created: boolean}> {
  const existing = await client.findContactByEmail(email)
  if (existing) {
    // Never overwrite the email itself (it's the lookup key).
    const {email: _email, ...rest} = properties
    await client.updateContact(existing.id, rest)
    return {id: existing.id, created: false}
  }
  const created = await client.createContact({...properties, email})
  return {id: created.id, created: true}
}

export type QuizSyncResult = {contactId: string; dealId?: string; band: string}

export async function syncChurchQuizLead(
  client: HubSpotClient,
  config: HubSpotConfig,
  input: {
    contact: ChurchAiContactInput
    answerLabels: Record<string, string>
    score: number
    attribution?: ChurchAiAttribution
    completedAt?: Date
  },
): Promise<QuizSyncResult> {
  const lead = buildChurchAiLead({...input, completedAt: input.completedAt ?? new Date()})
  const contact = await upsertContact(client, lead.email, lead.properties)

  if (!lead.createDeal) return {contactId: contact.id, band: lead.band}

  // One open church AI deal per contact: retaking the quiz doesn't duplicate it.
  const deals = await client.findDealsForContact(contact.id, config.pipelineId)
  if (deals.length > 0) return {contactId: contact.id, dealId: deals[0].id, band: lead.band}

  const name = input.contact.churchName?.trim() || input.contact.firstName?.trim() || lead.email
  const dealProps: Record<string, string> = {
    dealname: `Church AI: ${name}`,
    pipeline: config.pipelineId,
    dealstage: config.stageQuizCompleted,
  }
  if (config.ownerId) dealProps.hubspot_owner_id = config.ownerId
  const deal = await client.createDeal(dealProps, contact.id)
  return {contactId: contact.id, dealId: deal.id, band: lead.band}
}

export type BookingSyncResult = {contactId: string; dealId: string; created: boolean}

/**
 * Cal.com "Church AI call" booked → contact marked booked, deal created or
 * moved to "Call booked". Only this path moves deals on booking, so the
 * Cal.com HubSpot app must stay disconnected (no double counting).
 */
export async function syncChurchBooking(
  client: HubSpotClient,
  config: HubSpotConfig,
  booking: {email: string; name?: string; startTime?: string; bookingUid?: string},
): Promise<BookingSyncResult> {
  const contactProps: Record<string, string> = {email: booking.email}
  if (booking.name) contactProps.firstname = booking.name.split(' ')[0]
  if (booking.startTime) contactProps.call_booked_at = new Date(booking.startTime).toISOString()
  const contact = await upsertContact(client, booking.email, contactProps)

  const deals = await client.findDealsForContact(contact.id, config.pipelineId)
  if (deals.length > 0) {
    const deal = deals[0]
    if (deal.stage !== config.stageCallBooked) {
      await client.updateDeal(deal.id, {dealstage: config.stageCallBooked})
    }
    return {contactId: contact.id, dealId: deal.id, created: false}
  }

  const dealProps: Record<string, string> = {
    dealname: `Church AI: ${booking.name?.trim() || booking.email}`,
    pipeline: config.pipelineId,
    dealstage: config.stageCallBooked,
  }
  if (config.ownerId) dealProps.hubspot_owner_id = config.ownerId
  const deal = await client.createDeal(dealProps, contact.id)
  return {contactId: contact.id, dealId: deal.id, created: true}
}

// ---------------------------------------------------------------------------
// Real client: HubSpot CRM v3 REST API.

/** HubSpot-defined association type id: deal → contact. */
const DEAL_TO_CONTACT = 3

export function createHubSpotHttpClient(
  token: string,
  fetchImpl: typeof fetch = fetch,
  baseUrl = 'https://api.hubapi.com',
): HubSpotClient {
  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetchImpl(`${baseUrl}${path}`, {
      method,
      headers: {'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json'},
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new Error(`HubSpot ${method} ${path} failed: ${res.status} ${text.slice(0, 300)}`)
    }
    return (res.status === 204 ? undefined : await res.json()) as T
  }

  type SearchResult = {results: Array<{id: string; properties: Record<string, string | null>}>}

  return {
    async findContactByEmail(email) {
      const r = await call<SearchResult>('POST', '/crm/v3/objects/contacts/search', {
        filterGroups: [{filters: [{propertyName: 'email', operator: 'EQ', value: email}]}],
        properties: ['email'],
        limit: 1,
      })
      return r.results[0] ? {id: r.results[0].id} : null
    },
    async createContact(properties) {
      const r = await call<{id: string}>('POST', '/crm/v3/objects/contacts', {properties})
      return {id: r.id}
    },
    async updateContact(id, properties) {
      await call('PATCH', `/crm/v3/objects/contacts/${id}`, {properties})
    },
    async findDealsForContact(contactId, pipelineId) {
      const r = await call<SearchResult>('POST', '/crm/v3/objects/deals/search', {
        filterGroups: [
          {
            filters: [
              {propertyName: 'associations.contact', operator: 'EQ', value: contactId},
              {propertyName: 'pipeline', operator: 'EQ', value: pipelineId},
              {propertyName: 'hs_is_closed', operator: 'EQ', value: 'false'},
            ],
          },
        ],
        properties: ['dealstage'],
        sorts: [{propertyName: 'createdate', direction: 'DESCENDING'}],
        limit: 5,
      })
      return r.results.map((d) => ({id: d.id, stage: d.properties.dealstage ?? ''}))
    },
    async createDeal(properties, contactId) {
      const r = await call<{id: string}>('POST', '/crm/v3/objects/deals', {
        properties,
        associations: [
          {
            to: {id: contactId},
            types: [{associationCategory: 'HUBSPOT_DEFINED', associationTypeId: DEAL_TO_CONTACT}],
          },
        ],
      })
      return {id: r.id}
    },
    async updateDeal(id, properties) {
      await call('PATCH', `/crm/v3/objects/deals/${id}`, {properties})
    },
  }
}

/** The client + config from env, or null when HubSpot isn't set up (sync is skipped). */
export function hubSpotFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): {client: HubSpotClient; config: HubSpotConfig} | null {
  const token = env.HUBSPOT_PRIVATE_APP_TOKEN
  const config = hubSpotConfigFromEnv(env)
  if (!token || !config) return null
  return {client: createHubSpotHttpClient(token), config}
}
