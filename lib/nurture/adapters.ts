import type {SanityClient} from 'next-sanity'
import type {Resend} from 'resend'
import type {NurtureMailer, NurtureStore} from './churchAiNurture'

/**
 * Real implementations of the nurture's mailer (Resend) and store (Sanity
 * quizSubmission documents). Kept apart from churchAiNurture.ts so the logic
 * can be tested with fakes.
 */

export function resendNurtureMailer(resend: Resend): NurtureMailer {
  return {
    async send(email) {
      const {data, error} = await resend.emails.send(email)
      if (error || !data)
        throw new Error(`Resend send failed: ${error?.message ?? 'no id returned'}`)
      return {id: data.id}
    },
    async cancel(id) {
      const {error} = await resend.emails.cancel(id)
      if (error) throw new Error(`Resend cancel failed: ${error.message}`)
    },
  }
}

export function sanityNurtureStore(client: SanityClient): NurtureStore {
  return {
    async findScheduled(email) {
      return client.fetch<Array<{docId: string; emailIds: string[]}>>(
        `*[_type == "quizSubmission" && lower(email) == lower($email) && nurture.status == "scheduled"]{
          "docId": _id,
          "emailIds": coalesce(nurture.emailIds, [])
        }`,
        {email},
      )
    },
    async emailForSubmission(docId) {
      return client.fetch<string | null>(`*[_type == "quizSubmission" && _id == $docId][0].email`, {
        docId,
      })
    },
    async markStopped(docId, reason) {
      await client
        .patch(docId)
        .set({
          'nurture.status': 'stopped',
          'nurture.stoppedReason': reason,
          'nurture.stoppedAt': new Date().toISOString(),
        })
        .commit()
    },
  }
}

/** Saves the scheduled ids on the submission that started the nurture. */
export async function saveScheduledNurture(
  client: SanityClient,
  docId: string,
  emailIds: string[],
) {
  await client
    .patch(docId)
    .set({nurture: {status: 'scheduled', emailIds, scheduledAt: new Date().toISOString()}})
    .commit()
}
