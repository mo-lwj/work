# BMAD 安装与本项目实际使用方式

## 工具与版本

- 已实际安装 BMAD Method **6.12.1**，模块 bmm/core，Codex 的 29 个技能在 `.agents/skills/`。
- Node 22.23.4 当前位于工作区上级 `tools/node/`；此绝对路径是本机环境，不是他人电脑的运行前提。
- uv 0.13.9 已安装在上级 `tools/bmad-uv/bin/`；正式用法是先安装 Node22 和 uv，再进入本仓库。
- BMAD 来自官方 npm 包 `bmad-method@6.12.1`。安装中提示的 6.12.4 更新未应用，以匹配讲义版本。

复现安装：

```powershell
npx --yes bmad-method@6.12.1 install --modules bmm --tools codex --communication-language Chinese --document-output-language Chinese --yes
```

不要为了“安装”而手工伪造 `_bmad` 目录；本仓库保留安装器生成的配置与技能。

## 讲义与当前技能名称的区别

讲义中的 `bmad-create-product-brief` 对应安装包的 `bmad-product-brief`，`bmad-generate-project-context` 对应 `bmad-project-context`。以安装清单 `_bmad/_config/bmad-help.csv` 为准；不照旧命令硬套。

## 已实际执行

1. 解析配置：`uv run _bmad/scripts/resolve_config.py --project-root .`，核对中文和输出位置。
2. 产品简报/PRD/架构采用快速草拟方式，输入来自用户会话；没有声称逐次召开五个角色会议。
3. 通过 `memlog.py init/append` 追加规划记忆，保留真实声明与工作假设。
4. 运行 `sprint_plan.py generate` 解析 Epic/Story，生成 sprint-status.yaml。首次英文故事文件名与中文键不匹配，随后统一文件名并重新生成，15 个文件被识别为 ready-for-dev，变更故事保持 backlog。
5. `bmad-build` 按要求执行 `render_skill.py`，读取生成的 workflow 与 clarify/plan/implement 步骤，保存规格及完整 Git baseline 标识，再调度独立上下文实现代理。
6. 本项目接受用户“直接完成”授权，采用批量工作方式，不反复停在默认的逐步菜单。这个执行裁剪记录在规格，不声称每条默认菜单均由人逐一批准。
7. 完成首轮实现后，按rendered step-04同时启动三层独立上下文AI评审，逐项核验20条报告（含重复发现）并分流；因未完成排课缺少纠错路径，修订非冻结计划后保留已有效的实现进入第1轮重推导。评审不是人类验收。
8. 对修正版再次同时运行三层独立AI评审；新增16条记录（含状态重复项），修复恢复代际、异步报告竞态、真实导出字节验证等问题。原始diff归档在docs/evidence/review-round1.zip与review-round2.zip，分流依据在规格中；这些不计入人类否决次数。

## 下一次如何继续

在支持项目技能的 Codex 会话中打开本目录，按意图调用 `bmad-help`、`bmad-prd`、`bmad-build`、`bmad-code-review`。项目规则看根 `project-context.md`，故事和跟踪看 `_bmad-output/implementation-artifacts/`。

每个工作流尽量新会话。新会话必须读对应故事、架构及项目规则；“文件存在”不是“人已确认”。恢复当前工作时先检查 Git diff 与 pending 状态。

## Git 证据与角色

所有 AI 代做提交用 `Codex AI Assistant` 标明。林辰昊与刘伟杰之后应使用自己的真实 Git 身份贡献，不能改作者来制造双人活动。AI 分析、实现代理和 AI 评审是工具分工，不代表三个实际学生。
