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

## 边界

仅本地 Windows 桌面实验室，界面为简体中文。单独启动，尚未嵌入原群聊菜单。活动群不可增删成员，头像取名字首字，不支持多厂商、常驻供应商会话、私聊、工具、远程、移动、Leader、Research、成本硬预算和自动验收。整份存档随状态更新写入，超长群聊的性能未验证。供应商端是否已终止无法由本地停止证明。
