# 需求到验证的追溯表

测试文件中的断言才是证据；本表提供索引。不得仅凭表中“有测试”声称其运行通过，实际运行结果见 verification。

| 需求 | 故事 | 决策 | 实现边界 | 验证入口 |
|---|---|---|---|---|
| FR-01 | S1.1 | ADR-006/007 | domain学生命令、app学员页 | 学员/班级校验、UI新增检索 |
| FR-02 | S1.2 | ADR-003/006 | domain课程教师命令 | fixture、输入边界 |
| FR-03 | S1.3 | ADR-002/003 | package.add | FIFO/课程隔离 |
| FR-04 | S2.1 | ADR-002/006 | class.save | 重复班级成员拒绝 |
| FR-05 | S2.2 | ADR-004 | schedule/lesson.cancel | 跳过假期/重复排课/未完成取消与快照 |
| FR-06 | S2.3 | ADR-001/004 | lesson.complete、store事务 | 整节回滚、请假不扣、幂等 |
| FR-07 | S2.4 | ADR-001/002/003/004 | 消课分配及ledger | FIFO、真实两页并发 |
| FR-08 | S3.1 | ADR-002/003 | refund | LIFO、分币守恒 |
| FR-09 | S1.4 | ADR-002/007 | package.add/extend | 赠课和有效期 |
| FR-10 | S3.2 | ADR-003 | product.sell | 商品所得不可大于收款 |
| FR-11 | S3.3 | ADR-002/003 | summarize | 日期边界、教师筛选 |
| FR-12 | S3.4 | ADR-002 | reminders | 低余额/到期边界 |
| FR-13 | S4.1 | ADR-005/006 | studentReport、report PNG | 只含单人，无电话/价格 |
| FR-14 | S4.2 | ADR-001/007 | exportBackup、import事务与独立恢复元数据 | 实际导出字节恢复、损坏拒绝、恢复代际防旧表单 |
| FR-15 | S4.3/S2.2 | ADR-001 | settings/holiday/audit | 查询只读、设置及假期 |
| FR-16 | S4.4（backlog） | ADR-004扩展候选 | 尚未进入实现范围 | CR-001提案，不冒称已验证 |
| NFR-01 | S2.4 | ADR-001/004 | IndexedDB readwrite | Playwright并发两页 |
| NFR-02 | S4.2 | ADR-006 | 本地资源及持久化 | Playwright离线重载 |
| NFR-03 | S3.3 | ADR-006 | 只读汇总 | 1000学员/10000记录测量 |
| NFR-04 | S4.1 | ADR-005 | 单人投影 | 报告内容隔离 |
| NFR-05 | S4.2 | ADR-007 | 版本校验 | 有效及损坏备份 |

## 抽查演示建议

FR-06 → ADR-001/004 → S2.3 → lesson.complete → 不足回滚测试。

FR-08 → ADR-002/003 → S3.1 → refund → 100元3课时分币守恒测试。

以上函数最终命名以源代码为准，review时更新本表，不用失效路径充当证据。
