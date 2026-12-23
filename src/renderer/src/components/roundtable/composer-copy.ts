const zh = {
  paused: '已暂停后续调度。进行中的请求可能继续，新消息将排队。',
  field: '消息',
  hint: '输入消息，或 @ 指定成员…',
  queue: '排队',
  send: '发送',
  confirm: '确认停止讨论',
  warning: '停止后群聊将封存，无法继续。服务端可能仍在处理已发出的请求。',
  cancel: '取消',
  confirmStop: '确认停止',
  publicHistory: '公开讨论，@ 仅指定回答者，历史消息可供全员参考。',
  broadcast: '未指定时发给所有成员',
  length: (count: number) => ` · ${count} / 8000`,
  resume: '继续',
  pause: '暂停',
  stop: '停止'
}

const en: typeof zh = {
  paused: 'Scheduling paused. Active requests may continue. New messages will queue.',
  field: 'Message',
  hint: 'Write a message or @mention a member…',
  queue: 'Queue',
  send: 'Send',
  confirm: 'Confirm stopping the discussion',
  warning: 'Stopping permanently closes this room. The provider may still be processing requests.',
  cancel: 'Cancel',
  confirmStop: 'Stop discussion',
  publicHistory: 'All members can see the history. Mentions choose who replies.',
  broadcast: 'Without a mention, everyone receives the message.',
  length: (count) => ` · ${count} / 8000`,
  resume: 'Resume',
  pause: 'Pause',
  stop: 'Stop'
}

export const composerCopy = { zh, en }
