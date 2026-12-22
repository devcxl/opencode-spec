## 1. Specify the boundary with regression tests

- [x] 1.1 Add CLI tests showing absolute and `..`-containing `OPENSPEC_DIR` values fail before filesystem side effects; test NUL rejection directly at the path resolver because OS environment variables cannot carry NUL; verify empty and valid nested relative values retain their behavior.
- [x] 1.2 Add instructions/discovery tests with symlinked files and directories pointing to an outside temporary fixture; assert the command fails and the fixture contents do not appear in stdout or stderr.
- [x] 1.3 Add scaffold/write tests with an `openspec` root or parent symlink to an outside temporary directory; assert the command fails and creates or modifies nothing outside the project.
- [x] 1.4 Add an archive regression test with an `openspec` root symlink to an outside temporary directory; assert archive fails, the active change remains in place, and the outside archive is unchanged.

## 2. Enforce safe reference-script filesystem access

- [x] 2.1 Add a small stateless filesystem-boundary module for validated workspace resolution, symlink-aware listing and reads, and project-contained directory creation, writes, and moves; do not add a general-purpose filesystem framework.
- [x] 2.2 Resolve `OPENSPEC_DIR` once per CLI invocation and pass the validated value through operation-local state without mutating `process.env` or storing a module-global current workspace.
- [x] 2.3 Route recursive discovery and direct workflow-file reads through the boundary; reject symlinks with a path-specific error before reading their targets.
- [x] 2.4 Route workflow directory creation, writes, and archive moves through canonical-root containment checks; reject an escaping symlink before any outside side effect.

## 3. Preserve workflow behavior and verify

- [x] 3.1 Update the relevant skill guidance to state that symlinked workflow inputs are rejected, keeping instructions consistent with runtime behavior.
- [x] 3.2 Run the reference-script tests, full test suite, typecheck, and build; verify regular in-project workflows and archive moves, confirm writes through in-project aliases remain contained while reads reject symlink inputs, and inspect the final diff for accidental changes.

## Verification Notes
- 参考脚本定向测试通过：绝对路径、.. 路径被 CLI 拒绝且无目录副作用；空值和嵌套相对目录正常；NUL 由解析器单测覆盖。
- 参考脚本定向测试通过：instructions 遇到项目外文件和目录 symlink 都以 path-specific JSON 错误退出，外部夹具内容未进入 stderr；未跟随读取。
- CLI 回归测试通过：openspec 根 symlink 指向项目外时 new-change 拒绝，外部 changes 目录未创建。
- CLI 回归测试通过：openspec 根 symlink 指向外部变更时 archive 失败，活动变更保留且外部 archive 未创建。
- 已添加 stateless workspace-fs 边界模块；CLI 每次调用一次性解析 OPENSPEC_DIR 并传递 workspace；递归发现、直接读取、创建、写入和归档移动均经边界校验。参考脚本 35 项测试和 typecheck 通过；openspec-apply 指南已说明拒绝 symlink 输入时不跟随/跳过。
- 35 项 reference-script 测试、全量 54 项测试、typecheck、build 均通过；覆盖常规 scaffold/archive、项目内 symlink 写入包含性及 symlink 读取拒绝；git diff --check 通过并完成变更审阅。
