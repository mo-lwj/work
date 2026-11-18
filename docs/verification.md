# 实际验证报告

日期：2026-11-18。执行者：Codex AI工具；人工手机验收待执行。所有数据均为测试构造数据。

## 环境

Windows 11（系统版本10.0.26200）、Intel i7-12700H；Node 22.23.4、Playwright 1.58.2、Chromium145；Android SDK35、JDK21、Capacitor7.6.10。依赖锁定见 package-lock.json。

## 第一轮实际结果

| 检查 | 实际结果 | 范围 |
|---|---|---|
| npm test | 8/8通过 | 批次、课程隔离、退款分币、回滚、过期、报告投影、恢复和输入边界 |
| npm run test:e2e | 8/8通过 | 表单、持久化、真实两页并发、离线重开、PNG分页及10000条汇总 |
| npm run check:docs | 通过 | 15需求到15故事及实现符号；只做结构检查 |
| npm run build | 成功，15个本地资源 | 无CDN依赖；由build生成离线缓存 |
| Android assembleDebug | BUILD SUCCESSFUL，139任务 | 本地APK候选；不代表手机操作已通过 |
| 汇总函数测量 | 1.3ms | 1000学员/10000条账本合成数据，一次测量，小于1000ms |

已实际查看报告桌面截图及390px手机网页截图。网页布局无明显截断，宽表格可横向滚动；截图不是荣耀手机实测。

## 评审与修复

按 bmad-build 执行无历史上下文的盲审、边界审查及验证缺口审查。原始发现及逐项核实位于 spec-offline-ledger.md 的 Review Triage Log。重复发现逐条记录后按同一根因合并。

初轮通过不能证明没有缺陷：评审确认耗尽卡提醒、sequence恢复、课酬舍入、原生备份、表单跨页丢失等问题；补充修复后再次运行相关检查，最终结果追加在下方，不能沿用旧通过状态替代新检查。

## 最终修复后结果

第1轮重推导后，主代理再次实际运行15项领域测试、11项浏览器测试，均通过。第2轮复审发现恢复代际、异步报告及验证缺口后完成补丁，最后全量运行结果如下：

| 检查 | 最后一次结果 | 证据 |
|---|---|---|
| 领域测试 | 18/18通过，0跳过 | evidence/domain-final.log |
| Chromium浏览器测试 | 19/19通过，0跳过 | evidence/browser-final.log |
| 文档结构追溯 | 通过 | 15需求→15故事→实现符号，7ADR |
| 网页构建 | 成功，16本地资源 | Android构建日志中的Web准备输出 |
| Android assembleDebug | BUILD SUCCESSFUL，15秒，139任务 | evidence/android-build-final.log |
| APK内容 | 每个src文件与最终源码逐字节一致 | evidence/verification-manifest.json中的源码及APK摘要 |
| 汇总函数 | 本次1.8ms，小于1000ms | 1000学员/10000条合成账本，只测汇总函数 |

两轮共36条评审报告（含重复）逐项分流并复核；代码与验证问题已修正，原生缓存主动清理属于低影响改进，按评审规则不增加复杂保留策略。未把它描述为已实现功能。没有遗留未核实的高、中影响发现。

最终APK：dist/keheng-debug.apk，4,127,065字节，SHA-256：`98e42890fb2759c20fc346e4da8dd04306fee58abe187e200f5537fae2d3b9b4`。这是本地调试签名包。

首两次评审输入已原样归档为 `docs/evidence/review-round1.zip` 和 `review-round2.zip`。最终日志及源码摘要已保存，截图实际查看过；故事保留review，等待两位成员验收。

## 人工检查范围

- 当前 adb 无连接设备，没有声称在荣耀手机运行或成功发微信。
- Android原生导出/分享需确认系统选择器、文件读取、备份导入及PNG接收正常。
- 没有测量多设备并发、云同步、登录权限或真实业务规模；这些也不在第一版范围。
- 未进行两个独立规划实验，没有将过程模板写成实验结果；见 experiments/A-planning-depth/results.md。
