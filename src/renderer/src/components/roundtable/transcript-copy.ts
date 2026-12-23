import type { Delivery, Room } from '../../../../shared/roundtable'

type Language = 'zh' | 'en'

export const modeNames = {
  zh: { independent: '独立回答', discussion: '自由讨论' },
  en: { independent: 'Independent', discussion: 'Free discussion' }
} satisfies Record<Language, Record<Room['setup']['mode'], string>>

export const roomStatus = {
  zh: { running: '开放中', paused: '已暂停', stopped: '已封存' },
  en: { running: 'Open', paused: 'Paused', stopped: 'Archived' }
} satisfies Record<Language, Record<Room['status'], string>>

const errors = new Map([
  ['A previous round was incomplete.', '上一轮未完成。'],
  ['Invalid or reused session receipt.', '会话回执无效或重复。'],
  ['Reply deadline exceeded. Provider stop unconfirmed.', '回复超时，无法确认服务端是否已终止。'],
  ['Missing answer or mismatched session receipt.', '缺少回复，或会话回执不匹配。'],
  ['Agent request failed.', '成员请求失败。'],
  [
    'Cannot verify the OpenAI provider or disable Codex tools.',
    '无法核实 OpenAI 服务或禁用 Codex 工具。'
  ],
  ['Install Codex CLI and sign in with ChatGPT.', '请安装 Codex CLI 并使用 ChatGPT 登录。'],
  [
    'Sign in to Codex CLI with ChatGPT. API keys are disabled.',
    '请使用 ChatGPT 登录 Codex CLI。此处已禁用 API 密钥。'
  ],
  ['Cannot verify a read-only, temporary OpenAI thread.', '无法确认 OpenAI 会话为临时只读会话。'],
  ['Codex did not identify the requested turn.', 'Codex 未返回匹配的轮次 ID。'],
  [
    'Codex session failed. Check your CLI version and ChatGPT login.',
    'Codex 会话失败。请检查 CLI 版本及 ChatGPT 登录状态。'
  ],
  ['Codex did not return a verified final answer.', '未收到可核实的 Codex 最终回复。']
])

function clock(locale: string) {
  return new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })
}

const zh = {
  clock: clock('zh-CN'),
  user: '我',
  initial: '我',
  delivery: {
    queued: '排队中',
    starting: '请求中',
    received: '已接收',
    replied: '已回复',
    failed: '失败',
    'timed-out': '已超时',
    cancelled: '已取消',
    interrupted: '已中断'
  } satisfies Record<Delivery['status'], string>,
  panel: '成员与调度',
  members: '成员',
  idle: '暂无请求',
  scheduling: '调度',
  concurrency: '当前并发',
  limit: '每条最多',
  rounds: (n: number) => `${n} 轮`,
  usage: 'Token 与费用',
  unknown: '未知',
  independent: '成员独立作答，互相看不到答案。',
  discussion: '成员可参考前一轮的公开回复。单独 @ 一人只回复一轮。',
  context: '每次投递使用独立的 Codex 上下文，只回复消息，不调用工具。',
  round: (n: number) => `第 ${n} 轮`,
  deliveryId: '投递 ID',
  postId: '消息 ID',
  threadId: '线程',
  turnId: '轮次 ID',
  model: '模型',
  started: '开始',
  received: '接收',
  ended: '结束',
  contextIds: '上下文 ID',
  transcript: '聊天记录',
  empty: '没有聊天记录',
  begin: '从一个问题开始',
  hint: '直接发送给所有成员，或用 @ 指定回答的人。',
  reply: (id: number, round: number) => `回应 #${id} · 第 ${round} 轮`,
  addressed: (id: number, recipients: string[]) => `#${id} → ${recipients.join('、')}`,
  jump: '回到最新',
  error: (message: string) => errors.get(message) ?? message
}

const en: typeof zh = {
  clock: clock('en-US'),
  user: 'You',
  initial: 'Y',
  delivery: {
    queued: 'Queued',
    starting: 'Starting',
    received: 'Received',
    replied: 'Replied',
    failed: 'Failed',
    'timed-out': 'Timed out',
    cancelled: 'Cancelled',
    interrupted: 'Interrupted'
  },
  panel: 'Members and scheduling',
  members: 'Members',
  idle: 'No requests yet',
  scheduling: 'Scheduling',
  concurrency: 'Active',
  limit: 'Per message',
  rounds: (n) => (n === 1 ? '1 round' : `${n} rounds`),
  usage: 'Tokens and cost',
  unknown: 'Unknown',
  independent: 'Members answer independently and cannot see each other’s answers. ',
  discussion:
    'Members can read public replies from the previous round. Mentioning one member limits the exchange to one round. ',
  context: 'Each delivery uses a fresh Codex context with tools disabled.',
  round: (n) => `Round ${n}`,
  deliveryId: 'Delivery ID',
  postId: 'Message ID',
  threadId: 'Thread',
  turnId: 'Turn ID',
  model: 'Model',
  started: 'Started',
  received: 'Received',
  ended: 'Ended',
  contextIds: 'Context IDs',
  transcript: 'Chat history',
  empty: 'No messages',
  begin: 'Start with a question',
  hint: 'Send a message to everyone or use @ to choose who replies.',
  reply: (id, round) => `Reply to #${id} · Round ${round}`,
  addressed: (id, recipients) => `#${id} → ${recipients.join(', ')}`,
  jump: 'Jump to latest',
  error: (message) =>
    message === '已停止本地调度，无法确认服务端是否已终止。'
      ? 'Local scheduling stopped. The provider may still be running.'
      : message
}

export const transcriptCopy = { zh, en }
