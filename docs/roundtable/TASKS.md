# 任务与所有权

每个工作项提交给其他人复核后，才可进入自动检查和集成验收。任何执行者均无自批权。并发上限含主控为 4。共享 checkout，按文件串行集成。

| ID    | 负责人、范围和交付                          | 依赖              | 预算和验收                                 |
| ----- | ------------------------------------------- | ----------------- | ------------------------------------------ |
| RT-0A | arch，进程和 IPC，只读报告                  | 检出              | 3 分钟，指出真实扩展点                     |
| RT-0B | infra，会话、厂商和编排，只读报告           | 检出              | 3 分钟，确认隔离与投递路径                 |
| RT-0C | ux，界面、入口和滚动，只读报告              | 检出              | 2 分钟，附组件和约束                       |
| RT-0D | verify，复核 A/B/C，风险与验收              | 初步报告          | 2 分钟，独立检查源码                       |
| RT-1  | 主控，文档和共享协议                        | 四份报告          | 实现前冻结 P0 边界                         |
| RT-2A | arch，src/main/roundtable/scheduler.ts      | 协议              | 限时 8 分钟，队列与屏障满足 U1–U9          |
| RT-2B | infra，src/main/roundtable/codex*.ts        | 协议              | 限时 8 分钟，真实回执、最小权限            |
| RT-2C | ux，src/renderer/src/components/roundtable/ | 协议              | 限时 9 分钟，可用的三栏群聊                |
| RT-3  | verify，独立测试与复核                      | 协议与实现        | 限时 7 分钟，固定用例、指出缺陷            |
| RT-4  | 主控，Electron、存储、构建、证据与集成      | RT-2              | 单桌面实例，少量短订阅回合，复核后实测     |
| RT-5A | arch，独立审查连接器和验收脚本              | RT-2B、RT-3、RT-4 | 2 分钟，检查隔离、超时与误报               |
| RT-5B | infra，独立审查存档、调度和桌面边界         | RT-2A、RT-4       | 2 分钟，检查停止与导出安全                 |
| RT-6  | verify，独立复核最终回执和集成报告          | 最终构建          | 复查代码 SHA、计数、状态和限制             |
| RT-7B | infra，时间线、成员栏、对应文案             | 初次仓库检查      | 3 分钟，改用标准触发器、双语文案           |
| RT-7C | ux，创建、输入、对应文案                    | 初次仓库检查      | 3 分钟，稳定成员标识、标准输入框、双语文案 |
| RT-7D | 主控，房间与语言切换、整合                  | 初次仓库检查      | 降低检查进程并发，核对全部检查和新版验收   |

## RT-8 · four-real-v1

- RT-8L · lead owns tests/tools/roundtable live runner and docs, after P0. Production UI, two messages, 12 Codex turns maximum, no retries, local receipts only.
- RT-8D · independent verifier reads protocol, runner and fresh results only. No provider calls. Review must precede native edits.
- RT-8B · infrastructure researcher reads Windows build and profile constraints only. No build or edits, five minutes. Report launch options to lead.

## RT-9 · native desktop after RT-8D acceptance

- RT-9B · infrastructure worker owns lazy native IPC, main-process bootstrap and quit teardown. Main window+frame only, same provider and per-profile archive. Local edits and targeted lint only.
- RT-9C · UI worker owns desktop shell and native Roundtable components. Accessible titlebar entry and native panel, safe dismissal, no standalone regressions. Local edits and targeted lint only.
- RT-9L · lead owns preload, isolated host validation, launcher, evidence, docs and integration fixes. No additional subscription turns.
- RT-9D · independent reviewer owns read-only review of integrated diff and machine results. No code changes or model calls. Review after workers, then independently inspect final artifacts.

## RT-10 · native prerequisites and final verification

- RT-10B · infrastructure worker compiles Orca's patched node-pty and Windows process tree from installed dependency sources using the existing portable Windows SDK and MSVC. Only generated dependency artifacts and isolated D-drive build directories. No edits to tracked dependencies or test gates.
- RT-10L · lead builds four Windows add-ons, adds the isolated preload entry to the web typecheck project and reruns native verification on the corrected commit. RT-9D reviews the results. No live turns.
