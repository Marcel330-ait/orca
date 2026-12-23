import React, { useRef, useState } from 'react'
import { ArrowUp, Pause, Play, Square } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { isImeOwnedKeyboardEvent } from '@/lib/text-input/ime/ime-composition-keyboard-event'
import type { Command, Room } from '../../../../shared/roundtable'
import { createNonSecureContextUuid } from '../../../../shared/identifiers/non-secure-context-uuid'

import { composerCopy } from './composer-copy'
import { useLabLanguage } from './lab-language'

export type Draft = { id: string; text: string }

export function Composer({
  room,
  busy,
  dispatch,
  draft,
  setDraft
}: {
  room: Room
  busy: boolean
  dispatch: (command: Command) => Promise<boolean>
  draft: Draft
  setDraft: (draft: Draft) => void
}): React.JSX.Element {
  const copy = composerCopy[useLabLanguage()]
  const [confirm, setConfirm] = useState(false)
  const input = useRef<HTMLTextAreaElement>(null)
  const paused = room.status === 'paused'
  const text = draft.text.trim()
  const valid = text.length > 0 && draft.text.length <= 8000

  function edit(value: string) {
    setDraft({ id: createNonSecureContextUuid(), text: value })
  }

  function address(name: string) {
    const mentions = ['all', 'everyone', ...room.members.map((member) => member.name)]
    const start = text.match(/^@(\S+)(?:\s+|$)/u)
    const matched = start && mentions.some((item) => item.toLowerCase() === start[1].toLowerCase())
    const body = matched ? text.slice(start[0].length) : text
    edit(`@${name} ${body}`)
    input.current?.focus({ preventScroll: true })
  }

  async function submit() {
    if (!valid || busy || confirm) {
      return
    }
    if (await dispatch({ type: 'send', roomId: room.id, id: draft.id, text })) {
      edit('')
      input.current?.focus({ preventScroll: true })
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-5 pb-5 lg:px-7">
      {paused && (
        <p role="status" className="mb-2 text-xs text-muted-foreground">
          {copy.paused}
        </p>
      )}
      <div className="rounded-xl border bg-background p-3 shadow-xs focus-within:border-ring">
        <Textarea
          ref={input}
          variant="composite"
          data-testid="composer"
          aria-label={copy.field}
          placeholder={copy.hint}
          value={draft.text}
          readOnly={busy}
          maxLength={8000}
          onChange={(event) => edit(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !isImeOwnedKeyboardEvent(event)) {
              event.preventDefault()
              if (!event.repeat) {
                void submit()
              }
            }
          }}
        />
        <div className="mt-2 flex items-end gap-2">
          <div className="flex min-w-0 flex-1 flex-wrap gap-1">
            {['all', ...room.members.map((member) => member.name)].map((name) => (
              <Button
                key={name}
                variant="ghost-muted"
                size="xs"
                onClick={() => address(name)}
                disabled={busy}
              >
                <span className="max-w-28 truncate">@{name}</span>
              </Button>
            ))}
          </div>
          <Button
            size="sm"
            variant="composer-primary"
            data-testid="send"
            disabled={busy || confirm || !valid}
            onClick={() => void submit()}
          >
            <ArrowUp />
            {paused ? copy.queue : copy.send}
          </Button>
        </div>
      </div>
      {confirm ? (
        <div
          className="mt-2 flex items-center gap-2"
          role="group"
          aria-label={copy.confirm}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setConfirm(false)
            }
          }}
        >
          <p className="mr-auto text-xs leading-5 text-muted-foreground">{copy.warning}</p>
          <Button
            autoFocus
            variant="ghost"
            size="xs"
            disabled={busy}
            onClick={() => setConfirm(false)}
          >
            {copy.cancel}
          </Button>
          <Button
            variant="destructive"
            size="xs"
            disabled={busy}
            data-testid="confirm-stop"
            onClick={() => void dispatch({ type: 'stop', roomId: room.id })}
          >
            {copy.confirmStop}
          </Button>
        </div>
      ) : (
        <div className="mt-2 flex items-center gap-1">
          <p className="mr-auto text-xs text-muted-foreground">
            {room.setup.mode === 'discussion' ? copy.publicHistory : copy.broadcast}
            {draft.text.length > 7200 && copy.length(draft.text.length)}
          </p>
          <Button
            variant="ghost-muted"
            size="xs"
            data-testid={paused ? 'resume' : 'pause'}
            disabled={busy}
            onClick={() => void dispatch({ type: paused ? 'resume' : 'pause', roomId: room.id })}
          >
            {paused ? <Play /> : <Pause />}
            {paused ? copy.resume : copy.pause}
          </Button>
          <Button
            variant="ghost-muted-destructive"
            size="xs"
            data-testid="stop"
            disabled={busy}
            onClick={() => setConfirm(true)}
          >
            <Square />
            {copy.stop}
          </Button>
        </div>
      )}
    </div>
  )
}
