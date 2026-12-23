# 架构与调研证据

基线 `ba23ca91accd052c8b8be81a9f8743e0b29b913c`。先读 AGENTS.md、.github/CONTRIBUTING.md、docs/development.md、docs/STYLEGUIDE.md 和 docs/agents-md-refs/cross-platform-support.md。

- A 核查了 electron.vite.config.ts、src/main/index.ts 的 registerMainProcessIpcHandlers、src/preload/api/runtime/runtime-bridge.ts 的 call/subscribe 和 src/main/ipc/runtime.ts。原生群聊经 src/main/runtime/rpc/methods/bot-groups.ts 的 BOT_GROUP_METHODS 进入 BotGroupRuntime。
- B 的 src/main/bots/bot-group-membership.ts 中 startMembers 每席新建会话。bot-group-delivery.ts 中 sendBotGroupMessage 先查重复，再异步派发。bot-group-turn-reservation.ts 中 reserveGroupTurns 读 40 条历史。bot-group-mention-handoffs.ts 中 handOffGroupMentions 能追加请求。docs/site/content/docs/cli/orchestration.mdx 说明 Run 自身不调度。Claude 入口是 src/main/claude/claude-stream-json-connection.ts 的 openClaudeStreamJsonConnection，其他 ACP 启动见 src/main/acp/launch/acp-launch-registry.ts 的 acpLaunchSpecFor。原生支持清单见 docs/site/content/docs/agents/native-chat.mdx。
- C 检查了 src/renderer/src/components/bots 下的 BotSidebarNewMenu、BotGroupChat、use-bot-group-transcript 和 use-bot-transcript-follow。复用 Orca 主题和组件，独立滚动，读历史时保持位置。原生分页列表不足以导出完整记录。
- D 复查发现 src/main/codex-cli/codex-read-only-app-server-args.ts 只设置审批策略。必须叠加 src/main/codex/structured/prompts/codex-structured-read-only.ts 的 codexReadOnlyMcpOff、reply-only 配置和显式只读沙盒。src/main/codex/app-server/codex-app-server-session.ts 中 runCodexAppServerSession 负责进程生命周期，原始错误可能带 stderr，不能外传。

## P0 数据流

同仓独立 Electron 入口 → 受信主帧专用 preload → 主进程校验命令、调度、持久化 → 只读 Codex App Server。只运行本机，独立 profile，无 SSH 或移动端代理。每次投递独立临时线程，以成员 ID 和可见消息重建上下文。roomMentions 解析收件人，轮次屏障冻结可见历史。回执绑定请求、成员、线程和 turn。重启不自动重放不确定的请求。
