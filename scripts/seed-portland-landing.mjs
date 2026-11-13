/**
 * Seed the Portland web design landing page: /portland-web-design
 * (landingPage document `landing-portland-web-design`) into Sanity (jkqf2ng5 / production).
 *
 * Hybrid layout, same as /churches (Matt, 2026-11-13): the homepage look
 * (lpStageHeroSection with the featured project strip, lpClosingSection) around the
 * landing conversion sections. Built for the local Google Search campaign
 * google_search_salt-websites-portland_202611 ("web design portland", "near me").
 *
 * Rules: no prices on the page; only verified proof (VIVA Church, One Youth
 * Conference, MFI Canada, same lines as /churches); no dashes in copy. The homepage
 * is not touched. Nothing renders in production until the landing branch is merged.
 *
 * DRY RUN by default. COMMIT=1 to write.
 *   npx sanity exec scripts/seed-portland-landing.mjs --with-user-token
 *   COMMIT=1 npx sanity exec scripts/seed-portland-landing.mjs --with-user-token
 */
import {getCliClient} from 'sanity/cli'

const COMMIT = process.env.COMMIT === '1'
const client = getCliClient({apiVersion: '2025-02-27'})

const ref = (id, key) => ({_type: 'reference', _ref: id, ...(key ? {_key: key} : {})})
const PROJECTS = {
  vivaChurch: 'f50052c4-fb0a-4c7b-affd-5e4c2d9722eb',
  oneYouth: '9a14bf2a-764f-4827-abd2-53b537e31e97',
  mfiCanada: 'project-mfi-canada',
}

const doc = {
  _id: 'landing-portland-web-design',
  _type: 'landingPage',
  title: 'Portland web design (hybrid landing page, local search ads)',
  slug: {_type: 'slug', current: 'portland-web-design'},
  audience: 'businesses',
  ctaLabel: 'Book a call',
  ctaLink: 'https://cal.com/createdbysalt/discovery',
  ctaSubhead: 'Free, 15 minutes, no pressure.',
  hideNav: true,
  stickyMobileCta: true,
  // The site layout appends "| Salt Studio" to every title.
  seoTitle: 'Portland Web Design Studio',
  seoDescription:
    'A Portland web design studio building websites that turn visitors into calls, simple enough your team can update them without a developer.',
  speakableSummary:
    'Salt Studio is a web design studio in Portland, Oregon. It builds websites around one action, like a call or a booking, that the client team can update without a developer.',
  sections: [
    {
      _type: 'lpStageHeroSection',
      _key: 'hero',
      enabled: true,
      eyebrow: 'Web design studio in Portland, Oregon',
      headline: 'Portland Web Design Studio',
      splitPrimaryLeft: 'Portland\nweb design,',
      splitPrimaryRight: 'built to\nsell.',
      splitSecondaryLeft: 'Simple to\nrun.',
      splitSecondaryRight: 'Yours to\nkeep.',
      subheadline:
        'A small studio in Portland, Oregon. We design and build websites that turn visitors into calls, simple enough your team can keep them current without a developer.',
      proofLine: 'Trusted by VIVA Church, One Youth Conference and MFI Canada.',
      // No projects picked: the strip uses the featured roster, like the homepage.
    },
    {
      _type: 'lpProblemSection',
      _key: 'problem',
      enabled: true,
      headline: 'Your website should bring in calls',
      scene:
        'Someone in Beaverton needs what you do. They search, find your site on their phone, and wait for it to load. The menu hides the one thing they came for.\n\nThey hit back and call the next name on the list. You never knew they were there.',
      pains: [
        "The site looks dated, so you don't send people to it.",
        'Every small change waits on a developer or a favor.',
        'Nobody can tell you which visits turned into calls.',
      ],
      closingLine:
        "You don't need more pages. You need a site that does one job: turn the right visitor into a call.",
    },
    {
      _type: 'lpSystemSection',
      _key: 'system',
      enabled: true,
      systemName: 'How we build it',
      headline: 'Built to sell, simple to run',
      bridgeLine:
        'Your website is the first conversation most people have with you. We build it around the one action you want, and make it easy for your team to keep it true.',
      parts: [
        {
          _type: 'lpSystemPart',
          _key: 'action',
          title: 'Built around one action',
          body: 'Every page points to the next step you want: a call, a booking, a quote. No dead ends, no guessing where to click.',
        },
        {
          _type: 'lpSystemPart',
          _key: 'simple',
          title: 'Simple to run',
          body: 'Your team edits text, photos and pages on its own, without a developer or the fear of breaking it.',
        },
        {
          _type: 'lpSystemPart',
          _key: 'measured',
          title: 'Measured from day one',
          body: 'Every form, call and booking is tracked, so you know which visits became clients.',
        },
      ],
      closingLine: 'One site, one job, done well.',
    },
    {
      _type: 'lpProofSection',
      _key: 'proof',
      enabled: true,
      headline: 'What this looks like in practice',
      cases: [
        {
          _type: 'lpProofCase',
          _key: 'viva',
          title: 'VIVA Church: a new front door after 31 years',
          body: 'A new name and a site built around three steps: plan a visit, give, belong. 415% more new visitors from the web, and seven non-technical people publishing on their own.',
          number: '4x',
          numberLabel: 'people discovering VIVA each year',
          project: ref(PROJECTS.vivaChurch),
        },
        {
          _type: 'lpProofCase',
          _key: 'oneyouth',
          title: 'One Youth Conference: a site, an app and the ads',
          body: 'A rebrand, a website and a live conference app shipped in 3 days for 2,000 attendees, with the ads and the follow-up run across four campuses.',
          number: '+21%',
          numberLabel: 'registrations year over year',
          project: ref(PROJECTS.oneYouth),
        },
        {
          _type: 'lpProofCase',
          _key: 'mfi',
          title: 'MFI Canada: a national network, one admin',
          body: 'A new brand and a site one admin runs. Sign-ups run through the tools the team already uses.',
          number: '20 min',
          numberLabel: 'to publish a new event page, down from 5 days',
          project: ref(PROJECTS.mfiCanada),
        },
      ],
    },
    {
      _type: 'lpCtaSection',
      _key: 'cta1',
      enabled: true,
      headline: 'Want to see what your site could look like?',
      subhead: 'Free, 15 minutes, no pressure.',
    },
    {
      _type: 'lpProcessSection',
      _key: 'process',
      enabled: true,
      headline: 'How it works',
      steps: [
        [
          's1',
          'Call',
          'A 15-minute call',
          'We learn what you sell, who buys it, and what the site has to do.',
        ],
        [
          's2',
          'Plan',
          'One plan, in writing',
          'You get the page list, the main action and the timeline before anything is built.',
        ],
        [
          's3',
          'Design',
          'Design you approve',
          'We design the key pages first, so you see it before we build it.',
        ],
        [
          's4',
          'Build',
          'Build and connect',
          'We build it, connect your forms, booking and analytics, and test every path on a phone.',
        ],
        [
          's5',
          'Launch',
          'Launch and hand off',
          'We launch, train your team to update it, and hand you every login.',
        ],
        [
          's6',
          'After',
          'Your call',
          'Keep us for updates and growth, or run it yourself. It is yours either way.',
        ],
      ].map(([_key, timeframe, label, body]) => ({
        _type: 'lpProcessStep',
        _key,
        timeframe,
        label,
        body,
      })),
    },
    {
      _type: 'lpFitSection',
      _key: 'fit',
      enabled: true,
      headline: 'Is this a fit?',
      goodFitLabel: 'A good fit if',
      goodFitPoints: [
        'You want a site that brings in calls or bookings, not one that only looks nice.',
        'Someone on your team can own simple updates.',
        "You're in the Portland area, or happy to work with a Portland studio.",
      ],
      notFitLabel: 'Not a fit if',
      notFitPoints: [
        'You need a template site live by tomorrow.',
        "You're shopping for the lowest price. We're a better fit when the site has a job to do.",
      ],
    },
    {
      _type: 'lpTeamSection',
      _key: 'team',
      enabled: true,
      headline: "Who you'll work with",
      people: [ref('person-gabi', 'gabi'), ref('person-matt', 'matt')],
      roles: [
        'Gabi designs and builds your website.',
        'Matt sets up your tracking and the ads that send people to it.',
      ],
    },
    {
      _type: 'lpCtaSection',
      _key: 'cta2',
      enabled: true,
      headline: 'Talk to the people who build it.',
      subhead: 'Free, 15 minutes, no pressure.',
    },
    {
      _type: 'lpFaqSection',
      _key: 'faq',
      enabled: true,
      faq: {
        _type: 'faq',
        title: 'Questions we hear from Portland teams',
        items: [
          [
            'q1',
            'How much does a website cost?',
            'It depends on the pages, the content and what the site needs to connect to. On the call we scope it with you and send a fixed price in writing, so there are no surprises.',
          ],
          [
            'q2',
            'Can our team update the site?',
            'Yes. We build it so the people you already have can change text, photos and pages on their own, and we train them before we hand it over. At VIVA Church, seven people with no technical background publish updates themselves.',
          ],
          [
            'q3',
            'Who owns the website?',
            'You do. The site, the domain and every account are yours from day one. If you ever stop working with us, everything stays with you.',
          ],
          [
            'q4',
            'Do we need a full redesign?',
            "Not always. Sometimes the fastest win is a better homepage and one page built for your main offer. On the call we'll tell you honestly what to fix first.",
          ],
          [
            'q5',
            'Do you only work with Portland businesses?',
            "No. We're based in Portland, Oregon, and work with teams across the US and Canada.",
          ],
          [
            'q6',
            'Can you connect booking, forms and our tools?',
            'Yes. Forms, calendars, payments and the tools you already use can be wired in, and every form and booking is tracked so you can see what brings in clients.',
          ],
          [
            'q7',
            'Do you also run ads?',
            'Yes. If you want more people on the site, we set up and run Google and Meta ads that send them straight to the page built to convert them.',
          ],
          [
            'q8',
            'How do we start?',
            "Book a 15-minute call. Tell us what you sell and what the site has to do, and we'll follow up with a plan and a fixed price.",
          ],
        ].map(([_key, question, answer]) => ({_type: 'faqItem', _key, question, answer})),
      },
    },
    {
      _type: 'lpClosingSection',
      _key: 'closing',
      enabled: true,
      displayLine: 'Built to sell. Simple to run. Yours to keep.',
      support: "Let's build the site your next client finds first.",
      subhead: 'Free, 15 minutes, no pressure.',
      secondaryLinkLabel: 'Prefer to email first? Send us a note.',
      secondaryLinkHref: '/contact',
    },
  ],
}

if (!COMMIT) {
  console.log('DRY RUN. Would createOrReplace:', doc._id, `(${doc.sections.length} sections)`)
  console.log(doc.sections.map((s) => `  ${s._key}: ${s._type}`).join('\n'))
  process.exit(0)
}

const result = await client.createOrReplace(doc)
console.log('Wrote', result._id, 'rev', result._rev)
