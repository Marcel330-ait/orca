# 进度

2026-12-23 UTC，在 D 盘克隆 Fork 开发分支。A、B、C 并行，C 退出后 D 启动。四份调研均有源码证据，主控复查调度、权限和 Windows 约束。项目依赖按锁文件安装，Node 与 pnpm 位于项目外的 D 盘。验收清单 v1 已登记。恢复时先检查分支、git status、TASKS 和 ACCEPTANCE。

## 运行 Roundtable

Windows 在仓库根目录执行以下命令。已配置的工作区只需最后一行。首次安装使用 Node 24.16+ 的 24.x、pnpm 12.18.0、本地已用 ChatGPT 登录的 Codex CLI。项目自带的独立入口只需少量原生依赖，完整 Orca 构建仍按 docs/development.md 操作。

```powershell
pnpm install --frozen-lockfile --ignore-scripts
pnpm run build:packages
node node_modules/electron/install.js
powershell.exe -NoProfile -File .\config\scripts\roundtable\start.ps1 -Rebuild
```

不带 -Rebuild 可直接打开已构建版本。可传 -ProfileDirectory 指定存档目录，默认在应用数据目录的 Orca Roundtable 下。手动使用时不要设置后台测试变量。新建群聊时设置 2–4 名成员、并发和模式。直接发言或 @all 广播，@名称 定向。暂停仅阻止新调度，停止或关闭窗口会封存。展开收件人行查看真实回执。导出 JSON 包含所有原文、收件人、上下文 ID、线程与 turn、状态和时间。费用及不可得用量以 null 表示未知。

## 验证进度

首轮离线草稿使用尚未提交的代码，9 通过、2 失败、1 缺失。I3 在异步终态前读取，I2 依赖 I3 产生数据。改为轮询终态快照并为 I2 独立生成存档。第二轮草稿 11 通过、0 失败、1 缺失。两轮均为过期的失败记录。独立复核后补充存档完整性、路径别名保护、停止说明、测试供应商隔离与旧报告检查。最终结果以匹配当前 SHA 的独立报告为准。

32a285f0 上 12 项通过。两位真实 Codex 成员使用不同线程和 turn，第二位复述了第一位的四个字母。仓库检查 43 项中 5 项失败，包括组件规范、React 编译、界面本地化和两个运行时检查进程异常。该报告在修复后过期。已改用稳定成员标识、原生组件变体、双语文案，降低复查并行度。最终验收报告保存在工作区外或忽略的 out 目录，避免为记录结果改变被测 SHA。

## 边界

仅本地 Windows 桌面实验室，默认简体中文，可切换英文。部分主进程提示仍以原文显示。单独启动，尚未嵌入原群聊菜单。活动群不可增删成员，头像取名字首字，不支持多厂商、常驻供应商会话、私聊、工具、远程、移动、Leader、Research、成本硬预算和自动验收。整份存档随状态更新写入，超长群聊的性能未验证。供应商端是否已终止无法由本地停止证明。

## Four-seat acceptance

RT-8D independently accepted four-real-v1 on clean 8ecd7c347a8772814e4f52c7a3cdef0e4b27fcf0, 2026-12-23T07:41:49.216Z. Expected 14, executed 14, passed 14, failed 0, missing 0, skipped 0. Reviewer recomputed checks over both raw archives, snapshots and report before native integration started. Distinct receipts for all 12 turns. All three batches had four overlapping admitted deliveries. This evidence is historical and stale for later commits, as is the earlier P0 evidence. No further model turns allocated to the native checks.

## Native integration

RT-9B/C implemented the per-profile host and native desktop panel. RT-9D reviewed the sources and flagged the quit veto, cancelled navigation and local account disclosure. The lead addressed all three and added scrollable compact viewport access. Native regression uses `node tests/tools/roundtable/native.mjs` after package setup. It builds fresh output and never resumes its paused model queue. Reports in out/roundtable-reports are local only. Require the exact reviewed SHA, finished=true, stale=false, complete IDs and a clean worktree. Earlier reports are stale at any newer SHA. See the delivery manifest for the final independent verdict.

The first native gate at 3e18362e selected 44 checks. Two failed (unlisted preload source and missing C++ build environment before unit tests). The 18 offline checks from that revision are historical. Keep the failure and all superseded reports separate. The local machine has a portable compiler and SDK. Use the project's original native-runtime probes to verify compiled dependencies before the corrected gate.
