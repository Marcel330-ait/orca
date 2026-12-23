import React, { useEffect, useRef, useState } from 'react'
import { CircleDot, Download, Hash, MessagesSquare, Plus, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'
import type { Command, Room, RoundtableApi, State } from '../../../../shared/roundtable'
import { Composer, type Draft } from './Composer'
import { Participants, modeNames, roomStatus } from './participants'
import { RoomSetup } from './RoomSetup'
import { Transcript } from './Transcript'

function Rooms({
  rooms,
  selected,
  disabled,
  choose
}: {
  rooms: Room[]
  selected?: string
  disabled: boolean
  choose: (id: string | undefined) => void
}): React.JSX.Element {
  const active = rooms.some((room) => room.status !== 'stopped')
  return (
    <nav
      aria-label="群聊列表"
      className="flex w-44 shrink-0 flex-col border-r bg-muted/40 lg:w-52 xl:w-60"
    >
      <div className="flex h-14 shrink-0 items-center gap-2 px-5 font-semibold">
        <MessagesSquare className="size-5" />
        Roundtable
      </div>
      <Button
        className="mx-3 mt-2"
        size="sm"
        variant="outline"
        data-testid="new-room"
        onClick={() => choose(undefined)}
        disabled={active || disabled || !selected}
      >
        <Plus />
        新建群聊
      </Button>
      {active && (
        <p className="px-4 pt-2 text-xs leading-5 text-muted-foreground">
          停止当前讨论后可新建群聊
        </p>
      )}
      <h2 className="px-5 pt-6 pb-2 text-2xs font-semibold text-muted-foreground">群聊记录</h2>
      <div className="scrollbar-sleek min-h-0 flex-1 overflow-y-auto px-2">
        {rooms.length === 0 && <p className="px-3 py-1 text-xs text-muted-foreground">暂无群聊</p>}
        {rooms.map((room) => (
          <Button
            key={room.id}
            variant="ghost-inset"
            data-current={selected === room.id}
            aria-current={selected === room.id ? 'page' : undefined}
            className="mb-1 h-auto w-full justify-start px-3 py-2 text-left data-[current=true]:bg-accent"
            onClick={() => choose(room.id)}
          >
            {room.status === 'stopped' ? <Hash /> : <CircleDot />}
            <span className="min-w-0">
              <span className="block truncate text-sm">{room.setup.title}</span>
              <span className="mt-0.5 block truncate text-xs font-normal text-muted-foreground">
                {roomStatus[room.status]} · {new Date(room.createdAt).toLocaleDateString('zh-CN')}
              </span>
            </span>
          </Button>
        ))}
      </div>
      <div className="m-4 border-t pt-3 text-xs text-muted-foreground">Orca · 本地工作区</div>
    </nav>
  )
}

export function Roundtable({ api }: { api: RoundtableApi }): React.JSX.Element {
  const [state, setState] = useState<State>()
  const [selection, setSelection] = useState<string>()
  const [creating, setCreating] = useState(false)
  const [monitor, setMonitor] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState<Draft>({ id: '', text: '' })
  const pending = useRef(false)
  useEffect(() => {
    let initial = true
    const unsubscribe = api.subscribe((next) => {
      initial = false
      setState(next)
    })
    void api.read().then(
      (next) => {
        if (initial) {
          setState(next)
        }
      },
      () => {
        if (initial) {
          setError('无法加载群聊，请重新启动 Roundtable。')
        }
      }
    )
    return () => {
      initial = false
      unsubscribe()
    }
  }, [api])

  async function dispatch(command: Command) {
    if (pending.current) {
      return false
    }
    pending.current = true
    setBusy(true)
    setError('')
    try {
      await api.dispatch(command)
      if (command.type === 'create') {
        setDraft({ id: '', text: '' })
        setSelection(undefined)
        setCreating(false)
      }
      return true
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '操作失败，请重试。')
      return false
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  function choose(id?: string) {
    setError('')
    setCreating(!id)
    setSelection(id)
    setMonitor(false)
  }

  if (!state) {
    return (
      <main
        className="grid h-full place-items-center bg-background text-sm text-foreground"
        role="status"
      >
        {error || '正在加载群聊…'}
      </main>
    )
  }
  const room = creating
    ? undefined
    : (state.rooms.find((item) => item.id === selection) ?? state.rooms[0])
  const readonly = room?.status === 'stopped' || room !== state.rooms[0] || Boolean(state.error)
  return (
    <div className="flex h-full overflow-hidden bg-background text-sm text-foreground">
      <Rooms
        rooms={state.rooms}
        selected={room?.id}
        disabled={busy || Boolean(state.error)}
        choose={choose}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        {(state.error || error) && (
          <p
            role="alert"
            className="border-b px-5 py-3 text-sm wrap-anywhere text-destructive select-text"
          >
            {state.error ?? error}
          </p>
        )}
        {room ? (
          <div key={room.id} className="flex min-h-0 flex-1">
            <main className="flex min-w-0 flex-1 flex-col">
              <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-2 border-b px-5 py-2">
                <h1 className="min-w-0 truncate text-base font-semibold">{room.setup.title}</h1>
                <Badge variant="compactMuted">{modeNames[room.setup.mode]}</Badge>
                <span className="text-xs text-muted-foreground">{roomStatus[room.status]}</span>
                <Button
                  variant="ghost"
                  size="xs"
                  className="ml-auto lg:hidden"
                  aria-expanded={monitor}
                  onClick={() => setMonitor(!monitor)}
                >
                  <Users />
                  成员
                </Button>
                <Button
                  variant="ghost-muted"
                  size="xs"
                  className="lg:ml-auto"
                  data-testid="export"
                  disabled={busy}
                  onClick={() => void dispatch({ type: 'export', roomId: room.id })}
                >
                  <Download />
                  导出 JSON
                </Button>
              </header>
              <Transcript room={room} />
              {readonly ? (
                <p className="border-t p-4 text-center text-xs text-muted-foreground">
                  只读记录，可导出消息与投递状态。
                </p>
              ) : (
                <Composer
                  room={room}
                  busy={busy}
                  dispatch={dispatch}
                  draft={draft}
                  setDraft={setDraft}
                />
              )}
            </main>
            <div className={cn('shrink-0 lg:flex', monitor ? 'flex' : 'hidden')}>
              <Participants room={room} />
            </div>
          </div>
        ) : (
          !state.error && (
            <RoomSetup
              busy={busy}
              onCreate={(setup) => void dispatch({ type: 'create', setup })}
              onCancel={state.rooms.length ? () => choose(state.rooms[0].id) : undefined}
            />
          )
        )}
      </div>
    </div>
  )
}
