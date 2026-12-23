import { readFile, realpath, stat } from 'node:fs/promises'
import { dirname, basename } from 'node:path'
import { z } from 'zod'
import { roomSchema, type Room } from '../../shared/roundtable'
import { writePluginFileAtomically } from '../plugins/installation/plugin-atomic-file-write'

export async function readArchive(path: string): Promise<Room[]> {
  const text = await readFile(path, 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') {
      return null
    }
    throw error
  })
  if (text === null) {
    return []
  }
  const { rooms } = z
    .strictObject({ version: z.literal(1), rooms: z.array(roomSchema) })
    .parse(JSON.parse(text))
  for (const room of rooms) {
    room.status = 'stopped'
    for (const delivery of room.deliveries) {
      if (['queued', 'starting', 'received'].includes(delivery.status)) {
        delivery.status = 'interrupted'
      }
    }
  }
  return rooms
}

export function writeArchive(path: string, rooms: Room[]): Promise<void> {
  return writePluginFileAtomically(path, JSON.stringify({ version: 1, rooms }), { mode: 0o600 })
}

export async function exportRoom(path: string, room: Room, archive: string): Promise<void> {
  const [parent, sourceParent] = await Promise.all([
    realpath(dirname(path)),
    realpath(dirname(archive))
  ])
  if (
    parent.toLowerCase() === sourceParent.toLowerCase() &&
    basename(path).toLowerCase() === basename(archive).toLowerCase()
  ) {
    throw new Error('Cannot overwrite the chat archive')
  }
  const target = await stat(path, { bigint: true }).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') {
      return null
    }
    throw error
  })
  if (target) {
    const source = await stat(archive, { bigint: true })
    if (source.dev === target.dev && source.ino === target.ino) {
      throw new Error('Cannot overwrite the chat archive')
    }
  }
  const report = {
    version: 1,
    exportedAt: new Date().toISOString(),
    provider: 'codex',
    usage: {
      inputTokens: null,
      outputTokens: null,
      cachedTokens: null,
      cost: null,
      subscriptionUsage: null
    },
    room
  }
  return writePluginFileAtomically(path, JSON.stringify(report, null, 2), { mode: 0o600 })
}
