'use client'

import {
  attributionForDataLayer,
  captureAttribution,
  decorateCalUrl,
  isCalLink,
  readAttribution,
} from '@/lib/analytics/attribution'
import {pushToDataLayer} from '@/lib/analytics/gtm'
import {useEffect} from 'react'

/**
 * Mount on landing pages (with the page's slug and audience) and on the quiz
 * (without them). Captures the ad click and landing page, tells GTM which landing
 * this is, and decorates every Cal.com link at click time so the booking carries
 * the source. Renders nothing.
 */
export function LandingAttribution({
  slug,
  segment,
}: {
  slug?: string | null
  segment?: string | null
}) {
  useEffect(() => {
    const attribution = captureAttribution({landing_page: slug, landing_segment: segment})

    if (slug) {
      // Persistent dataLayer keys: every later tag (cta_click, schedule_call) can read them.
      pushToDataLayer({event: 'landing_view', ...attributionForDataLayer(attribution)})
    }

    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.(
        'a[href]',
      ) as HTMLAnchorElement | null
      if (!anchor || !isCalLink(anchor.href)) return
      const current = readAttribution()
      anchor.href = decorateCalUrl(anchor.href, current)
      pushToDataLayer({
        event: 'book_call_click',
        cta_text: anchor.textContent?.trim().slice(0, 80) ?? '',
        cta_location:
          anchor.dataset.ctaLocation ?? (anchor.hasAttribute('data-lp-cta') ? 'landing' : 'quiz'),
        ...attributionForDataLayer(current),
      })
    }

    // Capture phase so the href is rewritten before the browser follows it.
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [slug, segment])

  return null
}
