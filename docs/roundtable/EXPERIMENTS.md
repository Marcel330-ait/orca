# 实验协议

保留问题、策略、成员、请求时间、回执和上下文来源。以单人、独立、公开三组在同一任务集上做配对比较。独立评审使用预先给定的答案或可复现执行结果。回答一致率单列。记录成功率、假完成率、验收失败率、重复劳动、通信开销、每个通过任务的成本、耗时、利用率、讨论后改答和资源消耗。分母、价格或统计不可用时记 Unknown。P0 仅提供原始 JSON。不得将本机少量连通性检查解释为效果实验。

## 本地基准

`node tests/tools/roundtable/benchmark.mjs` 在内存里运行 100 个四人房间，每条消息两轮，并发上限为二，共 800 次合成投递。它测量状态机开销，排除磁盘、网络、模型和 Electron。比较版本时固定 Node、机器、后台负载和迭代次数。

## Four real Codex seats

Run `node tests/tools/roundtable/four-live.mjs --live` only when authorized to use up to twelve ChatGPT subscription turns. The two rooms use separate profiles and exactly one shared user question each. The production adapter checks account type and provider. Each respondent generates a short name and code without history, then each discussion respondent must reproduce the exact four prior responses after the barrier. This tests isolation and public delivery, not expertise, spontaneous collaboration or quality gains. No leaders or roles. See PROGRESS for the dated result. All seats reported the same model. The minimum windows of overlapping admitted requests in the three batches were 3125, 1904 and 3302 ms. Server-side simultaneous inference cannot be inferred. Subscription usage, tokens and monetary cost are unknown.
