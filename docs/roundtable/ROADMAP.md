# 路线图

1. P0 本地 2–4 席，定向、广播、独立与自由讨论，限流、暂停、停止、JSON 记录和真实会话验证。
2. P1 已接入 Orca 桌面主窗口。后续补充原生入口的订阅实测和 Windows 完整安装包验证。为各厂商独立核查订阅、权限与回执语义。增加活动房间成员管理、头像、远端和移动端。引入明确授权的外部 API 与 MCP。
3. P2 基于 src/main/runtime/orchestration/coordinator/dispatch/task-dispatch-refusal.ts 的 unmetTaskDependencies 和 db/tasks/task-start-claim.ts 的 claimTaskForStart 评估 DAG、优先级、文件所有权、死锁、限速退避、断点恢复和独立审核。共享工作区分开陈述、工具回执和裁决。
4. P3 Leader 与 Research 策略共用调度接口。研究静默期、匿名、选举、私聊、公开工具和共享记忆。先实现请求、时间、令牌、API 硬预算与可追溯计量，再评估动态模型路由和规模扩展。无可比基准前不作性能结论。
