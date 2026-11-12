import type {LandingCta, LandingSectionOf} from '@/components/LandingSections'
import {LandingStageHero} from '@/components/LandingStageHero'
import {LineReveal} from '@/components/motion/LineReveal'
import {
  filterProjectsWithVideo,
  withWorkPosters,
  type WorkProjectCard,
} from '@/components/ProjectGrid'
import {sanityFetch} from '@/sanity/lib/live'
import {allProjectsQuery} from '@/sanity/lib/queries'
import {ArrowUpRight} from 'lucide-react'
import {stegaClean} from 'next-sanity'
import Link from 'next/link'

/**
 * Hybrid landing sections: homepage look, landing job.
 * lpStageHeroSection reuses the homepage stage pieces; lpClosingSection mirrors the
 * homepage's closing (stacked display lines, one sentence, the button).
 */

const clean = (value?: string | null) => (value ? stegaClean(value).trim() : '')

export async function LandingStageHeroSection({
  section,
  cta,
}: {
  section: LandingSectionOf<'lpStageHeroSection'>
  cta: LandingCta
}) {
  const picked: WorkProjectCard[] = (section.projects ?? [])
    .filter((project) => Boolean(project?._id) && project?.hidden !== true)
    .map((project) => ({
      _id: project!._id,
      title: project!.title ?? null,
      slug: project!.slug ?? null,
      coverImage: project!.coverImage ?? null,
      videoUrl: project!.videoUrl ?? null,
      year: project!.year ?? null,
      client: project!.client ?? null,
      comingSoon: project!.comingSoon ?? null,
    }))

  let source = picked
  if (source.length === 0) {
    // Same fallback as the homepage: the featured roster.
    const {data: allProjects} = await sanityFetch({query: allProjectsQuery})
    source = (allProjects ?? [])
      .filter((project) => project.featured === true)
      .map((project) => ({
        _id: project._id,
        title: project.title ?? null,
        slug: project.slug ?? null,
        coverImage: project.coverImage ?? null,
        videoUrl: project.videoUrl ?? null,
        year: project.year ?? null,
        client: project.client ?? null,
        comingSoon: project.comingSoon ?? null,
      }))
  }
  const projects = filterProjectsWithVideo(await withWorkPosters(source))

  const headline = clean(section.headline)
  const primary = {
    left: clean(section.splitPrimaryLeft) || headline,
    right: clean(section.splitPrimaryRight),
  }
  const secondary = {
    left: clean(section.splitSecondaryLeft) || primary.left,
    right: clean(section.splitSecondaryRight) || primary.right,
  }

  return (
    <LandingStageHero
      eyebrow={clean(section.eyebrow) || undefined}
      headline={headline}
      subheadline={clean(section.subheadline) || undefined}
      proofLine={clean(section.proofLine) || undefined}
      primary={primary}
      secondary={secondary}
      projects={projects}
      cta={cta}
    />
  )
}

export function LandingClosingSection({
  section,
  cta,
}: {
  section: LandingSectionOf<'lpClosingSection'>
  cta: LandingCta
}) {
  const lines = clean(section.displayLine)
    .split('.')
    .map((part) => part.trim())
    .filter(Boolean)
  if (lines.length === 0) return null
  const support = clean(section.support)
  const subhead = clean(section.subhead)
  const secondaryLabel = clean(section.secondaryLinkLabel)
  const secondaryHref = clean(section.secondaryLinkHref) || '/contact'
  const external = cta.href.startsWith('http')
  const buttonInner = (
    <>
      {cta.label}
      <ArrowUpRight aria-hidden className="h-3.5 w-3.5" strokeWidth={2.5} />
    </>
  )

  return (
    <section
      aria-label="Closing"
      className="page-chrome flex min-h-0 flex-col items-center justify-center border-t border-foreground/15 py-24 text-center sm:py-28 md:min-h-[85vh] md:py-32"
    >
      <LineReveal
        as="h2"
        className="text-display font-semibold text-foreground max-md:[font-size:clamp(2.05rem,8.2vw,2.5rem)]"
      >
        {lines.map((line) => (
          <span key={line} className="block">
            {line}.
          </span>
        ))}
      </LineReveal>

      {support ? (
        <LineReveal
          as="p"
          delay={0.22}
          className="mt-10 max-w-[38ch] px-1 text-[clamp(1.05rem,2.1vw,1.5rem)] font-normal leading-snug tracking-[-0.01em] text-foreground/70 md:mt-12"
        >
          {support}
        </LineReveal>
      ) : null}

      <div className="mt-10 flex flex-col items-center gap-3 md:mt-12">
        {external ? (
          <a
            href={cta.href}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-solid"
            data-lp-cta
            data-cta-location="closing"
          >
            {buttonInner}
          </a>
        ) : (
          <Link href={cta.href} className="btn-solid" data-lp-cta data-cta-location="closing">
            {buttonInner}
          </Link>
        )}
        {subhead ? (
          <p className="max-w-[42ch] font-mono text-[12px] uppercase tracking-label text-foreground/40">
            {subhead}
          </p>
        ) : null}
        {secondaryLabel ? (
          <Link
            href={secondaryHref}
            className="text-sm text-foreground/60 underline underline-offset-4"
          >
            {secondaryLabel}
          </Link>
        ) : null}
      </div>
    </section>
  )
}
