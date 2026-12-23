import React, { useState } from 'react'
import { Columns2, MessagesSquare, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { setupSchema, type Setup } from '../../../../shared/roundtable'

import { createNonSecureContextUuid } from '../../../../shared/identifiers/non-secure-context-uuid'
import { useLabLanguage } from './lab-language'
import { setupCopy } from './setup-copy'

function newMember(name: string) {
  return { id: createNonSecureContextUuid(), name }
}

export function RoomSetup({
  onCreate,
  onCancel,
  busy
}: {
  onCreate: (setup: Setup) => void
  onCancel?: () => void
  busy: boolean
}): React.JSX.Element {
  const copy = setupCopy[useLabLanguage()]
  const [members, setMembers] = useState(() => copy.names.slice(0, 2).map(newMember))
  const [setup, setSetup] = useState<Omit<Setup, 'names'>>({
    title: copy.initialTitle,
    concurrency: 2,
    rounds: 1,
    mode: 'independent'
  })
  const names = members.map((member) => member.name)
  function removeMember(id: string) {
    const next = members.filter((member) => member.id !== id)
    setMembers(next)
    setSetup({ ...setup, concurrency: Math.min(setup.concurrency, next.length) })
  }
  const independent = setup.mode === 'independent'
  const result = setupSchema.safeParse({ ...setup, names })
  const invalidNames =
    !result.success && result.error.issues.some((issue) => issue.path[0] === 'names')
  return (
    <main className="scrollbar-sleek min-w-0 flex-1 overflow-y-auto">
      <form
        className="mx-auto flex min-h-full max-w-xl flex-col justify-center gap-6 px-8 py-10"
        onSubmit={(event) => {
          event.preventDefault()
          if (result.success && !busy) {
            onCreate(result.data)
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && !busy) {
            onCancel?.()
          }
        }}
      >
        <div>
          <h1 className="text-xl font-semibold">{copy.newRoom}</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{copy.explanation}</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="room-title">{copy.roomName}</Label>
          <Input
            autoFocus
            required
            id="room-title"
            data-testid="title"
            value={setup.title}
            maxLength={60}
            aria-invalid={!setup.title.trim()}
            onChange={(event) => setSetup({ ...setup, title: event.target.value })}
          />
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-medium">
              {copy.members}{' '}
              <span className="text-xs text-muted-foreground">{copy.count(members.length)}</span>
            </h2>
            <Button
              data-testid="add-member"
              type="button"
              variant="ghost"
              size="xs"
              disabled={members.length >= 4}
              onClick={() =>
                setMembers([
                  ...members,
                  newMember(copy.names.find((name) => !names.includes(name)) ?? '')
                ])
              }
            >
              <Plus />
              {copy.addMember}
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {members.map((member, index) => (
              <div key={member.id} className="flex items-center gap-1">
                <Input
                  aria-label={copy.nameFor(index + 1)}
                  maxLength={24}
                  required
                  aria-invalid={invalidNames}
                  data-testid={`member-${index}`}
                  value={member.name}
                  onChange={(event) =>
                    setMembers(members.with(index, { ...member, name: event.target.value }))
                  }
                />
                {members.length > 2 && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost-muted"
                        size="icon-sm"
                        aria-label={copy.removeAt(index + 1)}
                        onClick={() => removeMember(member.id)}
                      >
                        <X />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="top" sideOffset={4}>
                      {copy.removeMember}
                    </TooltipContent>
                  </Tooltip>
                )}
              </div>
            ))}
          </div>
          {invalidNames && (
            <p role="alert" className="mt-2 text-xs text-destructive">
              {copy.invalidNames}
            </p>
          )}
        </div>
        <div className="space-y-3">
          <h2 id="mode-label" className="text-sm font-medium">
            {copy.mode}
          </h2>
          <RadioGroup
            aria-labelledby="mode-label"
            layout="cards"
            value={setup.mode}
            onValueChange={(value) =>
              setSetup({
                ...setup,
                mode: value === 'discussion' ? 'discussion' : 'independent',
                rounds: value === 'discussion' ? 2 : 1
              })
            }
          >
            <RadioGroupItem variant="card" value="independent" data-testid="independent">
              <span className="flex items-center gap-2 text-sm font-medium">
                <Columns2 />
                {copy.independent}
              </span>
              <span className="mt-2 block text-xs leading-5 text-muted-foreground">
                {copy.independentHint}
              </span>
            </RadioGroupItem>
            <RadioGroupItem variant="card" value="discussion" data-testid="discussion">
              <span className="flex items-center gap-2 text-sm font-medium">
                <MessagesSquare />
                {copy.discussion}
              </span>
              <span className="mt-2 block text-xs leading-5 text-muted-foreground">
                {copy.discussionHint}
              </span>
            </RadioGroupItem>
          </RadioGroup>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label htmlFor="room-concurrency">{copy.concurrency}</Label>
            <Input
              id="room-concurrency"
              data-testid="concurrency"
              type="number"
              min={1}
              max={members.length}
              required
              value={setup.concurrency || ''}
              onChange={(event) => setSetup({ ...setup, concurrency: Number(event.target.value) })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="room-rounds">{copy.rounds}</Label>
            <Input
              id="room-rounds"
              data-testid="rounds"
              type="number"
              min={1}
              max={5}
              required
              disabled={independent}
              value={setup.rounds || ''}
              onChange={(event) => setSetup({ ...setup, rounds: Number(event.target.value) })}
            />
          </div>
        </div>
        <div className="flex items-center gap-2 border-t pt-5">
          <p className="mr-auto text-xs leading-5 text-muted-foreground">
            {copy.usage}
            {!independent && copy.direct}
          </p>
          {onCancel && (
            <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={onCancel}>
              {copy.cancel}
            </Button>
          )}
          <Button type="submit" size="sm" data-testid="create" disabled={busy || !result.success}>
            {copy.create}
          </Button>
        </div>
      </form>
    </main>
  )
}
