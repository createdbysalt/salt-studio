import {BookingConfirmed} from '@/components/BookingConfirmed'
import type {Metadata} from 'next'
import Link from 'next/link'

/**
 * Booking confirmation. Cal.com redirects here after someone books a call, so the
 * conversion fires on our own domain with the landing page and ad source attached
 * (see components/BookingConfirmed.tsx). Not for search.
 */
export const metadata: Metadata = {
  title: 'You are booked',
  robots: {index: false, follow: false},
}

export default function BookedPage() {
  return (
    <main className="page-chrome flex min-h-[80vh] flex-col items-center justify-center py-28 text-center">
      <p className="font-mono text-[12px] uppercase tracking-label text-foreground/50">
        Call booked
      </p>
      <h1 className="mt-4 text-display font-semibold text-foreground max-md:[font-size:clamp(2.05rem,8.2vw,2.5rem)]">
        You&apos;re booked.
      </h1>
      <p className="mt-8 max-w-[38ch] text-[clamp(1.05rem,2.1vw,1.4rem)] leading-snug text-foreground/70">
        The calendar invite is in your inbox. Bring one question you want answered, and we&apos;ll
        come ready for it.
      </p>
      <Link href="/work" className="btn-ghost mt-10">
        See our work while you wait
      </Link>
      <BookingConfirmed />
    </main>
  )
}
