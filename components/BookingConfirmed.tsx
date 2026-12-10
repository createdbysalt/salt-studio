'use client'

import {attributionForDataLayer, readAttribution} from '@/lib/analytics/attribution'
import {pushToDataLayer} from '@/lib/analytics/gtm'
import {useEffect} from 'react'

/**
 * Fires the real conversion: Cal.com redirects here after a booking is made
 * (event setting "Redirect on booking", with "Forward parameters" on).
 *
 * Pushes `booking_confirmed` once per booking with the landing page and ad source,
 * which GTM sends to GA4 and to the Google Ads "Booked call" conversion.
 * No name or email goes into the dataLayer.
 */
export function BookingConfirmed() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const bookingId = params.get('uid') || params.get('bookingUid') || params.get('bookingId') || ''
    const dedupeKey = `salt_booked_${bookingId || 'no-id'}`
    try {
      if (bookingId && window.localStorage.getItem(dedupeKey)) return
    } catch {
      // Storage blocked: still count it once for this page load.
    }

    const stored = readAttribution()
    // If the visitor booked in a new tab, the session store is empty: fall back to
    // what Cal.com forwarded (the UTMs and metadata we put on the booking link).
    const fallback = {
      utm_source: params.get('utm_source') ?? undefined,
      utm_medium: params.get('utm_medium') ?? undefined,
      utm_campaign: params.get('utm_campaign') ?? undefined,
      utm_term: params.get('utm_term') ?? undefined,
      landing_page: params.get('metadata[landing_page]') ?? params.get('landing_page') ?? undefined,
      landing_segment:
        params.get('metadata[landing_segment]') ?? params.get('landing_segment') ?? undefined,
      gclid: params.get('metadata[gclid]') ?? undefined,
    }
    const attribution = stored?.landing_page || stored?.utm_source ? stored : fallback

    pushToDataLayer({
      event: 'booking_confirmed',
      booking_id: bookingId,
      event_type: params.get('eventTypeSlug') ?? params.get('type') ?? 'discovery',
      ...attributionForDataLayer(attribution),
    })

    try {
      if (bookingId) window.localStorage.setItem(dedupeKey, '1')
    } catch {
      // ignore
    }
  }, [])

  return null
}
