import React, { useState } from 'react'
import { Columns2, MessagesSquare, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { setupSchema, type Setup } from '../../../../shared/roundtable'

const names = ['小满', '青禾', '北辰', '白露']

export function RoomSetup({
  onCreate,
  onCancel,
  busy
}: {
  onCreate: (setup: Setup) => void
  onCancel?: () => void
  busy: boolean
}): React.JSX.Element {
  const [setup, setSetup] = useState<Setup>({
    title: '圆桌讨论',
    names: names.slice(0, 2),
    concurrency: 2,
    rounds: 1,
    mode: 'independent'
  })
  const changeNames = (next: string[]) =>
    setSetup({ ...setup, names: next, concurrency: Math.min(setup.concurrency, next.length) })
  const independent = setup.mode === 'independent'
  const result = setupSchema.safeParse(setup)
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
          <h1 className="text-xl font-semibold">新建群聊</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            每位成员使用独立的 Codex 上下文，只回复消息，不调用工具。
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="room-title">群聊名称</Label>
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
              成员 <span className="text-xs text-muted-foreground">{setup.names.length} / 4</span>
            </h2>
            <Button
              data-testid="add-member"
              type="button"
              variant="ghost"
              size="xs"
              disabled={setup.names.length >= 4}
              onClick={() =>
                changeNames([
                  ...setup.names,
                  names.find((name) => !setup.names.includes(name)) ?? ''
                ])
              }
            >
              <Plus />
              添加成员
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {setup.names.map((name, index) => (
              <div key={index} className="flex items-center gap-1">
                <Input
                  aria-label={`成员 ${index + 1} 的名字`}
                  maxLength={24}
                  required
                  aria-invalid={invalidNames}
                  data-testid={`member-${index}`}
                  value={name}
                  onChange={(event) => changeNames(setup.names.with(index, event.target.value))}
                />
                {setup.names.length > 2 && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost-muted"
                        size="icon-sm"
                        aria-label={`移除成员 ${index + 1}`}
                        onClick={() =>
                          changeNames(setup.names.filter((_, position) => position !== index))
                        }
                      >
                        <X />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="top" sideOffset={4}>
                      移除成员
                    </TooltipContent>
                  </Tooltip>
                )}
              </div>
            ))}
          </div>
          {invalidNames && (
            <p role="alert" className="mt-2 text-xs text-destructive">
              名字须唯一，只能用文字、数字、下划线或短横线，不能使用 all 或 everyone。
            </p>
          )}
        </div>
        <div className="space-y-3">
          <h2 id="mode-label" className="text-sm font-medium">
            协作方式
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
                独立回答
              </span>
              <span className="mt-2 block text-xs leading-5 text-muted-foreground">
                每人回答一次，互相看不到答案。
              </span>
            </RadioGroupItem>
            <RadioGroupItem variant="card" value="discussion" data-testid="discussion">
              <span className="flex items-center gap-2 text-sm font-medium">
                <MessagesSquare />
                自由讨论
              </span>
              <span className="mt-2 block text-xs leading-5 text-muted-foreground">
                从第二轮起可参考前一轮的回复。
              </span>
            </RadioGroupItem>
          </RadioGroup>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label htmlFor="room-concurrency">最大并发</Label>
            <Input
              id="room-concurrency"
              data-testid="concurrency"
              type="number"
              min={1}
              max={setup.names.length}
              required
              value={setup.concurrency || ''}
              onChange={(event) => setSetup({ ...setup, concurrency: Number(event.target.value) })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="room-rounds">每条消息最多轮数</Label>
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
            发送消息会使用 Codex 额度。{!independent && '单独 @ 一人只回复一轮。'}
          </p>
          {onCancel && (
            <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={onCancel}>
              取消
            </Button>
          )}
          <Button type="submit" size="sm" data-testid="create" disabled={busy || !result.success}>
            创建群聊
          </Button>
        </div>
      </form>
    </main>
  )
}
