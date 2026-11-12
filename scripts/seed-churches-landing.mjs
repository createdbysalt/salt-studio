/**
 * Seed the churches landing page: /churches (landingPage document `landing-churches`)
 * into Sanity (project jkqf2ng5 / production).
 *
 * Hybrid layout (Matt, 2026-11-12): the homepage look (lpStageHeroSection, the
 * homepage stage with church copy, and lpClosingSection, the homepage closing)
 * around the landing conversion sections. Built for the Google Search ads on
 * "church website design" and close terms.
 *
 * Copy: Salt Studio/Marketing/churches-landing/06-copy-v2.md, with Matt's calls:
 *   - no price anywhere on the page (no Price section, no numbers in the FAQ)
 *   - VIVA Church numbers approved (4x, +415%)
 *   - every button goes straight to Cal.com (no church quiz is published yet)
 *   - "website only" is welcome, because the search ads target people who want a website
 * No dashes in copy.
 *
 * The homepage is not touched. Production renders nothing at /churches until the
 * feat/churches-landing branch (which teaches the site the landingPage type) is merged.
 *
 * DRY RUN by default. COMMIT=1 to write.
 *   npx sanity exec scripts/seed-churches-landing.mjs --with-user-token
 *   COMMIT=1 npx sanity exec scripts/seed-churches-landing.mjs --with-user-token
 */
import {getCliClient} from 'sanity/cli'

const COMMIT = process.env.COMMIT === '1'
const client = getCliClient({apiVersion: '2025-02-27'})

const ref = (id, key) => ({_type: 'reference', _ref: id, ...(key ? {_key: key} : {})})
const PROJECTS = {
  vivaChurch: 'f50052c4-fb0a-4c7b-affd-5e4c2d9722eb',
  oneYouth: '9a14bf2a-764f-4827-abd2-53b537e31e97',
  mfiCanada: 'project-mfi-canada',
  vivaCollege: 'd40dbf53-9835-4483-abcc-c675bbf9e0b5',
}
const LIFEWAY =
  'https://research.lifeway.com/2023/11/09/church-switchers-identify-factors-behind-their-decision-expect-a-lot-from-new-congregation/'

const doc = {
  _id: 'landing-churches',
  _type: 'landingPage',
  title: 'Churches (hybrid landing page, church website search ads)',
  slug: {_type: 'slug', current: 'churches'},
  audience: 'churches',
  ctaLabel: 'Book a call',
  ctaLink: 'https://cal.com/createdbysalt/discovery',
  ctaSubhead: 'Free, 15 minutes, no pressure.',
  hideNav: true,
  stickyMobileCta: true,
  // The site layout appends "| Salt Studio" to every title.
  seoTitle: 'Church Website Design for First-Time Guests',
  seoDescription:
    'We build your church website around Plan a Visit, run the ads that help new families find you, and hand your team the follow-up. No annual contract.',
  speakableSummary:
    'Salt Studio builds church websites around Plan a Visit, runs the local ads that help new families find the church, and hands the welcome team a ready follow-up. No annual contract.',
  sections: [
    {
      _type: 'lpStageHeroSection',
      _key: 'hero',
      enabled: true,
      eyebrow: 'For churches and ministries in the US and Canada',
      headline: 'Church Website Design for First-Time Guests',
      splitPrimaryLeft: 'Church\nwebsites',
      splitPrimaryRight: 'for first-time\nguests.',
      splitSecondaryLeft: 'Found.\nWelcomed.',
      splitSecondaryRight: 'Followed up\nby Monday.',
      subheadline:
        'We build your church website around Plan a Visit, run the ads that help new families find you, and hand your team the follow-up.',
      proofLine: 'Trusted by VIVA Church, One Youth Conference and MFI Canada.',
      projects: [
        ref(PROJECTS.vivaChurch, 'p1'),
        ref(PROJECTS.oneYouth, 'p2'),
        ref(PROJECTS.mfiCanada, 'p3'),
        ref(PROJECTS.vivaCollege, 'p4'),
      ],
    },
    {
      _type: 'lpProblemSection',
      _key: 'problem',
      enabled: true,
      headline: 'The family that came on Easter',
      scene:
        "Easter Sunday. A young family finds seats near the back. The kids make it through worship. Someone smiles at them on the way out.\n\nNobody gets their names.\n\nMonday, the staff meeting goes over the numbers. Great Sunday. But nobody can say who was new, how they heard about you, or how to reach them. They don't come back, and no one ever knew they were there.",
      pains: [
        'New families move in a few miles away and never find you.',
        "You've boosted posts and still can't tell if anyone came.",
        'The website depends on the one volunteer who knows how to edit it.',
      ],
      statLine:
        'Of churchgoers who switched churches, 37% used church websites to research their options, up from 21% in 2006.',
      statSourceLabel: 'Lifeway Research, 2023',
      statSourceUrl: LIFEWAY,
      closingLine:
        "You don't need a prettier website. You need new people finding you, and a reason for them to come back.",
    },
    {
      _type: 'lpSystemSection',
      _key: 'system',
      enabled: true,
      systemName: 'The Front Door Plan',
      headline: 'Found, welcomed, followed up',
      bridgeLine:
        'Yes, we build the website. But the website is the front door, not the whole house. What brings people in, and brings them back, is three things working together.',
      parts: [
        {
          _type: 'lpSystemPart',
          _key: 'found',
          title: 'Get found',
          body: 'Google and Meta ads that reach people within a few miles of your church and send them straight to your Plan a Visit page. If your church qualifies for Google Ad Grants, we apply for those too: up to $10,000 a month in free search ads.',
        },
        {
          _type: 'lpSystemPart',
          _key: 'welcomed',
          title: 'Get welcomed',
          body: "A website built around one thing: planning a visit. Service times, where to park, what happens with the kids, and a short form so your team knows who's coming before Sunday.",
        },
        {
          _type: 'lpSystemPart',
          _key: 'followed',
          title: 'Get followed up',
          body: 'A welcome follow-up written for your team, ready to send the week a guest visits. The first few Sundays are the whole window.',
          statLine:
            '71% of people who switched churches decided to attend regularly within three visits or fewer (Lifeway Research, 2023).',
        },
      ],
      closingLine: 'One plan, not a prettier site.',
    },
    {
      _type: 'lpProofSection',
      _key: 'proof',
      enabled: true,
      headline: 'What this looks like for churches like yours',
      cases: [
        {
          _type: 'lpProofCase',
          _key: 'viva',
          title: 'VIVA Church: a new front door after 31 years',
          body: 'A 31-year-old church with a new name and a site built around three steps: plan a visit, give, belong. 415% more new visitors from the web, and seven non-technical people publishing on their own.',
          number: '4x',
          numberLabel: 'people discovering VIVA each year',
          project: ref(PROJECTS.vivaChurch),
        },
        {
          _type: 'lpProofCase',
          _key: 'oneyouth',
          title: 'One Youth Conference: more first-timers who came back',
          body: 'A rebrand, a website and a live conference app shipped in 3 days for 2,000 attendees. We ran the ads and the follow-up across four campuses.',
          number: '+21%',
          numberLabel: 'registrations year over year',
          project: ref(PROJECTS.oneYouth),
        },
        {
          _type: 'lpProofCase',
          _key: 'mfi',
          title: 'MFI Canada: a national network, one admin',
          body: 'A new brand and a site one admin runs. Sign-ups run through Planning Center.',
          number: '20 min',
          numberLabel: 'to publish a conference page, down from 5 days',
          project: ref(PROJECTS.mfiCanada),
        },
      ],
    },
    {
      _type: 'lpCtaSection',
      _key: 'cta1',
      enabled: true,
      headline: 'Want to see what this could look like for your church?',
      subhead: 'Free, 15 minutes, no pressure.',
    },
    {
      _type: 'lpProcessSection',
      _key: 'process',
      enabled: true,
      headline: 'Your first 90 days',
      steps: [
        [
          's1',
          'Week 1',
          'One call and an Ad Grants check',
          'We learn your church and your Sundays, and check whether you qualify for Google Ad Grants.',
        ],
        [
          's2',
          'Weeks 2 to 4',
          'Your website and Plan a Visit page',
          'We build it, connect the form (to Planning Center if you use it), and count every sign-up.',
        ],
        [
          's3',
          'Week 4',
          'Ads go live',
          'Google and Meta ads start reaching people near your church. You set the budget.',
        ],
        [
          's4',
          'Week 5',
          'The follow-up is in your hands',
          'Your team gets the welcome follow-up, already written, and we walk through who sends what.',
        ],
        [
          's5',
          'Every Monday',
          'The five-minute check',
          'One person marks which Plan a Visit guests actually came.',
        ],
        [
          's6',
          'Monthly, then day 90',
          'Your report, your call',
          'A guest report shows sign-ups, confirmed guests, and the ads that brought them. At day 90 you decide whether to keep going.',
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
      _type: 'lpMeasurementSection',
      _key: 'measure',
      enabled: true,
      headline: "What you'll know every month",
      intro:
        "Right now you know how many came on Sunday, not who was new or what brought them. Here's what changes.",
      bullets: [
        [
          'm1',
          'Every Plan a Visit sign-up, and the ad that brought it.',
          'Tracked automatically. No spreadsheet.',
        ],
        [
          'm2',
          'Which of those guests actually came.',
          'Your welcome team confirms it in a five-minute check every Monday.',
        ],
        [
          'm3',
          'How walk-ins heard about you.',
          'One line on your welcome card: "How did you hear about us?"',
        ],
      ].map(([_key, lead, text]) => ({_type: 'lpMeasurementBullet', _key, lead, text})),
      limitsLine:
        "We won't promise you an attendance percentage. We report sign-ups and guests your team confirmed. Real people, not estimates.",
    },
    {
      _type: 'lpFitSection',
      _key: 'fit',
      enabled: true,
      headline: 'Is this for your church?',
      goodFitLabel: 'A good fit if',
      goodFitPoints: [
        'New guests matter this year, not someday.',
        'One person can spend five minutes each Monday.',
        'You have a modest ad budget, or you qualify for Ad Grants.',
      ],
      notFitLabel: 'Not a fit if',
      notFitPoints: [
        'Nobody can own the Monday check. Without it, no one knows who came.',
        "You're hoping ads alone will fill the room. Ads bring people to the door. Your welcome brings them back.",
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
        "Matt builds your Plan a Visit page, runs your ads and sends your report. He's served as a youth pastor, so he knows what Monday feels like.",
      ],
    },
    {
      _type: 'lpCtaSection',
      _key: 'cta2',
      enabled: true,
      headline: 'Taking this to your board? Start with a call.',
      subhead: "We'll follow up with a one-page summary they can read in five minutes.",
    },
    {
      _type: 'lpFaqSection',
      _key: 'faq',
      enabled: true,
      faq: {
        _type: 'faq',
        title: 'Questions churches ask us',
        items: [
          [
            'q1',
            'Can you just build our church website?',
            "Yes. If a new website is what you need right now, we build it around Plan a Visit so it's ready the day you want more guests. You can add the ads and the follow-up whenever your church is ready.",
          ],
          [
            'q2',
            'How much does a church website cost?',
            'It depends on what your church needs: a new website, a Plan a Visit page, ads, or all three. On the call we scope it with you and send a fixed price in writing. No annual contract, and you set your own ad budget.',
          ],
          [
            'q3',
            "What's the catch?",
            "There isn't one, but there is a condition. The plan only works if someone at your church spends five minutes every Monday marking which guests came. We can bring people to the door and count them. Your welcome team is what brings them back, and we'll write every message they send.",
          ],
          [
            'q4',
            'Do we need a new church website?',
            "Not always. You can start with a Plan a Visit page that works alongside the site you already have. If your current site is hard to update or sends guests in circles, we rebuild it around Plan a Visit. On the call, we'll tell you honestly which one you need.",
          ],
          [
            'q5',
            'Can our volunteers update the website?',
            'Yes. We build it so the people you already have can publish on their own, and we train them before we hand it over. At VIVA Church, seven people with no technical background publish updates themselves. Nobody has to wait on us to change a service time.',
          ],
          [
            'q6',
            'Who owns the website and the guest list?',
            'Your church owns both. The website, the domain, and every name that comes through your Plan a Visit page belong to you, not to us. If you ever stop working with us, all of it stays with your church.',
          ],
          [
            'q7',
            'Can churches get Google Ad Grants?',
            "Yes, if your church is a registered charity. Qualifying churches can get up to $10,000 a month in free Google search ads. In the US, that means IRS recognized 501(c)(3) status or your denomination's group exemption. In Canada, it means a registered charity. We check eligibility and handle the application.",
          ],
          [
            'q8',
            'Does it work with Planning Center?',
            "Yes. Your Plan a Visit and sign-up forms can run through Planning Center, so new guests land where your team already works. We've done this for MFI Canada. Church Center events and giving can also sit right on your website.",
          ],
          [
            'q9',
            'How do you know if anyone actually came?',
            'You see every Plan a Visit sign-up and which ad brought it, tracked automatically. Each Monday, someone on your welcome team spends five minutes confirming which of those guests showed up. Walk-ins are counted through a "how did you hear about us" line on your welcome card.',
          ],
          [
            'q10',
            'We tried boosting Facebook posts. Why is this different?',
            "A boosted post tells you how many people saw it. It can't tell you who came on Sunday. Here, every ad sends people to a Plan a Visit page with one clear next step, each sign-up is tracked back to the ad that brought it, and your team follows up so guests come back.",
          ],
          [
            'q11',
            "Is our guests' information kept private?",
            'Yes. Your guest list belongs to your church, and we never sell or share it. Your ads reach people by location, like families within a few miles of your building, and never target anyone by faith.',
          ],
          [
            'q12',
            'How do we get our board to approve this?',
            "Bring them a fixed plan. After our call, we send a one-page summary with the scope, the timeline and the price, written so your board can read it in five minutes. There's no annual contract.",
          ],
        ].map(([_key, question, answer]) => ({_type: 'faqItem', _key, question, answer})),
      },
    },
    {
      _type: 'lpClosingSection',
      _key: 'closing',
      enabled: true,
      displayLine: 'Found. Welcomed. Followed up.',
      support: "Let's help the next new family find your church, and come back the Sunday after.",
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
