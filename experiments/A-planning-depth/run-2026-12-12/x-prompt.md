# X 组提示词（规划完整路径）

> 你在一份 Git 仓库副本里工作，目录：D:\WorkSpace\ds-work\expA-X（Windows，PowerShell；Node 在 PATH 里，git 在 D:\Tools\Git\cmd）。
>
> 任务：按项目已有的 BMAD 产物，实现 FR-16「请假补课关联」。
>
> 第一步，先读这些既有产物：`_bmad-output/planning-artifacts/PRD.md`（FR-16 与 NFR）、`experiments/B-change/CR-001-impact.md`（来源唯一性、lesson.makeupSource、四类测试）、`project-context.md`、`_bmad-output/planning-artifacts/architecture.md`（ADR-001/002/004）、`_bmad-output/planning-artifacts/epics.md`（S4.4）、`_bmad-output/implementation-artifacts/2-3-签到-请假与失败回滚.md`（故事卡格式）。
>
> 第二步，按流程做事：先写故事卡 `_bmad-output/implementation-artifacts/4-4-请假补课.md`，包含 Given/When/Then（合法来源、同源唯一与并发拒绝、原子签到、余额不足整节回滚、原课取消、旧数据兼容）；再实现（领域层来源唯一性与 `lesson.makeupSource`、IndexedDB 旧数据兼容、请假记录上的「安排补课」入口）；补自动测试并保证不回归；`npm ci` 后 `npm test` 必须全绿；用 `git commit` 提交（作者 Codex AI Assistant <codex@example.invalid>），一个提交即可。
>
> 约束：不修改无关既有行为，不引入新依赖，不碰仓库外目录。
>
> 完成后回报改动文件（含行数）、测试通过数、修正过的问题、验收条件实现位置。