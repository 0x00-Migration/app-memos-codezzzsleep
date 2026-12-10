# Memos candidate validation

## 2026-12-10: cancelled image picker exclusivity (candidate)

Baseline main: `40818cd5382a6f196bc13a737a5b3feb846cdb90`. Cancelling an image action removed its page dialog while `showOpenFilePicker()` was still pending. A second action could enter, and a late native response still called `getFile()`. The candidate retains a module-local pending-picker guard until the native promise settles and ignores selections after cancellation.

Independent deterministic boundary tests (`node --test tests/picker-cancellation.test.mjs`) use the actual picker implementation with a minimal DOM and delayed portal response. On the unmodified baseline: 2 passed, 2 failed. On the candidate: 4 passed, 0 failed, covering action abort, page Cancel, pre-selection cancellation, native cancellation/failure, retry and suppression of late file reads. These are simulated DOM/portal tests, not native GTK or Chief acceptance.

Bun 1.4.5 and acdev/SDK 1.2.3-ces.7: frozen dependency installation, Linux config check, and clean build passed. All three developer E2E tests passed, covering the two-round core workflow, session renewal, image cancellation and upload. This run covers the developer runtime. Full-OS reopen, autonomous Chief acceptance, and the root cause of the historical `acdes` SIGSEGV remain separate checks.

## 2026-12-07: contest toolchain and semantic editor

Environment: Linux x86_64, Bun 1.4.5, acdev and copied SDK 1.2.3-ces.2, headless developer runtime with software rendering. This is developer verification, separate from the organizer's acceptance environment.

| Check | Result and scope |
| --- | --- |
| `acdev doctor` | Passed; no errors. Headless display/software-rendering warnings remain. |
| `acdev check --platform linux` | Passed. |
| `acdev build` | Passed; application package produced. |
| `acdev test --workers 1 --timeout 90000` | Both files passed. |
| `acceptance.e2e.ts` | Creates an administrator, finds the memo editor by textbox role and `Memo content` name, completes memo/image/tag/search flows twice on the same data, then signs out and back in. |
| `actions.e2e.ts` | Creates a private tagged memo, searches for its reference, cancels an empty file choice, rejects an unreadable PNG, uploads and decodes a valid PNG. |

The editor adapter labels only unnamed contenteditable memo editors, including editors mounted after navigation. The core test exercises this through the runtime's semantic locator. The action test uses the developer fixture's file chooser; it does not exercise an OS portal window.

Hosted CI currently retains the baseline acdev 1.2.3 configuration and checks/builds the package; it does not run these E2E files. Local checks, builds and both E2E files passed with acdev 1.2.3-ces.2 and Bun 1.4.5. GitHub rejected publication of the proposed workflow update because the current OAuth credential lacks the workflow scope. The CES2/Bun-pinned E2E workflow is preserved separately as `memos-ces2-ci.patch`; applying and committing that patch requires workflow-authorized publication. No hosted CES2/E2E result is claimed here.

## 2026-12-07: complete public OS candidate replay

The installed package was clean-built from `4f2eb0f35223427e9b13551e12217287726652fe`; runtime source is identical to published candidate `f4582222cdccf871570aca935d5aca4f1bba6d88`. The image was `dopameos-20261205T020004Z-x86_64.qcow2`, running in QEMU TCG, driven by acdev 1.2.3-ces.2. This public image has not been established equivalent to the organizer's frozen December 4 acceptance system.

- Two semantic UI rounds passed using the same signed-in synthetic account and existing data. The editor was found by textbox role and `Memo content` name. Each round created a memo/tag, chose a real PNG through the GTK portal, saved, filtered by tag, searched the body and removed filters. Eleven preexisting memos were retained; the control and two image memos brought the comparison baseline to fourteen. Read-only API/file evidence compared complete memo bodies, tags and attachment SHA-256 values.
- Actual Account → Settings → Preferences → Theme → Dark controls changed the setting. After all Memos windows closed, the test waited for the native Memos process to exit. Reopening retained the account, old/new memos, tags, attachment byte hashes and dark theme. The earlier transient window ID `1` was a harness startup issue; waiting for the actual window allowed the check to finish.
- A new image action showed a one-call system approval for this exact app/action. With the real GTK portal visible, Escape returned `cancelled`; another action's page Cancel returned `cancelled`. Neither changed the target memo or attachment bytes. A subsequent action selected a real PNG and succeeded, adding exactly one attachment with no picker-busy state left behind.
- An expired test access token initially produced 401; signing out and back in through named controls restored the synthetic session. The test did not treat that setup condition as a product defect. The second round's control memo needed semantic scrolling into view; its visibility assertion was retained.

Sanitized result summary: [OS-REPLAY.json](OS-REPLAY.json). Business mutations used current inspect/act role/name refs. Read-only GET/hash/theme evidence was separate. Native portal keyboard input and app-launch plumbing were explicit exceptions to page semantic driving. No credentials or access tokens are included in this evidence.

### Closed-application action probe

On the same public OS under TCG, one initial `search_memos` request from the closed application returned `no_handler` because no handler registered within the runtime's 10-second deadline. A later complete closed-application probe succeeded (25.1 seconds measured for closing plus querying), and requests after observing the ready page succeeded. This is mixed evidence, not a claim that all cold requests fail or that official cold-start stability passed. Startup timing/runtime behavior versus an application defect has not been established. Open Memos, wait for its signed-in page to be ready, then call its actions while target-system timing is confirmed. No runtime timeout or permissions were bypassed.

## Remaining verification

- Fresh administrator creation passed in developer E2E; this candidate OS replay reused an existing account instead of initializing an empty database.
- Establish the public image's relation to the confirmed contest system and repeat any organizer-required acceptance there.
- Give the system agent natural-language tasks covering all core items through named semantic controls, retaining the actual task and result.
- App wake-up had mixed TCG results as described above; target-system cold-start stability and independent natural-language action selection remain separate from scripted calls and one-call approvals.
- AbortSignal/request interruption was not separately exercised in the complete system; GTK Escape and page Cancel were verified.
- Preserve and recheck the previously observed React #130 reopen failure; six subsequent successful historical reopens do not establish its cause or a fix.

The historical complete OS claims in README describe an earlier package on the public 2026-12-03 image and remain separate from the candidate replay above. No official excellent grade, bonus score or ranking has been awarded here.

## Real system Chief acceptance (2026-12-08)

Current results supersede the earlier unverified natural-language items above. 真实总管已通过自然语言选择并调用 create_tagged_memo、search_memos、attach_memo_image，覆盖三条不同核心，返回与磁盘/数据库逐项匹配；见 [CURRENT-ACCEPTANCE-20261208.json](CURRENT-ACCEPTANCE-20261208.json)。真实总管已初始化隔离管理员，并完成同一备忘两轮正文、两张 PNG、标签与正文筛选、切换 Dark、全窗口关闭。第一次重开发生 acdes 原生 SIGSEGV，不能判为稳定性通过；后续重开核对正文、两图、账号和本地存储 memos-theme=default-dark 均保留。原 17 个文件已核对哈希并恢复，测试数据另保留。

The runtime source SHA, exact actual model calls and outputs, persistence evidence and remaining limits are in [CURRENT-ACCEPTANCE-20261208.json](CURRENT-ACCEPTANCE-20261208.json). This was the public 2026-12-05 OS under TCG with SDK 1.2.3-ces.2, guest Bun 1.4.4 and the user-selected 已退役服务 已退役的历史模型 via a local Responses adapter. User file selection is recorded separately. No official grade or score is claimed.

## Early action registration regression (2026-12-08)

The upstream frontend module preceded the injected action module, so a closed-app call could reach the runtime's 10-second registration deadline while the frontend was loading. The action module now starts independently at the beginning of `head`; it still uses the signed-in session and the normal runtime permissions.

On the public 2026-12-05 OS under TCG, using SDK/acdev 1.2.3-ces.7 and the same isolated signed-in data, the real Chief's single cold `search_memos` call on the preceding main tree returned `no_handler`. With this change, the same query from a fully stopped Memos returned the expected memo and all four retained body markers. All 262 installed package files and executable modes matched the candidate build; the running Go executable and Bun entrypoint came from that package. [STARTUP-REGRESSION.json](STARTUP-REGRESSION.json) records the comparison. Configuration check, build and all three developer E2E cases passed.

This proves the observed registration-order regression in this environment. It does not establish general cold-start timing on the official machine or fix the earlier acdes SIGSEGV. That crash remains unresolved; successful later reads and reopening are separate evidence.

## Current CES.7 acceptance and native crash boundary (2026-12-08)

Session refresh and cold-registration fixes are merged as PRs #7 and #8. The original cold failure, one-call candidate success and actual runtime/file binding are retained in STARTUP-REGRESSION.json. The real Chief completed two semantic UI rounds, images, Light/Dark and a full close/reopen on the same data. Its first task stopped just before the 14.6-second first frame; the separate read-only continuation checked all four markers, two images and Dark. SQLite, attachment hashes and all 17 restored original files matched.

The earlier acdes native SIGSEGV remains unresolved. Its process/module boundary and missing-symbol limitations are recorded in ../docs/NATIVE-CRASH.md. Current check/build and three developer E2E cases passed, while the preceding hosted CES.7 CI did not run E2E. CURRENT-ACCEPTANCE-20261208.json separates these results from the original CES.2/已退役服务 records and official grading.

## Current model service cleanup (2026-12-08)

Current real Chief tests use TokenRhythm / deepseek-v4.1-flash-1017. The retired service and local transport have been removed. Original provider-specific records are retained privately; historical descriptions here use neutral names and are not relabelled as current-model tests.

## Automated developer E2E in CES.7 CI (2026-12-09)

The workflow now pins Bun1.4.5 and runs the existing headless developer E2E before rebuilding the package. Failure diagnostics are uploaded separately and excluded from the installable artifact. Each result is bound to the GitHub run for its exact commit. This does not substitute for real Chief operations or complete-OS persistence/stability checks.
