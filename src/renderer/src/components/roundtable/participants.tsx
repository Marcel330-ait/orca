import React from 'react'
import { Activity, CircleAlert, CircleCheck, Clock3, Loader2, Square } from 'lucide-react'
import { cn } from '@/lib/class-names'
import type { Delivery, Room } from '../../../../shared/roundtable'
import { useLabLanguage } from './lab-language'
import { transcriptCopy } from './transcript-copy'

export { modeNames, roomStatus } from './transcript-copy'

export function Avatar({ name }: { name?: string }): React.JSX.Element {
  const copy = transcriptCopy[useLabLanguage()]
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-medium',
        name ? 'border bg-secondary text-secondary-foreground' : 'bg-foreground text-background'
      )}
    >
      {name ? Array.from(name)[0] : copy.initial}
    </span>
  )
}

function inFlight({ status }: Delivery): boolean {
  return status === 'starting' || status === 'received'
}

export function DeliveryStatus({ delivery }: { delivery: Delivery }): React.JSX.Element {
  const copy = transcriptCopy[useLabLanguage()]
  const { status } = delivery
  const failed = status === 'failed' || status === 'timed-out' || status === 'interrupted'
  const Icon = inFlight(delivery)
    ? Loader2
    : failed
      ? CircleAlert
      : status === 'queued'
        ? Clock3
        : status === 'cancelled'
          ? Square
          : CircleCheck
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 text-xs',
        failed ? 'text-destructive' : 'text-muted-foreground'
      )}
    >
      <Icon className={cn('size-3', inFlight(delivery) && 'motion-safe:animate-spin')} />
      {copy.delivery[status]}
    </span>
  )
}

export function Participants({ room }: { room: Room }): React.JSX.Element {
  const copy = transcriptCopy[useLabLanguage()]
  const { members, deliveries, setup } = room
  const counts = [
    [copy.concurrency, `${deliveries.filter(inFlight).length} / ${setup.concurrency}`],
    [copy.limit, copy.rounds(setup.rounds)],
    [copy.delivery.queued, deliveries.filter((d) => d.status === 'queued').length],
    [copy.delivery.replied, deliveries.filter((d) => d.status === 'replied').length],
    [copy.usage, copy.unknown]
  ]
  return (
    <aside
      aria-label={copy.panel}
      className="scrollbar-sleek w-52 shrink-0 overflow-y-auto border-l bg-muted/25 px-5 xl:w-60"
    >
      <h2 className="flex h-14 items-center gap-2 text-sm font-medium">
        {copy.members} <span className="text-xs text-muted-foreground">{members.length}</span>
      </h2>
      <ul className="space-y-5 pb-6">
        {members.map((member) => {
          const work = deliveries.filter((d) => d.memberId === member.id)
          const delivery =
            work.find(inFlight) ?? work.find((d) => d.status === 'queued') ?? work.at(-1)
          const model = work.findLast((d) => d.receipt?.model)?.receipt?.model
          return (
            <li key={member.id} className="flex items-start gap-2.5">
              <Avatar name={member.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{member.name}</p>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  {delivery ? (
                    <>
                      <DeliveryStatus delivery={delivery} />
                      {copy.round(delivery.round)}
                    </>
                  ) : (
                    copy.idle
                  )}
                </div>
                {model && (
                  <p className="mt-1 font-mono text-2xs break-all text-muted-foreground">{model}</p>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      <section className="border-t py-5">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-medium">
          <Activity className="size-4" />
          {copy.scheduling}
        </h2>
        <dl className="space-y-3 text-xs tabular-nums">
          {counts.map(([label, count]) => (
            <div key={label} className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{label}</dt>
              <dd>{count}</dd>
            </div>
          ))}
        </dl>
      </section>
      <p className="border-t py-5 text-xs leading-5 text-muted-foreground">
        {copy[setup.mode]}
        {copy.context}
      </p>
    </aside>
  )
}
