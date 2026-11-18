---
story: "4.4"
title: 请假补课（变更练习，初始 backlog）
status: ready-for-dev
created: 2026-11-18
human_acceptance: pending
---

# Story 4.4: 请假补课（变更练习，初始 backlog）

作为教务，我要按请假来源安排补课，以便避免同一次请假多次补课。
AC：仅关联 completed 原课程中 leave 学员；同来源仅有一节补课；补课到课才实际扣卡。FR-16；ADR-004；需先产出 CR-001 影响分析。依赖：S2.3。测试：makeup uniqueness。

## 可执行验收条目

- Given 已准备相应合法业务数据，When 执行本故事操作，Then 仅关联 completed 原课程中 leave 学员。
- Given 已准备相应合法业务数据，When 执行本故事操作，Then 同来源仅有一节补课。
- Given 已准备相应合法业务数据，When 执行本故事操作，Then 补课到课才实际扣卡。

## 实施定位

领域规则：`src/domain.mjs`；事务边界：`src/store.mjs`；操作界面：`src/app.mjs`；验证：`tests/domain.test.mjs` 与 `tests/browser.spec.mjs`。按项目级规格统一实现，此文件定义故事边界。

## 验收记录

等待实际测试报告与组员验收。未发生的验收不得填为 done。
