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
import { LabLanguageContext, roomCopy, useLabLanguage, type LabLanguage } from './lab-language'

function Rooms({
  rooms,
  selected,
  disabled,
  changeLanguage,
  choose
}: {
  rooms: Room[]
  selected?: string
  disabled: boolean
  changeLanguage: () => void
  choose: (id: string | undefined) => void
}): React.JSX.Element {
  const language = useLabLanguage()
  const copy = roomCopy[language]
  const active = rooms.some((room) => room.status !== 'stopped')
  return (
    <nav
      aria-label={copy.navigation}
      className="flex w-44 shrink-0 flex-col border-r bg-muted/40 lg:w-52 xl:w-60"
    >
      <div className="flex h-14 shrink-0 items-center gap-2 px-5 font-semibold">
        <MessagesSquare className="size-5" />
        {copy.brand}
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
        {copy.newRoom}
      </Button>
      {active && <p className="px-4 pt-2 text-xs leading-5 text-muted-foreground">{copy.limit}</p>}
      <h2 className="px-5 pt-6 pb-2 text-2xs font-semibold text-muted-foreground">
        {copy.history}
      </h2>
      <div className="scrollbar-sleek min-h-0 flex-1 overflow-y-auto px-2">
        {rooms.length === 0 && (
          <p className="px-3 py-1 text-xs text-muted-foreground">{copy.empty}</p>
        )}
        {rooms.map((room) => (
          <Button
            key={room.id}
            variant={selected === room.id ? 'secondary' : 'ghost-inset'}
            data-current={selected === room.id}
            aria-current={selected === room.id ? 'page' : undefined}
            className="mb-1 h-auto w-full justify-start text-left"
            onClick={() => choose(room.id)}
          >
            {room.status === 'stopped' ? <Hash /> : <CircleDot />}
            <span className="min-w-0">
              <span className="block truncate text-sm">{room.setup.title}</span>
              <span className="mt-0.5 block truncate text-xs font-normal text-muted-foreground">
                {roomStatus[language][room.status]} ·{' '}
                {new Date(room.createdAt).toLocaleDateString(language)}
              </span>
            </span>
          </Button>
        ))}
      </div>
      <div className="mx-3 mb-3 flex flex-wrap items-center justify-between border-t pt-3 text-xs text-muted-foreground">
        <span>{copy.local}</span>
        <Button data-testid="language" size="xs" variant="ghost" onClick={changeLanguage}>
          {copy.language}
        </Button>
      </div>
    </nav>
  )
}

type RoomFrame = (
  content: React.JSX.Element,
  language: LabLanguage,
  state: State | undefined,
  busy: boolean
) => React.JSX.Element

export function Roundtable({
  api,
  frame
}: {
  api: RoundtableApi
  frame?: RoomFrame
}): React.JSX.Element {
  const [language, setLanguage] = useState<LabLanguage>('zh')
  const copy = roomCopy[language]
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
          setError(copy.loadFailure)
        }
      }
    )
    return () => {
      initial = false
      unsubscribe()
    }
  }, [api, copy.loadFailure])

  async function dispatch(command: Command) {
    if (pending.current) {
      return false
    }
    pending.current = true
    setBusy(true)
    setError('')
    const failure = await dispatchError(api, command, copy.retry)
    pending.current = false
    setBusy(false)
    if (failure) {
      setError(failure)
      return false
    }
    if (command.type === 'create') {
      setDraft({ id: '', text: '' })
      setSelection(undefined)
      setCreating(false)
    }
    return true
  }

  function choose(id?: string) {
    setError('')
    setCreating(!id)
    setSelection(id)
    setMonitor(false)
  }

  if (!state) {
    const status = (
      <main
        className="grid h-full place-items-center bg-background text-sm text-foreground"
        role="status"
      >
        {error || copy.loading}
      </main>
    )
    return frame ? frame(status, language, state, busy) : status
  }
  const room = creating
    ? undefined
    : (state.rooms.find((item) => item.id === selection) ?? state.rooms[0])
  const readonly = room?.status === 'stopped' || room !== state.rooms[0] || Boolean(state.error)
  const content = (
    <LabLanguageContext value={language}>
      <div
        lang={language}
        className="flex h-full overflow-hidden bg-background text-sm text-foreground"
      >
        <Rooms
          rooms={state.rooms}
          selected={room?.id}
          disabled={busy || Boolean(state.error)}
          choose={choose}
          changeLanguage={() => setLanguage(language === 'zh' ? 'en' : 'zh')}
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
                  <Badge variant="compactMuted">{modeNames[language][room.setup.mode]}</Badge>
                  <span className="text-xs text-muted-foreground">
                    {roomStatus[language][room.status]}
                  </span>
                  <Button
                    variant="ghost"
                    size="xs"
                    className="ml-auto lg:hidden"
                    aria-expanded={monitor}
                    onClick={() => setMonitor(!monitor)}
                  >
                    <Users />
                    {copy.people}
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
                    {copy.download}
                  </Button>
                </header>
                <Transcript room={room} />
                {readonly ? (
                  <p className="border-t p-4 text-center text-xs text-muted-foreground">
                    {copy.archived}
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
    </LabLanguageContext>
  )
  return frame ? frame(content, language, state, busy) : content
}

async function dispatchError(api: RoundtableApi, command: Command, fallback: string) {
  try {
    await api.dispatch(command)
    return null
  } catch (reason) {
    return reason instanceof Error && reason.message ? reason.message : fallback
  }
}
