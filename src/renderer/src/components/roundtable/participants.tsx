import React from 'react'
import { Activity, CircleAlert, CircleCheck, Clock3, Loader2, Square } from 'lucide-react'
import { cn } from '@/lib/class-names'
import type { Delivery, Room } from '../../../../shared/roundtable'

export const modeNames = { independent: '独立回答', discussion: '自由讨论' }
export const roomStatus = { running: '开放中', paused: '已暂停', stopped: '已封存' }
const deliveryStatus = {
  queued: '排队中',
  starting: '请求中',
  received: '已接收',
  replied: '已回复',
  failed: '失败',
  'timed-out': '已超时',
  cancelled: '已取消',
  interrupted: '已中断'
}

export function Avatar({ name }: { name?: string }): React.JSX.Element {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-medium',
        name ? 'border bg-secondary text-secondary-foreground' : 'bg-foreground text-background'
      )}
    >
      {name ? Array.from(name)[0] : '我'}
    </span>
  )
}

function inFlight({ status }: Delivery): boolean {
  return status === 'starting' || status === 'received'
}

export function DeliveryStatus({ delivery }: { delivery: Delivery }): React.JSX.Element {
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
      {deliveryStatus[status]}
    </span>
  )
}

export function Participants({ room }: { room: Room }): React.JSX.Element {
  const { members, deliveries, setup } = room
  const counts = [
    ['当前并发', `${deliveries.filter(inFlight).length} / ${setup.concurrency}`],
    ['每条最多', `${setup.rounds} 轮`],
    ['排队中', deliveries.filter((d) => d.status === 'queued').length],
    ['已回复', deliveries.filter((d) => d.status === 'replied').length],
    ['Token 与费用', '未知']
  ]
  return (
    <aside
      aria-label="成员与调度"
      className="scrollbar-sleek w-52 shrink-0 overflow-y-auto border-l bg-muted/25 px-5 xl:w-60"
    >
      <h2 className="flex h-14 items-center gap-2 text-sm font-medium">
        成员 <span className="text-xs text-muted-foreground">{members.length}</span>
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
                      <DeliveryStatus delivery={delivery} />第 {delivery.round} 轮
                    </>
                  ) : (
                    '暂无请求'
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
          调度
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
        {setup.mode === 'independent'
          ? '成员独立作答，互相看不到答案。'
          : '成员可参考前一轮的公开回复。单独 @ 一人只回复一轮。'}
        每次投递使用独立的 Codex 上下文，只回复消息，不调用工具。
      </p>
    </aside>
  )
}
