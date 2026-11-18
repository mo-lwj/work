---
title: 课衡架构与决策
status: draft-for-team-review
created: 2026-11-18
---

# 本地事务账本架构

架构范式：单机分层应用，界面调用领域命令，领域命令只通过存储事务更改状态。这里的并发范围是同浏览器同源的多个标签页。

```mermaid
flowchart LR
  UI[界面及报告] --> CMD[领域命令与校验]
  CMD --> STORE[IndexedDB readwrite 事务]
  STORE --> STATE[机构状态及追加账本]
  STATE --> QUERY[统计与单人报告投影]
  QUERY --> UI
```

## ADR-001 本地事务代替多个 localStorage 写入

绑定：FR-06/14、NFR-01/05。决策：所有写命令在 IndexedDB 一个 readwrite 事务中读取最新状态、克隆、校验、写回。事务串行化同源写入；在事务 complete 之前不显示成功。

备选：多个 localStorage 键或简单“正在处理”按钮。否决原因：不能保证两页并发与异常回滚。代价：整份状态写回，规模限制为小机构，本版不做跨设备数据库。此决策为 AI 提案，待人工批准。

## ADR-002 不同课程、不同报名批次分别管理

绑定：FR-03/07/08。决策：Package 含 studentId、courseId、remainingUnits、remainingCents、teacherRateCents、expiry、购买序号。消课 FIFO，退款 LIFO，分摊与教师课酬锁定在 ledger。

备选：学员只存一个余额与当前价格。否决原因：多课程错扣、续费变价和退款均不可解释。代价：报表必须读取明细。

## ADR-003 金额用分、课时用半课时整数

绑定：FR-07/08/11。决策：整数分，units 是半课时单位；分摊用剩余金额/课时比例舍入，最后份额取全部余款。

评审补充：教师收入在同一学员同一节课内对所有批次的 `rateCents*units/2` 加权总额舍入一次，各分摊取累积舍入差。独立上课分别结算，避免误称跨多节课也必然无分币差。

备选：直接浮点累计。否决原因：分币误差破坏退款守恒。代价：输入边界统一转换，测试覆盖 100 元/3 课时等不能整除的例子。

## ADR-004 将签到视为不可拆分的命令

绑定：FR-06、NFR-01。决策：lesson.status=completed 后拒绝签到，所有学员先在克隆状态中尝试扣课，只有整体成功才写入；每个完成课的到课学员只产生一条消课记录。

备选：逐人扣款逐次保存。否决原因：后一个学员余额不足会留下半笔课。代价：不能单独修改完成课；签到纠错须另立需求设计冲销，不在本版直接删除账。

评审补充：未完成排课可变更为 cancelled，保留来源与审计且不能签到；同一时段可重新生成新排课。班级资料变更不回写排课中的课程、老师和名单快照。

## ADR-005 单人离线报告作为家长查看入口

绑定：FR-13、NFR-04。决策：先构造只含该学员的投影，再生成 PNG，可系统分享；不把整个数据库藏进 HTML。

备选：固定公开链接或把完整备份发给家长。否决原因：无服务器仍想实时访问不可行，完整备份泄露其他学员。代价：更新需要重新发送。

## ADR-006 网页和 Android 共享业务模块

绑定：NFR-02、FR-01—15。决策：ES Modules + HTML/CSS，无需前端构建框架；Capacitor 7 包装 Android。领域模块不依赖 DOM，可由 Node 测试；Playwright 验证真实 IndexedDB。

备选：重新实现两套客户端或引入完整前后端。否决原因：两名成员、两周窗口，重复业务实现难以保证口径一致。代价：不支持 iOS 实机验收；Android 系统分享需要手机确认。

## ADR-007 备份作为受校验的版本化输入

绑定：FR-14、NFR-05。决策：导出 format/schemaVersion；导入验证对象字段、唯一 ID、关联、整数金额与课时、批次和消费关系；拒绝不认识的版本。恢复也是一次事务。

备选：JSON.parse 后直接覆盖。否决原因：合法 JSON 仍可能使余额与账目不一致。代价：升级版本需显式迁移。

评审补充：恢复来源与generation放在IndexedDB独立元数据，恢复业务state和增加generation处于同一事务。界面读到的代际过期时拒绝写入；导出备份的只读操作不更新界面观察代际。恢复事件不随业务备份覆盖。

## 种子数据结构

State: schemaVersion/revision/settings/students/courses/teachers/classes/packages/lessons/ledger/holidays/audit。
Student 不保存冗余总余额；Package 保存剩余值；Ledger 保存发生额。教师收入与学费分离。

## 未决与延后

用户需确认半课时粒度、缺勤规则、到期口径。账户与角色、多租户、在线支付、跨设备并发、完成课纠错延后。技术版本由 package-lock 锁定，IndexedDB/Chromium 兼容性由自动测试验证，Android 实测另记。
