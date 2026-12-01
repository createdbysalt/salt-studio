/**
 * Cache tag for published Sanity content.
 *
 * `defineLive` also tags each query `sanity:<syncTag>`. Those tags come from
 * the Live Content API for that query result. A GROQ webhook cannot produce
 * them. `/api/revalidate` expires this tag, and `sanityFetch` adds it to every
 * fetch, so a publish clears the cached queries.
 */
export const SANITY_CACHE_TAG = 'sanity'
