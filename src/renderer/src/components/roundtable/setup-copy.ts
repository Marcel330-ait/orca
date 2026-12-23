const zh = {
  initialTitle: '圆桌讨论',
  names: ['小满', '青禾', '北辰', '白露'],
  newRoom: '新建群聊',
  explanation: '每位成员使用独立的 Codex 上下文，只回复消息，不调用工具。',
  roomName: '群聊名称',
  members: '成员',
  count: (total: number) => `${total} / 4`,
  addMember: '添加成员',
  nameFor: (position: number) => `成员 ${position} 的名字`,
  removeAt: (position: number) => `移除成员 ${position}`,
  removeMember: '移除成员',
  invalidNames: '名字须唯一，只能用文字、数字、下划线或短横线，不能使用 all 或 everyone。',
  mode: '协作方式',
  independent: '独立回答',
  independentHint: '每人回答一次，互相看不到答案。',
  discussion: '自由讨论',
  discussionHint: '从第二轮起可参考前一轮的回复。',
  concurrency: '最大并发',
  rounds: '每条消息最多轮数',
  usage: '发送消息会使用 Codex 额度。',
  direct: '单独 @ 一人只回复一轮。',
  cancel: '取消',
  create: '创建群聊'
}

const en: typeof zh = {
  initialTitle: 'Roundtable discussion',
  names: ['Maya', 'Sage', 'Robin', 'Iris'],
  newRoom: 'New group chat',
  explanation: 'Each member uses a separate Codex context and replies without using tools.',
  roomName: 'Room name',
  members: 'Members',
  count: (total) => `${total} / 4`,
  addMember: 'Add member',
  nameFor: (position) => `Member ${position} name`,
  removeAt: (position) => `Remove member ${position}`,
  removeMember: 'Remove member',
  invalidNames:
    'Use unique names with letters, numbers, underscores or hyphens. The names all and everyone are reserved.',
  mode: 'Collaboration',
  independent: 'Independent',
  independentHint: 'Members answer once, without seeing each other’s replies.',
  discussion: 'Free discussion',
  discussionHint: 'Members can read replies from earlier rounds.',
  concurrency: 'Concurrent requests',
  rounds: 'Max rounds per message',
  usage: 'Messages count toward your Codex usage.',
  direct: ' Mentioning a single member limits replies to one round.',
  cancel: 'Cancel',
  create: 'Create room'
}

export const setupCopy = { zh, en }
