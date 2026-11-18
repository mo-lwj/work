---
title: 课衡离线教务账本交付
type: feature
created: 2026-11-18
status: done
route: dispatch
baseline_commit: 82134c9b72401e5748b5af2ca9dde991cb356c57
review_loop_iteration: 1
context: [project-context.md, _bmad-output/planning-artifacts/PRD.md, _bmad-output/planning-artifacts/architecture.md, _bmad-output/planning-artifacts/epics.md]
---

<frozen-after-approval reason="用户授权直接完成独立项目，范围取自既有输入，具体规则仍待团队验收">

## Intent

问题：需要通过新建通用教培软件，验证 BMAD 需求、设计、任务、实现及测试的可追溯过程。
方案：实现本地课程卡账本和最小教务界面，浏览器运行，可封装 Android；完整功能范围沿用 PRD FR-01—15，补课先留变更练习。

## Boundaries & Constraints

遵守 7 条 ADR 与项目约束。数据修改只有一个事务入口；完整报告不得暴露他人信息；不增加云服务及费用；不修改外部现有软件。不回填成员贡献与历史时间。

## I/O & Edge-Case Matrix

| 输入 | 行为 | 错误 |
|---|---|---|
| 两页同时签到 | 一次成功，一次提示已完成 | 不重复扣课 |
| 最后一名学生余额不足 | 所有学员保持原样 | 命令失败 |
| 新旧卡费用不同 | 先消旧卡，记录分摊快照 | 不重算历史 |
| 100元购买3课时后分次消退 | 分币合计10000 | 不留余款误差 |
| 损坏备份 | 拒绝 | 原数据不变 |

</frozen-after-approval>

## Code Map

新项目尚无业务实现。新建 `src/domain.mjs` 领域命令，`src/store.mjs` 持久化，`src/app.mjs` 界面，`src/report.mjs` 报告；`tests/` 对应规则。只复用公开依赖与 BMAD 工具，不复制外部业务源码。

## Tasks & Acceptance

- [x] `tests/domain.test.mjs`：先写批次、退款与原子性反例。
- [x] `src/domain.mjs`：状态校验、事务内纯命令、只读统计。
- [x] `src/store.mjs`：IndexedDB 事务、同源并发与恢复。
- [x] `index.html`、`src/app.mjs`、`src/styles.css`：教务与报表操作。
- [x] `src/report.mjs`：单人投影、图片分页和本地分享。
- [x] `tests/browser.spec.mjs`：真实两页并发、离线与恢复。
- [x] `scripts/`：构建、文档追溯检查、运行入口。

AC-1 Given 已报名学员 When 排课并签到 Then 卡余额减少且生成对应明细。
AC-2 Given 两个同源页面 When 同时完成同一课 Then 恰好一次成功。
AC-3 Given 两个不同学员 When 生成单人报告 Then 不包含另一学员数据。
AC-4 Given 有效数据 When 导出再恢复 Then 业务数据一致且损坏数据拒绝。

## Implementation Notes

规划时足迹：约 12 个新业务/测试文件；无不可逆迁移、发布或真实数据写入。
执行模式：用户已授权直接完成，按依赖顺序推进多项故事；全项目范围覆盖不代表所有故事已验收。人类规则确认保留在 intake，不冒充已通过审批。

## 评审后修订要求（第1轮）

复用与重推导：首次实现的 src/、tests/ 暂移到 `.tooling/preservation-loop1/`。从保留实现推导修正版，保留已有 FIFO/LIFO、整数分、单事务、单人投影、离线资源、表单与测试，不能重写成简化演示。

1. 耗尽卡仍参与已报名课程的余额提醒；零余额需 low=true。高余额到期测试分别验证0/7/8日、已过期及归档排除。
2. 恢复校验 sequence 不得小于任何自动生成 ID 的数字后缀或批次 sequence；拒绝而不覆盖。恢复后继续写入不碰撞。
3. 同一学员同一节课的教师课酬按所有批次 `rateCents*units` 的加权和只舍入一次；各分摊用累积舍入差分分配，合计必须等于一次舍入值。分开的两节半课属于两笔结算，各自舍入并明确。验证与命令同口径。
4. 其他标签页写入只提示有更新，不立即重绘当前表单或报告。显式刷新按钮可丢弃草稿；自己的命令继续刷新。测试另页写入后本页报名输入和报告预览不消失。
5. 排课列表展示排课快照中的课程、老师、名单；班级修改只影响新排课。可取消未完成课，取消保留审计，不能签到；已完成课不能取消。验证取消状态、重新安排与历史不变。补课仍不实现。
6. Android JSON 导出通过 Filesystem Cache + 系统分享，并说明选择保存位置；网页仍下载。PNG每页下载在原生环境也调用文件分享，不依赖 Blob 锚点。原生文件导出适配器使用可注入接口作契约验证，不能把模拟叫实机验证。
7. 文件读取 error/abort 必须拒绝，不允许永久 pending。排课循环用数值时间边界，9999-12-31 单日应结束。
8. 增加真实退款表单1课时→内部2单位/相应退款金额断言；PNG解码后正文区须有非白像素（包含后续页），不能只看文件大小。

工作归属：实现代理处理 src/、tests/、index.html；主代理处理故事/README/验证/复盘、Android 包名测试修正及构建。

## Spec Change Log

- 2026-11-18 第1轮：B7发现误排未完成课无纠错路径，原计划仅考虑生成、未覆盖撤销。补充取消未完成排课及快照显示，避免错误课占用待签到列表。KEEP：保留已完成课不可变、整课事务、原有统计账本及所有通过的测试；其余评审问题一并修正，详见上文。来源为AI评审，不冒充人类变更决策。

## Review Triage Log

| 发现 | 判定 | 核验证据与分流 |
|---|---|---|
| B1 Android备份 | high | app.download仅Blob锚点，无原生导出处理，APK中备份不能可靠保存；patch，并入重推导。 |
| B2 零余额提醒 | medium | reminders先过滤remainingUnits>0再跳过空卡组，真实耗尽后消失；patch。 |
| B3 sequence恢复 | high | validateState只检查非负整数，不约束已有自动ID，后续生成碰撞；patch。 |
| B4 课酬分摊 | medium | 每段单独teacherShare，10001分两段半课合计10002；按单次签到加权一次舍入修正，patch。 |
| B5 表单被重绘 | medium | subscribe直接refresh/render清空DOM，另页写入会丢草稿及报告；patch。 |
| B6 排课快照隐匿 | medium | lesson保存course/teacher但UI仅显示当前班名；需展示已有快照，patch。 |
| B7 误排不能取消 | medium | 无未完成课纠错命令，最小教务流程存在可达死路；bad_spec，非冻结计划补充取消路径后重推导。 |
| B8 文档链接缺失 | medium | README实际链接verification/retrospective当时未生成；patch，主代理补实际结果。 |
| B9 状态未同步 | medium | sprint仍ready-for-dev，与实现进入评审不符；patch，主代理在检查后同步review，人类pending。 |
| B10 泛化验收 | medium | 故事GWT未给明确操作及数值，难以独立验收；patch，主代理改具体案例。 |
| V1 到期测试掩盖 | medium | 验证层已运行变异证明，只断言length，低余额掩盖日期错误；patch，分别测分类边界。 |
| V2 退款UI换算 | medium | 验证层检索全部测试，只有内部units，无真实表单提交；patch。 |
| V3 PNG正文断言 | medium | 验证层确认只测文件大小/页数，删绘字也通过；patch，正文像素断言。 |
| V4 零余额提醒 | medium | 与B2相同，零余额复现成立；patch，与B2同根因合并。 |
| E1 sequence恢复 | high | 与B3相同，read源码确认无序号下界；patch，与B3合并。 |
| E2 零余额提醒 | medium | 与B2相同，正余额过滤导致遗漏；patch，与B2合并。 |
| E3 年份循环 | medium | 9999-12-31加一天生成+010000-01，字符串比较仍小于末日，可能长循环；patch。 |
| E4 原生备份 | high | 与B1相同，示例guard为建议写法而非现代码，但后果经app/native调用链核实；patch，与B1合并。 |
| E5 FileReader错误 | medium | shareReport仅onload无error/abort，读取失败promise不结束；patch。 |
| E6 Android包名测试 | low | scaffold测试断言com.getcapacitor.app，与实际cn.keheng.coursework不同，必失败；patch，直接改常量。 |
| B2-1 恢复后旧表单 | high | metadata无代际标记，另页恢复可重用ID，原表单可能写入不同学员；patch，存储代际拒绝过期表单。 |
| B2-2 报告历史课程 | medium | studentReport查询当前course.name而未读已存在的lesson.courseName；patch，采用排课快照。 |
| B2-3 备份50MB限制 | medium | 导出无限制但UI恢复固定拒绝50MB，表容量可达更大；patch，移除不对称限制，并验证合法大文件。 |
| B2-4 离线状态过早 | medium | offline事件仅看网络，未验证SW缓存就绪，界面可能过早承诺重开可用；patch，跟踪资源就绪，原生本地资源独立判断。 |
| B2-5 默认全到课 | medium | 未修改表单直接提交可永久扣全班，真实误操作路径；patch，逐人默认空选项required。 |
| B2-6 退款无预览 | medium | 退款实际金额直到提交后才可查，无法核对真实打款；patch，在既有操作中预览确认，并在事务校验同一分摊报价。 |
| B2-7 缓存文件保留 | low | 原生Cache文件确实累积，但由OS管理；常用小机构规模无空间耗尽证据，主动清理需增加保留策略与接收方竞态；拒绝本轮复杂修复。 |
| B2-8 赠课沿用费率 | medium | 切换gift保留已选教师rate，违背默认赠课课酬0；patch，切换赠课归零，可随后显式覆盖。 |
| B2-9 状态不同步 | medium | carried：与B9同一处同一状态，主代理同步review并保留人工pending，不重做修复。 |
| B2-10 README导航 | low | 文档称数据页/学员页，与真实收支与统计/家长报告不一致；patch，直接改文字。 |
| B2-11 恢复来源审计 | medium | 业务备份等价要求导致restore不入原audit，UI无恢复历史；patch，独立保存恢复来源信息，保持备份业务内容等价。 |
| V2-1 排课真实表单 | medium | 验证层检索确认测试直接dispatch数组，未覆盖selectedOptions数字转换；patch，新增真实多学员、多星期表单提交测试。 |
| V2-2 下载内容未恢复 | medium | 验证层确认恢复使用另造Buffer，不是实际下载字节；patch，读取下载文件、修改数据库后恢复该文件。 |
| V2-3 报告缺实际记录断言 | medium | 验证层确认只断言隐私，渲染前又替换attendance，删真实投影也绿；patch，断言签到后的准确日期/时间/课程/课时与缺勤排除。 |
| E2-1 报告异步竞态 | high | await renderReport返回后使用全局preview，旧学员结果可覆盖新选择；patch，以生成令牌及原form仍连接校验，废弃结果释放URL。 |
| E2-2 演示并发 | low | seed依赖缓存空状态且多事务，双页可重复增加虚构收款；patch，将现有初始化行为放进同一事务及空状态校验。 |

## Verification

`npm test`：领域反例通过；`npm run test:e2e`：真实浏览器验证；`npm run check:docs`：需求可追溯；`npm run build`：离线资源齐备。Android 与微信分享实机验证单独列待办。

最终实际结果：18项领域、19项浏览器检查全通过，文档追溯通过；Android重新同步16个资源并构建成功。五行矩阵均有运行通过的领域/浏览器断言。done仅代表本build流程完成；15个故事仍review、人类验收pending，FR-16保持backlog。详见docs/verification.md与evidence/verification-manifest.json。
