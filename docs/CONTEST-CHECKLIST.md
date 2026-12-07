# memos：Star Hunter 验收清单

更新：2026-12-08，北京时间。文档加入前的主线基准为 `80e924e77c6d73117226def1bf11c0c3a0876f3a`。后续文档提交不改变运行实现；最终包必须再绑定准确 main SHA。

## 完整资料与来源

用户要求将[完整参赛指南](Star-Hunter-Participation-Guide-2026-12-07.md)落实到仓库，供后续 Agent 读取。此文件逐字保存 2026-12-07 原文，SHA-256：`ceffee92af9d02ecda0abd3b7380f6b9ad8137c0cd9318d349b5bffb9829df6d`。其中“当前状态”和建议日程属于历史快照；不要将旧的待办或条件分数覆盖本清单。

官方当前来源：[选手指南](https://0x00.community/zh-CN/events/star-hunter/guide/)、[项目清单](https://0x00.community/zh-CN/events/star-hunter/projects/)、[赛事主页](https://0x00.community/zh-CN/events/star-hunter/)。截至本轮，指南指定 `acdev/SDK 1.2.3-ces.2`，提交只认 `main`，作品截止北京时间 2026-12-10 23:59:59；新一轮必须重新核对。

## 按实际使用顺序验收

- 首次初始化本地管理员。
- 在同一份数据上连续两轮创建、编辑带标签备忘。
- 每轮通过真实选图添加 PNG，确认附件显示与原有附件字节保留。
- 通过标签与独特正文词筛选；完全退出全部窗口和后端后核对账号、正文、标签、图片及实际修改的主题。

结构化动作映射：`create_tagged_memo` → 核心 2；`attach_memo_image` → 核心 3；`search_memos` → 核心 4。图片动作需要用户在原生选择器选图。

## 当前证据

- 已通过：开发 E2E 覆盖空库管理员初始化和两轮核心。公开镜像候选通过同数据两轮语义操作、真实图片、标签/正文搜索、原有附件哈希保留、深色主题、全部窗口和原生后端退出重开，以及 GTK Escape / 页面 Cancel 后再次上传。
- 可复核记录：[tests/VALIDATION.md](../tests/VALIDATION.md) 和 [tests/OS-REPLAY.json](../tests/OS-REPLAY.json)。保留其环境、候选 SHA、标记和限制，不重复宣称旧版结果为新版。
- 三应用均已从固定源码进行冻结依赖安装和干净 check/build；公开镜像候选与发布代码的运行文件已比对。文档更新后最终 main 与包的绑定在最终重建记录中刷新。
- 托管 CI 仍用原有 `acdev 1.2.3` check/build；本地 CES2 / E2E 独立通过。GitHub 因当前 OAuth 缺少 `workflow` scope 拒绝 CES2 / E2E 工作流更新；该补丁独立保存，没有用托管基线成功冒充 CES2 / E2E。

## 尚未通过或未知

- 首次管理员初始化本轮仅在开发 E2E 重跑；完整 OS 的 AbortSignal 中止未单独补验；曾有历史 React #130，不能声明已从根因修复。TCG 冷调用出现 `no_handler` 与成功的混合结果。
- 真实总管已通过自然语言选择并调用 create_tagged_memo、search_memos、attach_memo_image，覆盖三条不同核心，返回与磁盘/数据库逐项匹配；见 [CHIEF-ACCEPTANCE.json](../tests/CHIEF-ACCEPTANCE.json)。真实总管已初始化隔离管理员，并完成同一备忘两轮正文、两张 PNG、标签与正文筛选、切换 Dark、全窗口关闭。第一次重开发生 acdes 原生 SIGSEGV，不能判为稳定性通过；后续重开核对正文、两图、账号和本地存储 memos-theme=default-dark 均保留。原 17 个文件已核对哈希并恢复，测试数据另保留。
- 公开 12/05 镜像与官方 12/04 冻结环境等价关系未知；TCG 启动等待不能直接判为源码 Bug，也不能声称目标机冷唤起稳定通过。
- 官方优秀等级、+10 语义操作、+15 调用、原创功能分和排名均待官方判断。B 档基础 20 分同样以优秀为前提，当前没有已确认得分。

## 下一轮必要检查

1. 读取上述三份资料，核对当前 main / PR / CI；复用有准确提交和环境的证据，不盲目重跑。
2. 确认依赖或运行代码是否变化。若变化，再跑相关核心、动作、同数据两轮及全退出持久化；只改文档无需重复整轮 E2E。
3. 从准确 main 干净重建、保存文件树/执行位/包 SHA；逐项核对 README 与实际。
4. 目标环境可用时补齐 Chief 自然语言及冷唤起验收，保存失败和成功；官方公告未确认前保持待验。
5. 代码截止前收口；攻略投稿、申诉和领奖表属于独立后续事项，按完整指南检查日期和授权。

本地回归入口（工具版本先核对）：

```sh
bun install --frozen-lockfile
acdev check --platform linux
acdev build
acdev test tests/acceptance.e2e.ts
acdev test tests/actions.e2e.ts
```

## 2026-12-08 真实总管验收更新

真实总管已通过自然语言选择并调用 create_tagged_memo、search_memos、attach_memo_image，覆盖三条不同核心，返回与磁盘/数据库逐项匹配；见 [CHIEF-ACCEPTANCE.json](../tests/CHIEF-ACCEPTANCE.json)。真实总管已初始化隔离管理员，并完成同一备忘两轮正文、两张 PNG、标签与正文筛选、切换 Dark、全窗口关闭。第一次重开发生 acdes 原生 SIGSEGV，不能判为稳定性通过；后续重开核对正文、两图、账号和本地存储 memos-theme=default-dark 均保留。原 17 个文件已核对哈希并恢复，测试数据另保留。

使用公开 12/05 镜像、TCG、acdev/SDK 1.2.3-ces.2、客机 Bun 1.4.4；指定 FreeGG 的 gpt-6.1-sol，经本地 Responses 协议转换实际请求。图片是模型发起功能后，用户经正常文件选择器提供，未注入文件。Bridge 本身不重试 POST；OS SDK 的独立重试有单独记录。模型请求成功、应用调用成功、界面核心全通过和官方计分分别记录。官方优秀、分数及排名仍未知。
