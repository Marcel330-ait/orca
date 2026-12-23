# 架构与调研证据

基线 `ba23ca91accd052c8b8be81a9f8743e0b29b913c`。先读 AGENTS.md、.github/CONTRIBUTING.md、docs/development.md、docs/STYLEGUIDE.md 和 docs/agents-md-refs/cross-platform-support.md。

- A 核查了 electron.vite.config.ts、src/main/index.ts 的 registerMainProcessIpcHandlers、src/preload/api/runtime/runtime-bridge.ts 的 call/subscribe 和 src/main/ipc/runtime.ts。原生群聊经 src/main/runtime/rpc/methods/bot-groups.ts 的 BOT_GROUP_METHODS 进入 BotGroupRuntime。
- B 的 src/main/bots/bot-group-membership.ts 中 startMembers 每席新建会话。bot-group-delivery.ts 中 sendBotGroupMessage 先查重复，再异步派发。bot-group-turn-reservation.ts 中 reserveGroupTurns 读 40 条历史。bot-group-mention-handoffs.ts 中 handOffGroupMentions 能追加请求。docs/site/content/docs/cli/orchestration.mdx 说明 Run 自身不调度。Claude 入口是 src/main/claude/claude-stream-json-connection.ts 的 openClaudeStreamJsonConnection，其他 ACP 启动见 src/main/acp/launch/acp-launch-registry.ts 的 acpLaunchSpecFor。原生支持清单见 docs/site/content/docs/agents/native-chat.mdx。
- C 检查了 src/renderer/src/components/bots 下的 BotSidebarNewMenu、BotGroupChat、use-bot-group-transcript 和 use-bot-transcript-follow。复用 Orca 主题和组件，独立滚动，读历史时保持位置。原生分页列表不足以导出完整记录。
- D 复查发现 src/main/codex-cli/codex-read-only-app-server-args.ts 只设置审批策略。必须叠加 src/main/codex/structured/prompts/codex-structured-read-only.ts 的 codexReadOnlyMcpOff、reply-only 配置和显式只读沙盒。src/main/codex/app-server/codex-app-server-session.ts 中 runCodexAppServerSession 负责进程生命周期，原始错误可能带 stderr，不能外传。

## P0 数据流

同仓独立 Electron 入口 → 受信主帧专用 preload → 主进程校验命令、调度、持久化 → 只读 Codex App Server。只运行本机，独立 profile，无 SSH 或移动端代理。每次投递独立临时线程，以成员 ID 和可见消息重建上下文。roomMentions 解析收件人，轮次屏障冻结可见历史。回执绑定请求、成员、线程和 turn。重启不自动重放不确定的请求。

## 实现地图

| 位置                                                      | 责任                                                                                              |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| src/shared/roundtable.ts                                  | 延迟加载的 Zod 命令与存档协议，Invoke 为厂商无关的调用接口                                        |
| src/preload/roundtable.ts、src/main/roundtable/desktop.ts | 专用窗口、主帧及 URL 校验、禁止导航、只暴露读取、订阅和严格类型的命令，系统保存对话框选择导出位置 |
| src/main/roundtable/lab.ts、archive.ts                    | 串行原子替换、写入后再派发、单活动房间、重启封存、禁止导出覆盖存档                                |
| src/main/roundtable/scheduler.ts                          | 按用户消息排队，按轮次派发，受限并发，重复 ID 比较内容，未清理的调用继续占位                      |
| src/main/roundtable/codex.ts、codex-events.ts             | Orca 管理的独立 App Server、临时线程、配置验证、早到通知缓存，线程和 turn 双重匹配                |
| src/renderer/src/components/roundtable/                   | 成员、策略、时间线、执行详情、输入和回看。src/renderer/src/roundtable.tsx 使用 Orca 主题和控件    |
| config/scripts/roundtable/                                | Electron 和 Vite 构建、Windows 启动                                                               |
| tests/tools/roundtable/                                   | 确定性检查、Playwright CDP、存档重开、验收统计与基准                                              |

### 投递语义

独立模式只带本人曾收到的问题和自己的回复。自由讨论把之前的公开消息和已结束轮次的回复作为引用，不注入领导、分工或互评建议。每次携带最近 16 条历史，每条最多 4000 个 UTF-16 代码单元，完整原文留在本机。当前输入最多 8000 个代码单元。每人每次投递均创建新的真实临时线程。跨轮记忆由成员可见历史重建，不复用供应商旧线程。

调度器复用 src/shared/bots/bot-group-mentions.ts 的 roomMentions，保留 @everyone，并映射 @all。@ 选择回答者，自由讨论中定向消息仍公开。单收件人只派一轮。某轮未完整返回则取消本条后续自动轮。超时为 120 秒，保留未清理的占位，不自动重试。队列、请求启动、供应商回执、最终回答分开存储，只有匹配成功的最终回答计为已回复。没有自动 Accepted 状态。

桌面支持同时存在一个活动群和多个只读历史群。存档与导出为明文，包含消息和回执标识，分享前应检查。原始 CLI 日志、配置、凭证不进入记录。后台窗口禁止弹出文件选择器。测试直接调用相同的导出处理逻辑。

## Orca 桌面主窗口

- AppWorkspaceShell 持有入口和面板。TitlebarLeftControls 渲染双气泡按钮。use-native-roundtable 延迟加载 NativeRoundtableDialog，复用群聊组件和 Orca Dialog。草稿保留在面板父组件中，有待处理投递时必须先完成或停止。小窗口可滚动到停止按钮。
- src/preload/index.ts 复用隔离主帧的 window.roundtable。src/main/ipc/roundtable.ts 延迟安装 src/main/roundtable/native.ts。读取和写入均校验主窗口、主帧、受信任文档和当前配置目录。只有当前所有者接收状态更新。远程、移动、次级窗口没有入口。
- 每个 Orca 配置一份 profiles/<id>/roundtable-v1.json。实验室有独立存档，不自动导入。页面重新加载时停止旧调度，等待清理和存盘，再交给新页面。取消退出时保持状态推送，正式退出时加入 Orca 的限时清理队列。崩溃后未完成的记录标记为中断，不重新调用模型。
- Windows 在已安装依赖的仓库运行 `powershell.exe -NoProfile -File config/scripts/roundtable/start.ps1 -Native`，需要重建时加 `-Rebuild`。接受 `-ProfileDirectory` 设置独立用户数据路径。省略 `-Native` 可单独启动实验室。完整桌面环境按上游贡献指南安装原生依赖。
