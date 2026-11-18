# X组完整上下文任务

在单独试验目录实现纯函数 `getAlerts(cards, today)`，返回 `{studentId, courseId, reason}` 数组，不修改输入。

需求：卡有 id、studentId、courseId、remainingUnits（半课时整数）、expiry（YYYY-MM-DD）、archived。列出今天至7天内含边界到期且仍有课时、未归档的课程卡，reason="expiring"。同一学员课程只返回一次。日期按日历日计算，过期单独排除；非法日期拒绝而不是自动滚动到下月。

架构：纯查询不改账本，不访问 DOM/localStorage，不依赖运行机器当前时间；日期显式传入。复用课时整数约定，避免二次转换。跨闰日正确。

验收：今天、+7天返回，+8天不返回；过期不返回；余额0不返回；归档不返回；同学员不同课程可各返回；输入不变。需提供 Node 可执行测试与简要设计理由。

补充读取：当前项目的 project-context.md 与 ADR-002/003，但试验输出只放 runs/X/。
