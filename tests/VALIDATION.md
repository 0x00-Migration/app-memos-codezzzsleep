# Memos candidate validation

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

## Complete OS verification still required for this candidate

- Install the rebuilt candidate into the confirmed contest system; run all four core items twice using the same data.
- Close every Memos window and verify the backend stopped, reopen, and compare the account, memos, tags, attachments and a changed theme setting.
- Give the system agent natural-language tasks covering all core items through named semantic controls, retaining the actual task and result.
- Exercise the three declared actions from the full system, including app wake-up, approval, results, UI changes and persistence.
- Select a real image through the native file picker, cancel it, and abort an outstanding image request; verify clear results and no attachment created on cancellation.
- Preserve and recheck the previously observed React #130 reopen failure; six subsequent successful historical reopens do not establish its cause or a fix.

The historical complete OS claims in README describe an earlier package on the public 2026-12-03 image. They are not a passing report for this candidate. No official excellent grade, bonus score or ranking has been awarded here.
