/**
 * Puts the growth-plans VSL (wide 16:9 MP4 + poster) in the video hero of the
 * landing-growth-plans page. Uploads both files to Sanity, then patches the hero.
 *   npx sanity exec scripts/set-growth-plans-vsl.mjs --with-user-token            (dry run)
 *   COMMIT=1 npx sanity exec scripts/set-growth-plans-vsl.mjs --with-user-token   (writes)
 */
import fs from 'node:fs'
import {getCliClient} from 'sanity/cli'

const client = getCliClient({apiVersion: '2025-02-27'})
const DOC = 'landing-growth-plans'
const DIR = '/Users/mattmartins/Salt Studio/Marketing/growth-agency-products/vsl/motion/web/'
const doc = await client.getDocument(DOC)
if (!doc) throw new Error('no ' + DOC)
const draft = await client.getDocument('drafts.' + DOC)
const i = doc.sections.findIndex((s) => s._type === 'lpVideoHeroSection')
const hero = doc.sections[i]
console.log(
  'dataset',
  client.config().dataset,
  '| doc',
  DOC,
  '| draft exists:',
  Boolean(draft),
  '| hero index',
  i,
)
console.log(
  'current hero:',
  JSON.stringify({
    videoUrl: hero.videoUrl,
    videoShape: hero.videoShape,
    poster: hero.poster?.asset?._ref,
    posterTitle: hero.posterTitle,
    headline: hero.headline,
    ctaText: hero.ctaText,
  }),
)
console.log('page cta:', doc.ctaLabel, doc.ctaLink)
if (process.env.COMMIT !== '1') {
  console.log('DRY RUN, nothing written')
  process.exit(0)
}
const vid = await client.assets.upload(
  'file',
  fs.createReadStream(DIR + 'salt-studio-vsl-lead.mp4'),
  {
    filename: 'salt-studio-vsl-lead.mp4',
    contentType: 'video/mp4',
    title: 'Salt Studio VSL lead, growth plans (red line cut, Dec 2026)',
  },
)
const img = await client.assets.upload(
  'image',
  fs.createReadStream(DIR + 'salt-studio-vsl-poster.jpg'),
  {filename: 'salt-studio-vsl-poster.jpg', title: 'Salt Studio VSL poster, growth plans'},
)
console.log('uploaded', vid._id, vid.url, '|', img._id)
const base = `sections[_key=="${hero._key}"]`
await client
  .patch(DOC)
  .set({
    [`${base}.videoUrl`]: vid.url,
    [`${base}.videoShape`]: 'wide',
    [`${base}.poster`]: {
      _type: 'image',
      asset: {_type: 'reference', _ref: img._id},
      alt: 'How many new clients walked in last month? And how many of them came back?',
    },
    [`${base}.posterTitle`]: '',
  })
  .commit()
if (draft) console.log('NOTE: a draft exists and was not touched')
const after = (await client.getDocument(DOC)).sections[i]
console.log(
  'after:',
  JSON.stringify({
    videoUrl: after.videoUrl,
    videoShape: after.videoShape,
    poster: after.poster?.asset?._ref,
    posterTitle: after.posterTitle,
  }),
)
