import React, { useLayoutEffect, useRef, useState } from 'react'
import { ArrowDown, ChevronRight, MessagesSquare } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import type { Delivery, Post, Room } from '../../../../shared/roundtable'
import { Avatar, DeliveryStatus } from './participants'
import { useLabLanguage } from './lab-language'
import { transcriptCopy } from './transcript-copy'

function Execution({ delivery, name }: { delivery: Delivery; name: string }): React.JSX.Element {
  const copy = transcriptCopy[useLabLanguage()]
  const { receipt, startedAt, receivedAt, endedAt } = delivery
  const values = [
    [copy.deliveryId, delivery.id],
    [copy.postId, delivery.postId],
    [copy.threadId, receipt?.threadId],
    [copy.turnId, receipt?.turnId],
    [copy.model, receipt?.model],
    [copy.started, startedAt && copy.clock.format(startedAt)],
    [copy.received, receivedAt && copy.clock.format(receivedAt)],
    [copy.ended, endedAt && copy.clock.format(endedAt)],
    [copy.contextIds, delivery.contextIds.join(' · ')]
  ]
  return (
    <Collapsible className="min-w-0">
      <CollapsibleTrigger variant="chat">
        <ChevronRight className="size-3 shrink-0 group-data-[state=open]:rotate-90" />
        <span className="truncate">{name}</span>
        <span className="shrink-0">{copy.round(delivery.round)}</span>
        <DeliveryStatus delivery={delivery} />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <dl className="my-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-l pl-3 text-xs">
          {values.map(([key, value]) =>
            value ? (
              <React.Fragment key={key}>
                <dt className="text-muted-foreground">{key}</dt>
                <dd className="font-mono break-all">{value}</dd>
              </React.Fragment>
            ) : null
          )}
        </dl>
      </CollapsibleContent>
      {delivery.error && (
        <p className="py-1 text-xs break-words text-destructive">{copy.error(delivery.error)}</p>
      )}
    </Collapsible>
  )
}

type Event = { at: number; id: string; post: Post; number: number; reply?: Delivery }

function conversation(room: Room) {
  const posts = new Map<string, Event>()
  const events: Event[] = []
  const deliveries = new Map<string, Delivery[]>()
  room.posts.forEach((post, index) => {
    const event = { at: post.at, id: post.id, post, number: index + 1 }
    posts.set(post.id, event)
    events.push(event)
    deliveries.set(post.id, [])
  })
  for (const delivery of room.deliveries) {
    const source = posts.get(delivery.postId)
    deliveries.get(delivery.postId)?.push(delivery)
    if (
      source &&
      delivery.status === 'replied' &&
      delivery.answer &&
      delivery.endedAt !== undefined
    ) {
      events.push({ ...source, id: delivery.id, at: delivery.endedAt, reply: delivery })
    }
  }
  return { events: events.sort((a, b) => a.at - b.at), deliveries }
}

export function Transcript({ room }: { room: Room }): React.JSX.Element {
  const copy = transcriptCopy[useLabLanguage()]
  const viewport = useRef<HTMLDivElement>(null)
  const following = useRef(true)
  const [showJump, setShowJump] = useState(false)
  const { events, deliveries } = conversation(room)
  const names = new Map(room.members.map((member) => [member.id, member.name]))
  const memberName = (id: string) => names.get(id) ?? id

  function jump() {
    const element = viewport.current
    if (!element) {
      return
    }
    following.current = true
    element.scrollTop = element.scrollHeight
    setShowJump(false)
  }

  useLayoutEffect(() => {
    const element = viewport.current
    if (element && following.current) {
      element.scrollTop = element.scrollHeight
    }
  }, [room])

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={viewport}
        role="region"
        aria-label={copy.transcript}
        data-testid="transcript"
        className="scrollbar-sleek h-full overflow-y-auto overscroll-contain select-text"
        onScroll={(event) => {
          const { scrollHeight, scrollTop, clientHeight } = event.currentTarget
          following.current = scrollHeight - scrollTop - clientHeight <= 12
          setShowJump(!following.current)
        }}
      >
        {!events.length && (
          <div className="flex min-h-full flex-col items-center justify-center gap-2 px-8 py-6 text-center">
            <MessagesSquare className="mb-2 size-8 text-muted-foreground" />
            <h2 className="text-base font-medium">
              {room.status === 'stopped' ? copy.empty : copy.begin}
            </h2>
            {room.status !== 'stopped' && (
              <p className="text-sm leading-6 text-muted-foreground">{copy.hint}</p>
            )}
          </div>
        )}
        <div className="mx-auto max-w-3xl space-y-6 px-6 lg:px-8">
          {events.map(({ id, post, reply, number, at }) => {
            const name = reply && memberName(reply.memberId)
            const attempts = deliveries.get(post.id) ?? []
            return (
              <article
                key={id}
                className="flex items-start gap-3 first:pt-6 last:pb-8"
                data-message-id={id}
              >
                <Avatar name={name} />
                <div className="min-w-0 flex-1">
                  <header className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <h3 className="text-sm font-semibold break-all text-foreground">
                      {name ?? copy.user}
                    </h3>
                    <time className="text-2xs tabular-nums" dateTime={new Date(at).toISOString()}>
                      {copy.clock.format(at)}
                    </time>
                    {reply ? (
                      <span>{copy.reply(number, reply.round)}</span>
                    ) : (
                      <span className="break-all">
                        {copy.addressed(number, post.recipients.map(memberName))}
                      </span>
                    )}
                  </header>
                  <p
                    dir="auto"
                    className="mt-1 text-sm leading-6 whitespace-pre-wrap wrap-anywhere"
                  >
                    {reply ? reply.answer : post.text}
                  </p>
                  {!reply && (
                    <div className="mt-2 space-y-0.5">
                      {attempts.map((d) => (
                        <Execution key={d.id} delivery={d} name={memberName(d.memberId)} />
                      ))}
                    </div>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      </div>
      {showJump && (
        <Button
          data-testid="jump-latest"
          variant="outline"
          size="pill"
          onClick={jump}
          className="absolute bottom-2 left-1/2 -translate-x-1/2"
        >
          <ArrowDown />
          {copy.jump}
        </Button>
      )}
    </div>
  )
}
