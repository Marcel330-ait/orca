import { z } from 'zod'
import { lazyZodSchema } from '../../shared/schema/lazy-zod-schema'
import { RoundtableProviderError } from './codex-errors'

const message = lazyZodSchema(() =>
  z.object({
    threadId: z.string(),
    turnId: z.string(),
    item: z.object({
      type: z.literal('agentMessage'),
      phase: z.enum(['final_answer', 'finalAnswer']).nullish(),
      text: z.string().trim().min(1)
    })
  })
)
const completion = lazyZodSchema(() =>
  z.object({
    threadId: z.string(),
    turn: z.object({ id: z.string(), status: z.string(), error: z.unknown().optional() })
  })
)
type Frame = z.infer<typeof message> | z.infer<typeof completion>

export function codexEvents() {
  // The reply and its notifications can arrive in the same stdout chunk, before turn/start resumes.
  const early: Frame[] = []
  let consume: ((frame: Frame) => void) | undefined
  const notify = (method: string, params?: unknown) => {
    const schema =
      method === 'item/completed' ? message : method === 'turn/completed' ? completion : null
    const frame = schema?.safeParse(params).data
    if (!frame) {
      return
    }
    if (consume) {
      consume(frame)
    } else if (early.length <= 64) {
      early.push(frame)
    }
  }

  function bind(threadId: string, turnId: string, signal: AbortSignal): Promise<string> {
    return new Promise((resolve, reject) => {
      const failed = () =>
        reject(new RoundtableProviderError('Codex did not return a verified final answer.'))
      if (consume || signal.aborted || early.length > 64) {
        failed()
        return
      }
      let answer: string | undefined
      signal.addEventListener('abort', failed, { once: true })
      consume = (frame) => {
        if (threadId !== frame.threadId) {
          return
        }
        if ('item' in frame) {
          if (turnId === frame.turnId) {
            answer = frame.item.text
          }
          return
        }
        if (turnId !== frame.turn.id) {
          return
        }
        signal.removeEventListener('abort', failed)
        if (frame.turn.status === 'completed' && frame.turn.error == null && answer) {
          resolve(answer)
        } else {
          failed()
        }
      }
      for (const frame of early) {
        consume(frame)
      }
      early.length = 0
    })
  }

  return { notify, bind }
}
