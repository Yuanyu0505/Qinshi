# 玩法提升只读资料接入计划

> **For agentic workers:** Use superpowers:executing-plans. 按任务顺序执行，仓库AGENTS.md优先。

**Goal:** 将用户图片中的守护神百级强化、弟子低阶突破/进化、战纹和翻翻乐接入既有资料框架。

**Architecture:** 复用OTHER_REFERENCE_DATA目录、OTHER_REFERENCE_TABLES_A表结构、other-reference-ui搜索/资料栏目/原图查看器。无需新模块、个人进度或计算接口。

**Tech Stack:** 原生JavaScript、既有CSS、node:test待执行用例。

**Spec:** 用户2026-12-01当前消息与上一条玩法提升资料图片；弟子进化材料已明确为红将进化石。

## Global Constraints

- 本轮不添加地牢、六堂体力、11人技能汇总，不改其他已确认资料。
- 不主动运行测试、lint、格式检查或浏览器验收；仅准备回归用例，交用户执行。
- 不改账号存储，不提交、不合并、不更新PWA、不推送。
- 新增分区复用目录交换排序，设置仍为默认最后一项。保留图片原件和可达原图入口。

## Review Focus

- 区分红将进化石与技能进化石；守护神强化不混入进阶碎片。
- 5星战纹只累计前15次，6星累计18次，后3次5星列为不适用。
- 原表总额与逐项累计一致；翻翻乐单点重置规则必须可见。
- 不推算未给出的守护神逐级强化材料；只展示百级合计。
- 新资料的搜索提示、表格列数与列宽对应，手机只局部横滚。

### Task 1: 原图与资料

- [x] 准备独立字面量预期的只读查询用例（未执行）。
- [x] 将图片复制至既有sources目录，登记路径、像素与SHA-256。
- [x] 在data/other-reference-tables-a.js新增5张资料表：guardians-strengthening-100、disciples-breakthrough-1-10、disciples-evolution-10、war-patterns-strengthening、war-patterns-flip。

### Task 2: 目录与展示

- [x] data/other-reference-data.js新增战纹与翻翻乐目录，守护神/弟子资料源关联新图。
- [x] js/other-reference-ui.js补栏目分组、搜索提示、列宽，新分区默认表格。
- [x] css/other-reference.css仅对新表补充两端/上下居中对齐，不改变其他表。

### Task 3: 交接

- [x] 同步新增目录、原图及浏览器查询的待运行用例。
- [x] 准备交接：实际修改为两份既有资料数据、other-reference-ui.js、other-reference.css、归档图片及相关待运行用例；用户重点验收百级强化两品质、突破累计890/1100、红将进化石10000、战纹37550/66200和翻翻乐800/900。

Ruling: 沿用当前功能分支和既有未提交内容，不新建工作树，不触发技能默认测试/提交步骤；用户已明确范围，按AGENTS.md直接实施，不再索取重复方案确认。

验证状态：未运行测试、lint、格式检查或浏览器验收；上述勾选仅表示源码和待运行用例已编写，不表示功能验收通过。PWA、版本、提交及推送均未执行。
