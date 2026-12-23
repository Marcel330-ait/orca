import { z } from 'zod'
import { codexStructuredPermissionPolicy } from '../../shared/agent-launch/permissions/codex-permission-policy'
import type { Invoke } from '../../shared/roundtable'
import { lazyZodSchema } from '../../shared/schema/lazy-zod-schema'
import { resolveExecutableCommandAsync } from '../../shared/shell/command-resolution/node-cli-command-async-resolution'
import { CODEX_SHORT_LIVED_PROBE_APP_SERVER_ARGS } from '../codex-cli/codex-read-only-app-server-args'
import {
  runCodexAppServerSession,
  type CodexAppServerRpc
} from '../codex/app-server/codex-app-server-session'
import {
  codexReadOnlyMcpOff,
  codexReadOnlyThreadConfig
} from '../codex/structured/prompts/codex-structured-read-only'
import { RoundtableProviderError } from './codex-errors'
import { codexEvents } from './codex-events'

const account = lazyZodSchema(() => z.object({ account: z.object({ type: z.literal('chatgpt') }) }))
const config = lazyZodSchema(() =>
  z.object({
    config: z.object({
      notify: z.array(z.string()).max(0).nullish(),
      model_provider: z.literal('openai').nullish(),
      model_providers: z.object({ openai: z.never().optional() }).nullish(),
      openai_base_url: z
        .enum(['https://api.openai.com/v1', 'https://api.openai.com/v1/'])
        .nullish(),
      chatgpt_base_url: z
        .enum(['https://chatgpt.com/backend-api', 'https://chatgpt.com/backend-api/'])
        .nullish()
    })
  })
)
const thread = lazyZodSchema(() =>
  z.object({
    thread: z.object({
      id: z.string().min(1),
      modelProvider: z.literal('openai').optional(),
      ephemeral: z.literal(true)
    }),
    model: z.string().min(1),
    modelProvider: z.literal('openai'),
    sandbox: z.object({ type: z.literal('readOnly'), networkAccess: z.literal(false).optional() }),
    approvalPolicy: z.literal('on-request'),
    approvalsReviewer: z.literal('user')
  })
)
const turn = lazyZodSchema(() =>
  z.object({
    threadId: z.string().optional(),
    turn: z.object({ id: z.string().min(1) })
  })
)

const credentialOverrides = [
  'OPENAI_API_KEY',
  'CODEX_API_KEY',
  'CODEX_ACCESS_TOKEN',
  'OPENAI_BASE_URL',
  'OPENAI_FEDERATION_RULE_ID',
  'OPENAI_IDENTITY_TOKEN_FILE',
  'OPENAI_IDENTITY_TOKEN_SOURCE',
  'OPENAI_SPIFFE_AUDIENCE',
  'OPENAI_SPIFFE_ID'
]

async function replyConfig(rpc: CodexAppServerRpc, cwd: string) {
  // Validate the same effective config that Orca uses to disable MCP servers.
  const off = await codexReadOnlyMcpOff(
    {
      request: async (...args) => {
        const response = await rpc.request(...args)
        if (!config.safeParse(response).success) {
          throw new RoundtableProviderError('Unsupported Codex provider configuration.')
        }
        return response
      }
    },
    cwd
  ).catch(() => {
    throw new RoundtableProviderError('Cannot verify the OpenAI provider or disable Codex tools.')
  })
  return { ...codexReadOnlyThreadConfig('reply-only'), ...off }
}

export function codexProvider(cwd: string): Invoke {
  return async ({ prompt, signal, received }) => {
    try {
      const command = await resolveExecutableCommandAsync('codex', { signal })
      if (!command) {
        throw new RoundtableProviderError('Install Codex CLI and sign in with ChatGPT.')
      }
      const events = codexEvents()
      return await runCodexAppServerSession(
        {
          command,
          cliPath: command,
          args: [
            '-c',
            'features.hooks=false',
            '-c',
            'notify=[]',
            ...CODEX_SHORT_LIVED_PROBE_APP_SERVER_ARGS
          ],
          cwd,
          envToDelete: credentialOverrides,
          experimentalApi: true,
          timeoutMs: null,
          signal,
          treeKillOnFinish: true,
          onNotification: events.notify
        },
        async (rpc) => {
          const threadConfig = await replyConfig(rpc, cwd)
          const identity = await rpc.request('account/read', { refreshToken: false })
          if (!account.safeParse(identity).success) {
            throw new RoundtableProviderError(
              'Sign in to Codex CLI with ChatGPT. API keys are disabled.'
            )
          }
          signal.throwIfAborted()
          const opened = thread.safeParse(
            await rpc.request('thread/start', {
              cwd,
              ephemeral: true,
              modelProvider: 'openai',
              config: threadConfig,
              ...codexStructuredPermissionPolicy('ask')
            })
          )
          if (!opened.success) {
            throw new RoundtableProviderError('Cannot verify a read-only, temporary OpenAI thread.')
          }
          const {
            thread: { id: threadId },
            model
          } = opened.data
          signal.throwIfAborted()
          const started = turn.safeParse(
            await rpc.request('turn/start', {
              threadId,
              input: [{ type: 'text', text: prompt }],
              approvalPolicy: 'on-request',
              approvalsReviewer: 'user',
              sandboxPolicy: { type: 'readOnly', networkAccess: false }
            })
          )
          if (
            !started.success ||
            (started.data.threadId !== undefined && started.data.threadId !== threadId)
          ) {
            throw new RoundtableProviderError('Codex did not identify the requested turn.')
          }
          signal.throwIfAborted()
          const turnId = started.data.turn.id
          const receipt = { threadId, turnId, model }
          received(receipt)
          const answer = await events.bind(threadId, turnId, rpc.signal ?? signal)
          return { ...receipt, answer }
        }
      )
    } catch (error) {
      if (error instanceof RoundtableProviderError) {
        throw error
      }
      // Provider errors may contain stderr, configuration details or the user's prompt.
      throw new RoundtableProviderError(
        'Codex session failed. Check your CLI version and ChatGPT login.'
      )
    }
  }
}
