import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { openLab } from '../../../src/main/roundtable/lab.ts'
import { readArchive, exportRoom, writeArchive } from '../../../src/main/roundtable/archive.ts'
import { createRoom, Scheduler } from '../../../src/main/roundtable/scheduler.ts'
import { randomUUID } from 'node:crypto'

async function offlineRoom() {
  const room = createRoom({
    title: 'Fixture',
    names: ['Ada', 'Lin'],
    concurrency: 2,
    rounds: 1,
    mode: 'independent'
  })
  const scheduler = new Scheduler(
    room,
    async ({ received }) => {
      const receipt = { threadId: randomUUID(), turnId: randomUUID(), model: 'fixture' }
      received(receipt)
      return { ...receipt, answer: 'Fixture answer' }
    },
    () => {}
  )
  scheduler.send(randomUUID(), 'Question')
  await scheduler.settled()
  scheduler.stop()
  return room
}

export async function persistence(evidence) {
  const path = evidence.live
    ? join(evidence.live.directory, 'roundtable-v1.json')
    : join(evidence.dir, 'synthetic.json')
  const original = structuredClone(evidence.live?.room ?? (await offlineRoom()))
  assert.ok(original && original.deliveries.length >= 2)
  if (!evidence.live) {
    original.status = 'stopped'
    await writeArchive(path, [original])
  }
  const target = join(evidence.dir, 'export.json')
  let calls = 0
  const lab = await openLab(
    path,
    async () => {
      calls++
      throw new Error('Replay')
    },
    () => {},
    (room) => exportRoom(target, room, path)
  )
  assert.deepEqual(lab.read(), { rooms: [original] })
  await lab.dispatch({ type: 'export', roomId: original.id })
  const report = JSON.parse(await readFile(target, 'utf8'))
  assert.deepEqual(report.room, original)
  assert.equal(report.usage.cost, null)
  await assert.rejects(exportRoom(path, original, path))
  assert.deepEqual(await readArchive(path), [original])
  await lab.close()
  const partial = structuredClone(original)
  const interrupted = join(evidence.dir, 'interrupted.json')
  partial.status = 'running'
  const delivery = partial.deliveries[0]
  delete delivery.answer
  delete delivery.endedAt
  const save = () => writeFile(interrupted, JSON.stringify({ version: 1, rooms: [partial] }))
  await save()
  await assert.rejects(readArchive(interrupted))
  delivery.status = 'received'
  await save()
  const recovered = await openLab(
    interrupted,
    async () => {
      calls++
      throw new Error('Replay')
    },
    () => {},
    async () => {}
  )
  assert.equal(recovered.read().rooms[0].status, 'stopped')
  assert.equal(recovered.read().rooms[0].deliveries[0].status, 'interrupted')
  await recovered.close()
  assert.equal(calls, 0)
  return {
    provider: evidence.live ? 'codex' : 'fixture',
    complete: true,
    records: original.deliveries.length,
    replayed: calls
  }
}
