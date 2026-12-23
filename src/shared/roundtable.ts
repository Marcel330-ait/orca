import { z } from 'zod'
import { lazyZodSchema } from './schema/lazy-zod-schema'

const nameSchema = lazyZodSchema(() =>
  z
    .string()
    .trim()
    .min(1)
    .max(24)
    .regex(/^[\p{L}\p{N}_-]+$/u)
    .refine((value) => !/^(all|everyone)$/i.test(value))
)
export const setupSchema = lazyZodSchema(() =>
  z
    .strictObject({
      title: z.string().trim().min(1).max(60),
      names: z
        .array(nameSchema)
        .min(2)
        .max(4)
        .refine(
          (names) => new Set(names.map((value) => value.toLowerCase())).size === names.length
        ),
      mode: z.enum(['independent', 'discussion']),
      concurrency: z.number().int().min(1).max(4),
      rounds: z.number().int().min(1).max(5)
    })
    .refine((value) => value.mode !== 'independent' || value.rounds === 1)
)

export const commandSchema = lazyZodSchema(() =>
  z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('create'), setup: setupSchema }),
    z.strictObject({
      type: z.literal('send'),
      roomId: z.uuid(),
      id: z.uuid(),
      text: z.string().trim().min(1).max(8000)
    }),
    z.strictObject({ type: z.enum(['pause', 'resume', 'stop', 'export']), roomId: z.uuid() })
  ])
)

const receiptSchema = lazyZodSchema(() =>
  z.strictObject({
    threadId: z.string().trim().min(1),
    turnId: z.string().trim().min(1),
    model: z.string().trim().min(1)
  })
)
export const roomSchema = lazyZodSchema(() =>
  z.strictObject({
    id: z.uuid(),
    setup: setupSchema,
    members: z
      .array(z.strictObject({ id: z.uuid(), name: nameSchema }))
      .min(2)
      .max(4),
    status: z.enum(['running', 'paused', 'stopped']),
    createdAt: z.number(),
    posts: z.array(
      z.strictObject({
        id: z.uuid(),
        text: z.string(),
        at: z.number(),
        recipients: z.array(z.uuid())
      })
    ),
    deliveries: z.array(
      z
        .strictObject({
          id: z.uuid(),
          postId: z.uuid(),
          memberId: z.uuid(),
          round: z.number().int().positive(),
          status: z.enum([
            'queued',
            'starting',
            'received',
            'replied',
            'failed',
            'timed-out',
            'cancelled',
            'interrupted'
          ]),
          contextIds: z.array(z.string()),
          startedAt: z.number().optional(),
          receivedAt: z.number().optional(),
          endedAt: z.number().optional(),
          receipt: receiptSchema.optional(),
          answer: z.string().optional(),
          error: z.string().optional()
        })
        .refine((item) => {
          if (item.status === 'received' || item.status === 'replied') {
            if (!item.receipt || item.receivedAt === undefined) {
              return false
            }
          }
          return item.status === 'replied'
            ? Boolean(item.answer?.trim()) && item.endedAt !== undefined
            : item.answer === undefined
        })
    )
  })
)

export type Setup = z.infer<typeof setupSchema>
export type Command = z.infer<typeof commandSchema>
export type Room = z.infer<typeof roomSchema>
export type Member = Room['members'][number]
export type Post = Room['posts'][number]
export type Delivery = Room['deliveries'][number]
export type Receipt = z.infer<typeof receiptSchema>
export type State = { rooms: Room[]; error?: string }
export type RoundtableApi = {
  read(): Promise<State>
  dispatch(command: Command): Promise<void>
  subscribe(listener: (state: State) => void): () => void
}
export type Invoke = (input: {
  prompt: string
  signal: AbortSignal
  received: (receipt: Receipt) => void
}) => Promise<Receipt & { answer: string }>
