# 课衡 · 教培课时管理

面向小型教培机构的离线教务账本，配套 BMAD Method 需求、设计、故事、实现和验证材料。课程可用于美术、体育、语言或棋类等培训；无需注册账号和云服务。
成员：2601027152 刘伟杰，2601020058 林辰昊

## 快速运行

需要 Node.js 22 或更新版本。首次安装依赖后启动：

```powershell
npm ci
npm run dev
```

打开终端显示的本机地址；不要双击 index.html。此电脑也可运行 `powershell -ExecutionPolicy Bypass -File .\start.ps1`，自动使用 E 盘已安装的 Node。

## 操作顺序

1. 在设置中填写机构名称、课程、教师及假期。
2. 新增学员，为指定课程报名；填写收款、课时、有效期及该批次老师课酬标准。
3. 创建班级并选定学员；选择日期范围和每周上课日批量排课。
4. 为排课逐人签到；到课和迟到扣课，请假和缺勤不扣。整节课任一人余额不足则全部不扣。
   每位学员需明确选择出勤状态；误排的未完成课可取消后重排。
5. 在“收支与统计”选择日期范围，查看净流水、消课金额、课酬和出勤。按需退款、续费、赠课，或记录商品销售。
6. 在“家长报告”生成单人学习报告；定期在“资料与备份”导出备份。

## 业务约定

- 金额保存为整数分，课时最小步长为 0.5。旧卡优先消课，未用余额按新卡优先退款。
- 学费和老师课酬分开填写，报名批次保存课酬快照；续费修改新标准不会重算历史。
- 迁入课程卡仅迁入余额，不虚增当日收款；赠课收款为零。
- 学员归档保留历史账目；已完成签到不允许直接修改。本版本不含签到撤销及补课。
- “流水”是实际收付，“消课金额”是已提供服务对应的学费，“老师课酬”按批次约定计算，三者分别展示。
- 退款先显示金额和批次供核对，确认后才记账；确认期间报价改变会拒绝提交。其他页面恢复备份后须刷新旧页面再继续写入。

## 数据与运行边界

数据位于本机浏览器或 Android 应用的 IndexedDB 中。不同浏览器、地址或端口拥有独立数据；卸载应用或清除站点数据会删除本机账本。浏览器首次访问并缓存后支持离线，APK 内含本地资源。没有服务器、云同步和跨手机并发能力。同源页面同时签到通过数据库单事务避免重复扣课。

备份含联系方式与财务记录，请自行妥善保管。发给家长的 PNG 报告只包含该学员的到课记录和课程余额。Android 分享经系统分享面板发送，微信接收及荣耀手机显示效果仍需实机验证。

## 验证与 Android 构建

```powershell
npm test
npx playwright install chromium
npm run test:e2e
npm run check:docs
npm run build
powershell -ExecutionPolicy Bypass -File .\scripts\build-android.ps1
```

构建脚本默认使用 `E:\课时管理软件\tools` 下的 Node 22、JDK 21 和 Android SDK 35，可用 `-ToolsRoot` 修改。输出 `dist/keheng-debug.apk` 为本地测试签名安装包，包名 `cn.keheng.coursework`。版本更新前请导出备份；发布版签名与应用商店发布不在本次范围。

## 作业材料导航

| 交付物 | 路径 |
|---|---|
| Word 版作业说明 | [ReadMe.docx](ReadMe.docx)，含 BMAD 交互过程及最终文件结构 |
| 范围、团队及排期 | [输入记录](docs/intake.md)、[计划](docs/coursework-plan.md) |
| 产品简报、需求 | [brief](_bmad-output/planning-artifacts/product-brief.md)、[PRD](_bmad-output/planning-artifacts/PRD.md) |
| 架构及 ADR | [architecture](_bmad-output/planning-artifacts/architecture.md) |
| Epic 与故事 | [epics](_bmad-output/planning-artifacts/epics.md)、[_bmad-output/implementation-artifacts/](_bmad-output/implementation-artifacts/) |
| 项目约束与决策 | [project-context](project-context.md)、[decision-log](decision-log.md) |
| BMAD 实际用法 | [bmad-usage](docs/bmad-usage.md) |
| 需求追溯与验证 | [traceability](docs/traceability.md)、[verification](docs/verification.md) |
| 实验 A / B | [规划深度实验](experiments/A-planning-depth/README.md)、[变更影响分析](experiments/B-change/CR-001-impact.md) |
| 复盘与演示 | [阶段复盘](retrospective.md)、[演示视频（10 分钟，240 MB）](https://github.com/mo-lwj/work/releases/download/v1.0-submission/default.mp4) |
| 人工验收与 AI 声明 | [team-review](docs/team-review.md)、[AI-USAGE](docs/AI-USAGE.md) |

## 分工说明

以下为计划分工；实际执行记录见 [docs/team-review.md](docs/team-review.md)。AI 不计入团队人数。

| 成员 | 学号 | 计划负责 |
|---|---|---|
| 刘伟杰 | 2601027152 | 业务场景与需求输入；手机端备份、恢复与分享实测；材料整理与演示 |
| 林辰昊 | 2601020058 | 需求评审与边界用例检查；离线与并发验证的核对；演示 |
| Codex AI（不计入组员） | — | 需求草拟、架构方案、故事拆分、实现、自动测试与文档初稿；提交署名 `Codex AI Assistant` |

## AI 使用声明

本项目在课程允许的前提下使用 Codex 作为 AI 宿主，辅助工具链为 BMAD Method 6.12.1、Node、uv、Playwright、Capacitor。

- AI 参与：需求草拟、架构方案、故事拆分、代码实现、自动测试与材料整理。
- AI 不是组员，不是独立人类评审；AI 自动提交署名 `Codex AI Assistant`，不冒充两位成员。
- 人类负责：需求确认、否决或修改建议的判断、手机端验收、演示与答辩；未由本人执行的测试不签名。
- 精确模型名称以客户端会话显示为准，由成员提交时补录，本仓库不虚构型号或版本号。
- 完整声明与边界见 [docs/AI-USAGE.md](docs/AI-USAGE.md)。

## 提交状态

本仓库保留实际工作时间与 AI 辅助记录。两位成员的分工是计划，未完成的人工验收、实验及贡献不写成已完成。当前为可运行候选版本，已发布到 [GitHub 仓库](https://github.com/mo-lwj/work)；剩余人工验收与决策记录补充见[提交清单](docs/submission-checklist.md)。
