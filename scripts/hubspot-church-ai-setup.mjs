#!/usr/bin/env node
/**
 * Creates the HubSpot pieces the church AI funnel needs: the "Church AI quiz"
 * property group, the contact properties, the deal properties and the
 * "Church AI" deal pipeline. Lists and workflows are built by hand
 * (steps in ~/Salt Studio/AI Implementation/04 Landing Page/03-hubspot-setup.md).
 *
 * DRY RUN BY DEFAULT. It reads the account, prints what exists and what it
 * would create, and writes nothing. Add --apply to create the missing pieces.
 * It never edits or deletes anything that already exists.
 *
 *   HUBSPOT_PRIVATE_APP_TOKEN=pat-... node scripts/hubspot-church-ai-setup.mjs
 *   HUBSPOT_PRIVATE_APP_TOKEN=pat-... node scripts/hubspot-church-ai-setup.mjs --apply
 *
 * Token scopes: crm.schemas.contacts.read/write, crm.schemas.deals.read/write,
 * crm.objects.contacts.read/write, crm.objects.deals.read/write.
 *
 * After --apply it prints the env vars to set in Vercel (pipeline + stage ids).
 */

const token = process.env.HUBSPOT_PRIVATE_APP_TOKEN
const apply = process.argv.includes('--apply')
if (!token) {
  console.error('Set HUBSPOT_PRIVATE_APP_TOKEN first.')
  process.exit(1)
}

async function hs(method, path, body) {
  const res = await fetch(`https://api.hubapi.com${path}`, {
    method,
    headers: {Authorization: `Bearer ${token}`, 'Content-Type': 'application/json'},
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`)
  return res.status === 204 ? null : res.json()
}

const GROUP = {name: 'church_ai_quiz', label: 'Church AI quiz', displayOrder: -1}
const opts = (...labels) => labels.map((l, i) => ({label: l, value: l, displayOrder: i}))
const bool = [
  {label: 'Yes', value: 'true', displayOrder: 0},
  {label: 'No', value: 'false', displayOrder: 1},
]
const enumProp = (name, label, labels) => ({name, label, type: 'enumeration', fieldType: 'select', options: opts(...labels)})
const boolProp = (name, label) => ({name, label, type: 'bool', fieldType: 'booleancheckbox', options: bool})
const text = (name, label) => ({name, label, type: 'string', fieldType: 'text'})
const dateTime = (name, label) => ({name, label, type: 'datetime', fieldType: 'date'})
const num = (name, label) => ({name, label, type: 'number', fieldType: 'number'})

// Values must match lib/crm/churchAiLead.ts exactly.
const CONTACT_PROPS = [
  text('church_name', 'Church name'),
  enumProp('church_role', 'Church role', ['Lead or executive pastor', 'Staff or admin', 'Volunteer']),
  enumProp('weekly_attendance', 'Weekly attendance', ['Under 75', '75 to 150', '150 to 500', '500+']),
  enumProp('paid_staff', 'Paid staff', ['0', '1', '2 to 8', '9+']),
  enumProp('top_time_drain', 'Top time drain', ['Communications', 'Guest follow-up', 'Volunteers', 'Sermon to the week', 'Admin and events', 'Just curious']),
  enumProp('start_timeline', 'Start timeline', ['Before Easter or 30 days', 'This quarter', 'Just exploring']),
  enumProp('budget_fit', 'Budget fit', ['Can approve', 'Board approval', 'Not right now']),
  num('quiz_score', 'Quiz score (0 to 100)'),
  enumProp('quiz_band', 'Quiz band', ['Hot', 'Warm', 'Cold']),
  boolProp('flag_volunteer', 'Flag: volunteer'),
  boolProp('flag_board_approval', 'Flag: board approval'),
  boolProp('flag_partner_tier', 'Flag: Partner tier (500+)'),
  boolProp('sms_opt_in', 'SMS opt-in'),
  dateTime('sms_opt_in_date', 'SMS opt-in date'),
  dateTime('quiz_completed_at', 'Quiz completed at'),
  dateTime('call_booked_at', 'Church AI call booked for'),
  text('utm_source', 'UTM source'),
  text('utm_medium', 'UTM medium'),
  text('utm_campaign', 'UTM campaign'),
  text('landing_page', 'Landing page'),
].map((p) => ({...p, groupName: GROUP.name}))

const DEAL_PROPS = [
  num('setup_fee', 'Setup fee'),
  num('monthly_care', 'Monthly care'),
  enumProp('payment_plan', 'Payment plan', ['Full', '3 × $900', 'Invoice / ACH']),
  {...dateTime('care_start_date', 'Care start date'), type: 'date'},
  {...dateTime('care_minimum_end_date', 'Care 6-month minimum ends'), type: 'date'},
].map((p) => ({...p, groupName: 'dealinformation'}))

// probability 1.0 = closed won, 0.0 = closed lost (HubSpot requires one of each).
const STAGES = [
  ['Quiz completed', '0.1'],
  ['Call booked', '0.2'],
  ['Showed', '0.4'],
  ['No-show', '0.1'],
  ['Proposal sent', '0.6'],
  ['Won: founding ($1,500 + $199/mo)', '1.0'],
  ['Won: standard ($2,500 + $250/mo)', '1.0'],
  ['Setup (14 days)', '1.0'],
  ['Handoff done', '1.0'],
  ['30-day check-in', '1.0'],
  ['Care active', '1.0'],
  ['Lost', '0.0'],
].map(([label, probability], i) => ({label, displayOrder: i, metadata: {probability}}))

async function ensureProps(objectType, wanted, withGroup) {
  const existing = new Set((await hs('GET', `/crm/v3/properties/${objectType}`)).results.map((p) => p.name))
  if (withGroup) {
    const groups = (await hs('GET', `/crm/v3/properties/${objectType}/groups`)).results.map((g) => g.name)
    if (groups.includes(GROUP.name)) console.log(`  = group ${GROUP.name} exists`)
    else if (apply) {
      await hs('POST', `/crm/v3/properties/${objectType}/groups`, GROUP)
      console.log(`  + group ${GROUP.name}`)
    } else console.log(`  would create group ${GROUP.name}`)
  }
  for (const p of wanted) {
    if (existing.has(p.name)) {
      console.log(`  = ${objectType}.${p.name} exists (left as is; check its options match)`)
    } else if (apply) {
      await hs('POST', `/crm/v3/properties/${objectType}`, p)
      console.log(`  + ${objectType}.${p.name}`)
    } else console.log(`  would create ${objectType}.${p.name}`)
  }
}

async function main() {
  console.log(apply ? 'APPLY: creating missing pieces' : 'DRY RUN: nothing will be written')
  const account = await hs('GET', '/account-info/v3/details').catch(() => null)
  if (account) console.log(`Account ${account.portalId} (${account.accountType ?? 'type unknown'})`)

  console.log('\nContact properties')
  await ensureProps('contacts', CONTACT_PROPS, true)
  console.log('\nDeal properties')
  await ensureProps('deals', DEAL_PROPS, false)

  console.log('\nPipelines')
  const pipelines = (await hs('GET', '/crm/v3/pipelines/deals')).results
  for (const p of pipelines) console.log(`  = ${p.label} (${p.id}), ${p.stages.length} stages`)
  let pipeline = pipelines.find((p) => p.label === 'Church AI')
  if (!pipeline) {
    if (!apply) console.log('  would create pipeline "Church AI" with 12 stages')
    else {
      try {
        pipeline = await hs('POST', '/crm/v3/pipelines/deals', {label: 'Church AI', displayOrder: 1, stages: STAGES})
        console.log(`  + pipeline Church AI (${pipeline.id})`)
      } catch (e) {
        console.error(`  ! could not create the pipeline. On HubSpot Free only 1 deal pipeline is allowed.\n    ${e.message}`)
      }
    }
  }
  if (pipeline) {
    const id = (label) => pipeline.stages.find((s) => s.label === label)?.id ?? '(missing)'
    console.log('\nSet these in Vercel (Production + Preview):')
    console.log(`HUBSPOT_CHURCH_PIPELINE_ID=${pipeline.id}`)
    console.log(`HUBSPOT_STAGE_QUIZ_COMPLETED=${id('Quiz completed')}`)
    console.log(`HUBSPOT_STAGE_CALL_BOOKED=${id('Call booked')}`)
    console.log('HUBSPOT_OWNER_ID_GABI=<from Settings > Users, or GET /crm/v3/owners>')
  }
}

main().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
