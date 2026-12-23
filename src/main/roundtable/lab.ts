import { commandSchema, type Invoke, type Room, type State } from '../../shared/roundtable'
import { drainSerializedPromiseQueue } from '../../shared/concurrency/keyed-serialized-operations'
import { createRoom, Scheduler } from './scheduler'
import { readArchive, writeArchive } from './archive'

export async function openLab(
  path: string,
  invoke: Invoke,
  publish: (state: State) => void,
  save: (room: Room) => Promise<void>
) {
  const state: State = { rooms: [] }
  let scheduler: Scheduler | undefined
  let writes = Promise.resolve()
  let closing = false
  try {
    state.rooms = await readArchive(path)
  } catch {
    state.error = '无法读取聊天记录。请检查存档，原文件已保留。'
  }

  function changed() {
    publish(state)
    if (state.error) {
      return
    }
    writes = writes.then(async () => {
      if (state.error) {
        return
      }
      try {
        await writeArchive(path, state.rooms)
      } catch {
        state.error = '无法保存聊天记录。已停止调度，请导出当前记录。'
        scheduler?.stop()
        publish(state)
      }
    })
  }

  const deliver: Invoke = async (input) => {
    // Persist the operation ID before handing a request to the provider.
    await writes
    input.signal.throwIfAborted()
    if (closing || state.error) {
      throw new Error('Dispatch unavailable')
    }
    return invoke(input)
  }

  async function dispatch(raw: unknown): Promise<void> {
    const parsed = commandSchema.safeParse(raw)
    if (!parsed.success || closing) {
      throw new Error('请求无效，请检查群名、成员名称和消息长度。')
    }
    const command = parsed.data
    if (command.type === 'export') {
      const room = state.rooms.find((item) => item.id === command.roomId)
      if (!room) {
        throw new Error('找不到这个群聊。')
      }
      return save(room)
    }
    if (state.error) {
      throw new Error(state.error)
    }
    const current = state.rooms[0]
    if (command.type === 'create') {
      if (scheduler?.busy || (current && current.status !== 'stopped')) {
        throw new Error('请先停止当前讨论，并等待会话关闭。')
      }
      const room = createRoom(command.setup)
      state.rooms.unshift(room)
      scheduler = new Scheduler(room, deliver, changed)
      changed()
    } else {
      if (!scheduler || command.roomId !== current?.id || current.status === 'stopped') {
        throw new Error('讨论已停止，无法继续派发。')
      }
      if (command.type === 'send') {
        scheduler.send(command.id, command.text)
      } else {
        scheduler[command.type]()
      }
    }
    await writes
    if (state.error) {
      throw new Error(state.error)
    }
  }

  return {
    read: () => state,
    dispatch,
    async close() {
      closing = true
      scheduler?.stop()
      await scheduler?.settled()
      await drainSerializedPromiseQueue(() => writes)
    }
  }
}
