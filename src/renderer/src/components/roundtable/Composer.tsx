import React, { useRef, useState } from 'react'
import { ArrowUp, Pause, Play, Square } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { isImeOwnedKeyboardEvent } from '@/lib/text-input/ime/ime-composition-keyboard-event'
import type { Command, Room } from '../../../../shared/roundtable'
import { createNonSecureContextUuid } from '../../../../shared/identifiers/non-secure-context-uuid'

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
          已暂停后续调度。进行中的请求可能继续，新消息将排队。
        </p>
      )}
      <div className="rounded-xl border bg-background p-3 shadow-xs focus-within:border-ring">
        <Textarea
          ref={input}
          className="min-h-12 resize-none rounded-none border-0 bg-transparent p-0 text-sm shadow-none focus-visible:ring-0 dark:bg-transparent"
          data-testid="composer"
          aria-label="消息"
          placeholder="输入消息，或 @ 指定成员…"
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
            {paused ? '排队' : '发送'}
          </Button>
        </div>
      </div>
      {confirm ? (
        <div
          className="mt-2 flex items-center gap-2"
          role="group"
          aria-label="确认停止讨论"
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setConfirm(false)
            }
          }}
        >
          <p className="mr-auto text-xs leading-5 text-muted-foreground">
            停止后群聊将封存，无法继续。服务端可能仍在处理已发出的请求。
          </p>
          <Button
            autoFocus
            variant="ghost"
            size="xs"
            disabled={busy}
            onClick={() => setConfirm(false)}
          >
            取消
          </Button>
          <Button
            variant="destructive"
            size="xs"
            disabled={busy}
            data-testid="confirm-stop"
            onClick={() => void dispatch({ type: 'stop', roomId: room.id })}
          >
            确认停止
          </Button>
        </div>
      ) : (
        <div className="mt-2 flex items-center gap-1">
          <p className="mr-auto text-xs text-muted-foreground">
            {room.setup.mode === 'discussion'
              ? '公开讨论，@ 仅指定回答者，历史消息可供全员参考。'
              : '未指定时发给所有成员'}
            {draft.text.length > 7200 && ` · ${draft.text.length} / 8000`}
          </p>
          <Button
            variant="ghost-muted"
            size="xs"
            data-testid={paused ? 'resume' : 'pause'}
            disabled={busy}
            onClick={() => void dispatch({ type: paused ? 'resume' : 'pause', roomId: room.id })}
          >
            {paused ? <Play /> : <Pause />}
            {paused ? '继续' : '暂停'}
          </Button>
          <Button
            variant="ghost-muted-destructive"
            size="xs"
            data-testid="stop"
            disabled={busy}
            onClick={() => setConfirm(true)}
          >
            <Square />
            停止
          </Button>
        </div>
      )}
    </div>
  )
}
