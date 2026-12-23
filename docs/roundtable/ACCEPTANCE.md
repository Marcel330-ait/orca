# 验收清单 v1

在实现和执行前登记。每一条独立计数，预期 12。缺失、跳过、崩溃、超时、未核实、过期、重复 ID、部分执行均使总体验收失败。报告含代码 SHA、时间、套件版本、预期、执行、通过、失败、缺失和跳过。代码变更使旧报告过期。独立复核与集成均必需。

| ID  | 必须观察的结果                                       |
| --- | ---------------------------------------------------- |
| U1  | 四成员并发不超限                                     |
| U2  | 并发一的独立回答也看不到其他人的答案                 |
| U3  | 自由讨论两轮，上一轮完成后才可见，结束后无继续派发   |
| U4  | 定向与 @all 广播，未知收件人不误发                   |
| U5  | 相同 ID 重放幂等，冲突拒绝                           |
| U6  | 错误线程和错误轮次不成为当前回答                     |
| U7  | 超时后迟到回复不入账                                 |
| U8  | 暂停不派发，恢复继续                                 |
| U9  | 停止后迟到回调和命令不重启                           |
| I1  | 至少两个真实不同 Codex 线程，各自匹配成功回执        |
| I2  | 存储重开与完整 JSON 导出，包含真实状态               |
| I3  | 隐藏窗口固定视口，滚动查看历史时插话及新回复不抢位置 |

## 执行

在已构建 process-host 的干净 checkout 中运行。测试入口每次重新生成桌面 bundle，使用独立临时目录和隐藏窗口。I1 在自由讨论房间依次定向请求两位成员，比较两条不同线程、不同 turn、第二条上下文引用和复述内容。I2 重开存档并逐字段比较导出，不点击原生保存对话框。I3 使用单独的测试主进程，强制注入演示回复，固定 1280 × 820。U1–U9 通过生产状态机和事件解析器执行，不依赖 PTY。

```powershell
$env:ORCA_BACKGROUND_LAUNCH = '1'
node tests/tools/roundtable/run.mjs --live
node tests/tools/roundtable/run.mjs --verify <report.json>
node tests/tools/roundtable/benchmark.mjs
```

带 --live 的检查消耗两个短 Codex 订阅回合。省略时不调用模型，I1 缺失，I2 使用独立测试数据，总体按失败退出。报告与截图写入 out/roundtable-reports 下每次新建的目录。--verify 对照当前 HEAD 和工作区状态，旧 SHA 或脏工作区均标为 Stale。报告只记录该次运行，不能证明后续变更。

## four-real-v1 · before native integration

Two empty profiles, production hidden Electron renderer and Codex provider. One @all post per profile. No retries. Independent 4 × 1, discussion 4 × 2. Four concurrent slots. Predeclare 14 checks, I1–I4 and D1–D8 for the 12 ordered recipient deliveries plus I-room and D-room for end-to-end UI, round barrier, overlapping calls, setup, stop and persisted state. Require distinct ephemeral threads and turns, monotonic receipts, exact per-delivery context IDs, own name plus five uppercase letters on first contact, and all four previous strings reproduced by each second-round recipient. No extra deliveries. Record provider receipt overlap separately. A failed first room blocks the second. Require clean, stable SHA. Fail closed on missing, skipped, crashed, stale or incomplete results. Independent review of raw evidence is required before editing native Orca.

## native-offline-v1 · before desktop validation

Expected 18. U1–U9 (unchanged scheduler/adaptor invariants), I2 (synthetic archive safety), I3 (isolated fixture application), N1 (hidden Orca main window, fixture archive and real UI), N2 (untrusted window, invalid command and hidden save refusals), N3 (create, minimize, reopen, retain draft), N4 (paused @all and @member, nine queued, dismissal blocked), N5 (stop reachable at 900×650 and 600×400, cancel without starting), N6 (committed reload closes owner and archives without replay), N7 (second launch restores three rooms). Run on freshly built desktop output in an isolated disposable dev home. No real requests. Failure on any mismatch, timeout, unclean exit, unverified or missing check. This has separate scope from four-real-v1 and P0 I1.
