/**
 * Paid-traffic attribution for landing pages and booked calls.
 *
 * Captures the ad click (UTMs, gclid/gbraid/wbraid) and the landing page a visitor
 * arrived on, keeps it for the session, and decorates every Cal.com link so the
 * booking carries it: UTMs go in the query string (Cal.com records them on the
 * booking) and the landing page rides along as booking metadata.
 *
 * Storage: sessionStorage always (session only, no cookie). localStorage for
 * 30 days only when marketing consent is granted.
 *
 * Complements page-view-tracker.tsx, which already stores UTMs for page_view.
 */

import {hasConsentFor} from './consent'

export const AD_PARAMS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'gclid',
  'gbraid',
  'wbraid',
] as const

type AdParam = (typeof AD_PARAMS)[number]

export type Attribution = Partial<Record<AdParam, string>> & {
  landing_page?: string
  landing_segment?: string
  landing_path?: string
  referrer?: string
  captured_at?: string
}

export type LandingContext = {
  landing_page?: string | null
  landing_segment?: string | null
}

const KEY = 'salt_attribution'
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000

function safeParse(raw: string | null): Attribution | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as Attribution & {expires?: number}
    if (value.expires && value.expires < Date.now()) return null
    delete value.expires
    return value
  } catch {
    return null
  }
}

/** The visitor's current attribution for this session (or the last 30 days with consent). */
export function readAttribution(): Attribution | null {
  if (typeof window === 'undefined') return null
  try {
    return (
      safeParse(window.sessionStorage.getItem(KEY)) ?? safeParse(window.localStorage.getItem(KEY))
    )
  } catch {
    return null
  }
}

function saveAttribution(value: Attribution) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(value))
    if (hasConsentFor('marketing')) {
      window.localStorage.setItem(KEY, JSON.stringify({...value, expires: Date.now() + MAX_AGE_MS}))
    }
  } catch {
    // Storage blocked (private mode, quota): links still get today's URL params.
  }
}

/**
 * Record this visit. A new ad click (any UTM or click id in the URL) replaces the
 * stored one; a plain visit keeps it. Landing context is the last landing visited.
 */
export function captureAttribution(context: LandingContext = {}): Attribution {
  const url = new URL(window.location.href)
  const fromUrl: Attribution = {}
  for (const key of AD_PARAMS) {
    const value = url.searchParams.get(key)
    if (value) fromUrl[key] = value.slice(0, 200)
  }
  const isNewClick = Object.keys(fromUrl).length > 0
  const stored = readAttribution() ?? {}

  const next: Attribution = isNewClick
    ? {
        ...fromUrl,
        referrer: document.referrer || undefined,
        captured_at: new Date().toISOString(),
      }
    : {...stored}

  if (context.landing_page) {
    next.landing_page = context.landing_page
    next.landing_segment = context.landing_segment ?? undefined
    next.landing_path = url.pathname
  }
  if (!next.captured_at) next.captured_at = new Date().toISOString()

  saveAttribution(next)
  return next
}

export function isCalLink(href: string): boolean {
  return /(^|\/\/)(app\.)?cal\.com\//i.test(href)
}

/** Add the attribution to a Cal.com booking link without overwriting what is already there. */
export function decorateCalUrl(href: string, attribution: Attribution | null): string {
  if (!attribution || !isCalLink(href)) return href
  let url: URL
  try {
    url = new URL(href)
  } catch {
    return href
  }
  const setIfEmpty = (key: string, value?: string) => {
    if (value && !url.searchParams.get(key)) url.searchParams.set(key, value)
  }
  for (const key of [
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_term',
    'utm_content',
  ] as const) {
    setIfEmpty(key, attribution[key])
  }
  setIfEmpty('metadata[landing_page]', attribution.landing_page)
  setIfEmpty('metadata[landing_segment]', attribution.landing_segment)
  setIfEmpty('metadata[gclid]', attribution.gclid ?? attribution.gbraid ?? attribution.wbraid)
  return url.toString()
}

/** Flat, PII-free fields for the dataLayer. */
export function attributionForDataLayer(attribution: Attribution | null) {
  const a = attribution ?? {}
  return {
    landing_page: a.landing_page ?? '(none)',
    landing_segment: a.landing_segment ?? '(none)',
    first_utm_source: a.utm_source ?? '(direct)',
    first_utm_medium: a.utm_medium ?? '(none)',
    first_utm_campaign: a.utm_campaign ?? '(none)',
    first_utm_term: a.utm_term ?? '(none)',
    has_gclid: Boolean(a.gclid || a.gbraid || a.wbraid),
  }
}
