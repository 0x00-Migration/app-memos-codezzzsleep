# Memos for Dopame OS

Memos 是一款支持 Markdown、标签和图片附件的轻量笔记应用。此仓库是 Star Hunter 的 Dopame OS Linux x86_64 参赛作品。

## 原项目

[Memos 26.11.3](https://github.com/usememos/memos/releases/tag/26.11.3)，上游提交 `09a874553a767d0b627c430b896809cf4cf8c3e6`，采用 [MIT 许可证](LICENSE)。`vendor/memos/memos` 是官方 Linux amd64 发布包里的可执行文件。下载时已按发布页的 `checksums.txt` 校验，解包后文件的 SHA-256 为 `53b6292c621b47354178d623395e84bf18837307f039db0e2f67b96eae92fabf`。

## 安装和使用

将解包后的构建目录放到 Dopame OS 的 `~/.local/share/acde/packages/memos/`，使 `package.json`、`web/` 和 `backend/` 直接位于该目录下。若系统设置了 `XDG_DATA_HOME`，使用其中的 `acde/packages/memos/` 目录。应用列表出现 **Memos** 后即可打开，无需另装数据库或服务。[Dopame 包目录说明](https://docs.dopame.ai/zh/guide/install/)

首次打开时，在初始化页设置用户名和密码，创建本地管理员。之后可以在时间线编辑区直接写备忘。

在 Linux x86_64 开发机上，使用本仓库固定的 acdev/SDK 1.2.3-ces.7 和 Bun 1.4.5 构建。`acdev build` 输出 `.acde/`，`acdev dev` 在开发运行时打开应用。

```sh
curl -fsSL https://dl.0x00.community/ces/acdev/ces-7/install.sh | sh -s -- --version 1.2.3-ces.7 --no-modify-path
export PATH="$HOME/.acdev/bin:$PATH"
acdev --version
bun install --frozen-lockfile
acdev check --platform linux
acdev build
```

## 改动及依赖

- `server.ts` 让 Dopame 自动启动和停止 Memos 进程，通过 `ACDE_APP_SOCKETS` 中的随机短文件名（`m-` 加八字符随机后缀，AF_UNIX）转发同源页面、接口和附件请求。每次启动使用新名称，避免强制终止后残留的 socket 阻塞重开。
- 实时更新沿用 Memos 的 SSE 连接。适配层允许连接等待上游每 30 秒发送的心跳。
- 切换筛选或搜索时，旧列表请求可能被页面取消。适配层给这条本地只读请求单独设置 15 秒上限，避免取消中途打断 SQLite 查询并留下误导性的内部错误日志。
- `public/` 包含从同版本发布版提取的前端文件。Dopame 运行时直接读取安装包里的 ES 模块，页面和 API 仍由随包的 Memos 后端提供。
- `public/dopame/semantics.js` 为没有名称的备忘编辑框补充 `Memo content` 可访问名称，供总管和测试通过文本框的角色与名称定位；不覆盖上游已有名称。
- 随包服务为 Memos 26.11.3。程序通过 SQLite 保存数据，默认把数据库和附件写入 `ACDE_APP_DATA`。公开的 Dopame OS 2026-12-03 镜像将该目录放在临时文件系统里，适配层在检测到这一情况时使用已挂载的本应用私有存储 `storage/app-memos/memos-backend/`。系统升级后，如果默认目录尚无数据库，应用继续使用此处已有的数据。验收所需功能无需现场安装服务或配置第三方账号。

## 核心功能怎么验

1. **首次注册成为管理员。** 打开 Memos，在初始化页设定用户名和密码，选择 **创建管理员账号**（**Create admin account**）。完成后应进入时间线，菜单中显示自己的账号。
2. **写带标签的备忘。** 在时间线编辑区输入 `Dopame 验收笔记 #starhunter`，选择 **Save**。时间线应显示新备忘，侧栏应出现 `#starhunter` 标签。
3. **给备忘附一张图片。** 写第二条备忘 `图片附件检查 #starhunter`，从编辑区的 **Add → Add attachment** 选择本机 PNG 或 JPEG，再保存。时间线上应显示图片缩略图，点击后可预览。
4. **按标签筛选、按关键字搜索。** 建一条带其他标签的备忘，再点击侧栏的 `#starhunter`，应只看到对应标签的备忘。点侧栏 **Search**，选择 **Text**，搜索 `图片附件检查`，应命中带图片的备忘。完全退出应用再打开，备忘、标签和图片应仍可访问。

## Dopame 总管动作

先在 Memos 中登录。总管可调用三个动作，均使用当前 Memos 账号。

动作沿用 Memos 的现有会话续期流程，缓存访问令牌过期时可继续使用仍有效的登录会话。会话失效或退出登录后返回 `sign_in_required`。

| 动作 | 对应核心 | 自然语言任务与预期结果 |
| --- | --- | --- |
| `create_tagged_memo` | 2 | 请总管创建一条含 `Dopame 随手记` 的私有备忘，标签设为 `starhunter`。总管返回备忘引用，时间线显示新增备忘。 |
| `search_memos` | 4 | 请总管按关键词 `随手记` 和标签 `starhunter` 找出刚才的备忘。结果包含符合条件的备忘引用、标签和摘要。 |
| `attach_memo_image` | 3 | 请总管为这条备忘添加图片。在 Memos 窗口选择一张不超过 4 MiB 的 PNG 或 JPEG。动作返回附件引用，备忘显示图片。也可在选择前取消。 |

`tests/actions.e2e.ts` 验证这三个动作的开发调用链、选图取消、损坏图片拒绝和正常上传。完整系统的总管自然语言任务、审批和原生文件选择器须单独验收，开发测试不代表这些流程已通过。当前证据及待验项目见 [tests/VALIDATION.md](tests/VALIDATION.md)。

图片动作被中止或页面取消后，尚未返回的系统选图器仍须先关闭；在它结束前再次调用会返回 `picker_busy`。迟到的选图结果不会再读取文件或上传附件。`npm run test:picker` 提供不依赖原生运行时的取消竞争回归；它不证明历史原生崩溃已修复。

公开镜像的 TCG 软件仿真中，一次应用已关闭时的搜索调用因 10 秒内未注册处理器返回 `no_handler`；另一次关闭后直接调用成功，先打开应用并等页面就绪后的调用也成功。冷启动时限和稳定性仍需在目标验收环境确认，不能由这些结果推定已通过官方总管冷唤起验收。当前使用建议是先打开 Memos，等待页面就绪并登录后再调用。

## 验证环境

早期开发验证使用 acdev/SDK 1.2.3-ces.2、Bun 1.4.5 完成配置检查、构建及两个开发 E2E 测试。核心测试用文本框角色和 `Memo content` 名称定位编辑器，运行两轮备忘、附件、标签筛选及关键词搜索，结束时退出登录再登录；它没有验证全部窗口和后端退出后的重开。

当前 GitHub CI 固定 acdev/SDK 1.2.3-ces.7 和 Bun 1.4.5，执行冻结依赖安装、配置检查、headless 开发 E2E、构建及产物上传。安装包排除测试诊断，失败时另存 E2E 诊断。开发 E2E 与真实总管、完整 OS 两轮和重开分别记录，托管测试不替代后两项。2026-12-09 核对的官网默认安装器为 CES.10；本仓库构建使用上面的 CES.7 专用入口和固定版本。历史验证保留各自原环境。

既有完整系统记录来自 Dopame OS 官方公开的 2026-12-03 x86_64 镜像：首次注册和两轮备忘、附件、标签筛选及关键词搜索通过，第二轮使用第一轮保留的数据；关闭应用再打开后，账号、备忘、图片和更改后的主题保留。这些历史结果不替代本轮候选包的完整系统复验。开发时可运行 `acdev test tests/acceptance.e2e.ts` 复测核心流程。

本轮候选包另在官方公开的 2026-12-05 x86_64 镜像完成两轮语义控件操作：复用已登录的本地测试账号，新增带图备忘、标签筛选和正文搜索，第二轮保留第一轮数据；只读比对确认已有备忘和附件字节未变。通过实际设置控件将主题改为深色，关闭所有 Memos 窗口并确认原生后端退出，再打开后账号、正文、标签、附件字节与主题均保留。首次管理员初始化仅在本轮开发 E2E 中重新验证，未在这次候选完整系统测试重建空库。

同一候选的真实 GTK 选图窗口按 Escape、应用图片对话框按 Cancel 均返回 `cancelled`，目标备忘及附件未变；随后重新调用并选择 PNG 上传成功。这是开发工具按语义控件和真实系统选择器驱动的验证，不等于总管独立完成自然语言任务。请求中止的 AbortSignal 路径尚未在完整系统单独复测。

历史完整系统断网时，中文备忘、标签、关键词搜索和 PNG 附件可用；既有记录还覆盖后端强制终止后的恢复、会话过期刷新和实时更新。这些范围没有在本轮候选上全部重跑。可运行 `acdev test tests/actions.e2e.ts` 复测开发选择器取消、损坏图片和正常上传。

在软件仿真的完整系统里曾遇到一次重开时的 React #130。通过界面的重新加载恢复，后续连续六次关闭重开均未复现。

## AI 工具

使用 OpenAI Codex 辅助编写 Dopame 适配层、验证交互及整理文档。

## 参赛指南与后续维护

后续维护者与 Agent 请先读 [AGENTS.md](AGENTS.md)、[完整 Star Hunter 参赛指南](docs/Star-Hunter-Participation-Guide-2026-12-07.md)和[本项目验收清单](docs/CONTEST-CHECKLIST.md)。完整指南保留 2026-12-07 原文；当前证据与待验项以验收清单和验证记录核对，不能把历史建议或条件分数当作官方结论。

## 当前 CES.7 补验

2026-12-08 CES.7 补验：可续期登录会话修复 [#7](https://github.com/0x00-Migration/app-memos-codezzzsleep/pull/7) 和冷启动动作提前注册修复 [#8](https://github.com/0x00-Migration/app-memos-codezzzsleep/pull/8) 已合入 main。真实总管的冷调用前后对照由 `no_handler` 变为返回预期备忘；同一备忘两轮、两图、深色主题及重开后读回均有实际界面和磁盘证据。首次重开补验任务在首帧前提前结束，其失败记录保留；续接完成只读核对。原 17 个文件已恢复并核对哈希。**早期 acdes 原生 SIGSEGV 仍未归因或确认修复，稳定性验收仍未闭环。** [当前逐项证据](tests/CURRENT-ACCEPTANCE-20261208.json)和[原生崩溃责任边界](docs/NATIVE-CRASH.md)分别记录；后续成功不抹掉原崩溃。

## 早期真实总管验收记录（CES.2）

2026-12-08：自然语言实际调用 create_tagged_memo、search_memos、attach_memo_image 已完成，返回与真实存储匹配。真实总管已初始化隔离管理员，并完成同一备忘两轮正文、两张 PNG、标签与正文筛选、切换 Dark、全窗口关闭。第一次重开发生 acdes 原生 SIGSEGV，不能判为稳定性通过；后续重开核对正文、两图、账号和本地存储 memos-theme=default-dark 均保留。原 17 个文件已核对哈希并恢复，测试数据另保留。

[逐项证据与环境](tests/CURRENT-ACCEPTANCE-20261208.json)；[验收清单](docs/CONTEST-CHECKLIST.md)。正常图片选择需要用户参与；上述本地结果不代替正式环境与官方评分。

## 当前总管模型配置

当前总管开发验收只使用 DeepSeek（TokenRhythm，`deepseek-v4.1-flash-1017`）。旧模型服务和桥接入口已删除。旧提供者的原始验收文件移出参赛代码并私有保存；本文与验收清单仅展示中性历史说明，不将旧结果改称为 DeepSeek 新测试。[当前记录](tests/CURRENT-ACCEPTANCE-20261208.json)。
