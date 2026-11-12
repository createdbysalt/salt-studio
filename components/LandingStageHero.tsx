'use client'

import {HomeProjectSlider} from '@/components/HomeProjectSlider'
import type {LandingCta} from '@/components/LandingSections'
import {WordSwap, type SwapFace} from '@/components/motion/WordSwap'
import type {WorkProjectCard} from '@/components/ProjectGrid'
import {ArrowUpRight} from 'lucide-react'
import Link from 'next/link'
import {useMemo} from 'react'

const MAX_HERO_PROJECTS = 8

/**
 * Hybrid landing hero. Same building blocks as the homepage stage (WordSwap split
 * type over the HomeProjectSlider video strip), plus what a paid click needs on the
 * first screen: the sub-headline, the button and one proof line. The plain H1 is
 * for Google and screen readers; the split type is decorative.
 * The homepage's HomeHeroStage is left untouched.
 */
export function LandingStageHero({
  eyebrow,
  headline,
  subheadline,
  proofLine,
  primary,
  secondary,
  projects,
  cta,
}: {
  eyebrow?: string
  headline: string
  subheadline?: string
  proofLine?: string
  primary: SwapFace
  secondary: SwapFace
  projects: WorkProjectCard[]
  cta: LandingCta
}) {
  const roster = useMemo(
    () =>
      projects
        .filter((p) => p._id && (p.coverImage?.asset?._ref || p.videoUrl))
        .slice(0, MAX_HERO_PROJECTS),
    [projects],
  )
  const external = cta.href.startsWith('http')
  const buttonInner = (
    <>
      {cta.label}
      <ArrowUpRight aria-hidden className="h-3.5 w-3.5" strokeWidth={2.5} />
    </>
  )

  return (
    <section
      id="lp-hero"
      data-lp-stage-hero
      className="relative flex min-h-[100dvh] flex-col overflow-hidden bg-background"
    >
      <div className="relative flex min-h-[34dvh] flex-1 flex-col px-3 pt-[5.75rem] sm:px-4 sm:pt-[6.5rem]">
        {eyebrow ? (
          <p className="mb-3 font-mono text-[12px] uppercase tracking-label text-foreground/50">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="sr-only">{headline}</h1>
        <div
          aria-hidden
          className="flex min-h-0 flex-1 flex-col font-sans text-[clamp(1.4rem,6.4vw,5.4rem)] font-bold uppercase leading-[0.92] tracking-[-0.03em] text-foreground sm:text-[clamp(2.05rem,4.7vw,5.4rem)]"
        >
          <WordSwap primary={primary} secondary={secondary} />
        </div>
      </div>

      <div className="grid gap-5 px-3 pb-6 pt-5 sm:px-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end md:gap-10">
        {subheadline ? (
          <p className="max-w-[48ch] text-[clamp(1.05rem,1.6vw,1.2rem)] leading-relaxed text-foreground/75">
            {subheadline}
          </p>
        ) : (
          <span />
        )}
        <div className="flex flex-col items-start gap-3 md:items-end md:text-right">
          {external ? (
            <a
              href={cta.href}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-solid"
              data-lp-cta
              data-cta-location="hero"
            >
              {buttonInner}
            </a>
          ) : (
            <Link href={cta.href} className="btn-solid" data-lp-cta data-cta-location="hero">
              {buttonInner}
            </Link>
          )}
          {cta.subhead ? (
            <p className="max-w-[42ch] font-mono text-[12px] uppercase tracking-label text-foreground/40">
              {cta.subhead}
            </p>
          ) : null}
          {proofLine ? (
            <p className="max-w-[46ch] text-sm text-foreground/60">{proofLine}</p>
          ) : null}
        </div>
      </div>

      {roster.length > 0 ? (
        <div
          data-nav-surface="color"
          className="relative h-[min(30dvh,22rem)] shrink-0 overflow-x-clip sm:h-[min(38dvh,28rem)]"
        >
          <HomeProjectSlider projects={roster} autoplay bleed fillHeight />
        </div>
      ) : null}
    </section>
  )
}
