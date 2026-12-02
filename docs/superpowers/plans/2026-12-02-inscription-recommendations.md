# 神将推荐铭文 Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans, task by task, with test-driven-development. No commits or publication in this task.

**Goal:** 将用户图片中的推荐铭文展开为合法橙二数值方案，接入资料图表、合成路径查询和合成模拟。

**Architecture:** 独立保存原图逐格转录；纯函数解析数量、备选方案，并复用 InscriptionRules.bestTargets 与 InscriptionTerms 展开和显示。资料查询与两处推荐入口共享数据，不修改合成算法、概率、流程图内部布局或个人存储结构。

**Tech Stack:** 原生 JavaScript / UMD、Node test、Playwright / Edge。

**Spec:** 本轮用户图片及确认：暴击伤害遵循原图；统一橙二；空白不补；“随便”和单独“P速”另行列出确认。

## Global Constraints

- 本轮主动测试，不合并、不更新版本、不推送。
- 保留所有既有未提交修改；保留账号权限、模拟覆盖确认、库存和个人进度语义。
- 每个推荐必须符合真实遁位、不同词条档位及至多两条高档限制；不得猜测空白或无效组合。
- 显示完整数值、属性及档位；应用填入天遁位、遁位和三条属性，路径模式自动查询，模拟模式调用现有应用到模拟流程。
- 两处完整合成流程图内部 UI、布局保持不变。

## Review Focus

- 原图空白、“随便”、单独属性不得变成凭空推荐。
- 斜杠和括号备选不得遗漏或错误组合。
- 弟子切换、筛选、清空后不得应用上一弟子的过期方案。
- 图片新增位置只能补缺，不静默覆盖已有冲突位置；冲突禁用应用。
- 查询不写个人进度或虚拟库存；模拟沿用权限与覆盖确认；手机不能全局溢出。

### Task 1: 转录与合法方案模型

**Files:** data/inscription-recommendations.js; js/inscription-recommendations.js; js/inscription-recommendations.test.js

**Interfaces:** parse(raw) 返回三词条属性多重集或缺失状态；schemes(row,prefix) 返回带具体 terms 的橙二合法方案；search(filters) 返回可搜索的资料；completeCatalog(data) 只补缺失弟子与天位。

- [x] 写失败测试：10059 血2 暴击伤害、10103 双分配、三P速、斜杠备选、无效目标、空白与随便。
- [x] 运行 node --test js/inscription-recommendations.test.js，确认缺失功能失败。
- [x] 转录原图，复用 bestTargets 获取最高合法档位，测试各格与既有弟子位置比对。
- [x] 运行模型测试并记录结果：7/7。

### Task 2: 资料与查询、模拟接入

**Files:** js/inscription-reference.js; js/inscription-crafting-ui.js; css/inscription-reference.css; css/inscription-crafting.css; index.html; service-worker.js; .github/workflows/pages.yml; tests/inscription-recommendations.cjs

**Interfaces:** 资料与查询使用同一 schemes 接口；应用通过 changeTarget 保留存储验证，路径调用 generate，模拟调用 applySimulation。

- [x] 写浏览器失败测试：资料搜索/天位/遁位筛选；按钮位置；应用与自动查询；模拟覆盖取消；清空和切换；只读；390/768/1440 宽度。
- [x] 运行确认失败，再实现界面与资源注册，不触碰流程图内部。
- [x] 新增浏览器测试 7/7，资料栏目回归 4/4；完整相关回归另行记录。

### Task 3: 最终验收与交付

- [x] 运行 npm test 与相关浏览器测试，单独记录既有失败，不掩盖。
- [x] 独立复核原图转录、合法性、边界与无关改动；记录已知资料问题。
- [x] 列出修改、测试结果及用户待验收项；不提交、不合并、不改版本、不推送。

## Execution ledger

- 已阅读现有规则：bestTargets 按属性多重集返回 Pareto 最高合法档位，适合复用；不另加评分或贪心算法。
- 使用当前 checkout 的独立本地分支，避免移动现有未提交修改；不创建新 worktree。
- 用户确认：10065 神小黎天相神遁使用“P速2、P伤（三P伤）”；10068 神天宗晓梦天梁神遁使用“P速2、P伤”，原图文字单独保留，不再猜测。
- Task 1 complete：47个有编号和姓名的原图行，179个非空推荐格，293套合法橙二方案；原图最后10106空姓名、全空位置行不生成资料。7项模型测试由失败到通过。
- 修复首次选择事件：原 change(search) 在 blur 时清除错误提示会移位候选按钮，导致 pointerdown 后丢失 click；搜索文本已由 input/compositionend 保存，故 change(search) 提前返回。浏览器复现测试由失败到通过。
- 独立审查发现并修复：推荐临时筛选与工作目标完全隔离，只有应用才写入目标；添加已有路线下筛选不改查询原始字节且不清路线的回归，失败→通过。
- 独立审查发现并修复：位置与推荐属性分别判空；补入神雷豹英布的四个已知位置，天机与全部推荐仍空。补录断言失败→通过。
- 独立审查低风险项一并修复：换账号时清除临时推荐筛选与展开状态；新增合成测试账号切换及他页占用编辑租约时不得写入的浏览器回归。
- 明确未改动：原始 data/inscription.js、两处完整流程图内部代码与布局、合成计算/概率、模拟/进度存储结构、所有版本号；既有 cloud-sync.js、其他测试和工作簿脏修改保留。

## 最终验收记录

- `node --test js/inscription-recommendations.test.js`：7/7；覆盖合法数值、数量分配、括号/斜杠备选、不可实现词条、用户更正、目录补缺、冲突不覆盖和搜索。
- 完整相关浏览器回归：96/96，日志 `outputs/inscription-recommendations-20261202/browser-regression-final.log`。包含新增推荐、原合成路径、模拟、真实流程图布局、独立工作区、属性反查、选择器、账号租约与离线等10个测试文件。
- `npm test`：1402/1403，日志 `outputs/inscription-recommendations-20261202/unit-final.log`。唯一失败为原有 `serve.test.js` 的“锻造材料总览保持可读宽表与手机逐阶段卡片”：断言仍要求旧 `FDATA.meta.stageNames[index]` 文本，现源码已经使用 `FORG.stageLabel(FDATA.meta.stageNames[index])`。相关测试及 `js/app.js` 本轮均未修改，未扩展范围修复该旧断言。
- 首次完整单测在沙盒内发生本地端口 `EACCES`；已在允许本地回环监听的环境重新完整运行，最终结果以上条为准，首次日志保留供追溯。
- 资料栏目旧测试从固定4栏调整为检查5个具体栏目；最终相关浏览器回归为0失败，不以旧的4栏断言阻止本轮新增栏目。
- 新增及修改的运行时脚本语法检查通过；本轮已跟踪修改的 `git diff --check` 通过。未改动的其他脏文件未纳入本轮整理。
- 已查看1440px资料截图与390px路径入口截图；390/768/1440资料无全局溢出，手机宽表仅局部滚动；未重新进行实体手机验收。
- 测试截图、日志均在 `outputs/inscription-recommendations-20261202/`；用户可重点验收资料筛选、无数量双属性两种分配、应用自动查询、模拟取消覆盖、切换弟子。
- 最终保持本地开发分支 `codex/inscription-recommendations-20261202`，HEAD仍为 `b478053`；无提交、合并、版本更新、推送或部署。

## 本轮修改范围

- 新增：`data/inscription-recommendations.js`、`js/inscription-recommendations.js`、`js/inscription-recommendations.test.js`、`tests/inscription-recommendations.cjs`、本计划及记录。
- 修改：`js/inscription-reference.js`、`js/inscription-crafting-ui.js`、`css/inscription-reference.css`、`css/inscription-crafting.css`、`index.html`、`service-worker.js`、`.github/workflows/pages.yml`、`tests/inscription-reference-workspaces.cjs`。

## 后续手动验收调整（上述测试之后）

- 神将推荐铭文表格全部内容列改为上下居中，保持文字两端对齐，并加强行分隔线；仅作用于该表。
- 路径查询、合成模拟的推荐方案应用成功后，同一按钮切换为“取消应用”。取消只清除临时推荐筛选和应用标记，返回该弟子全部方案，不改保存目标、查询结果、模拟库存或历史。
- 模拟的“取消应用”状态在现有保存成功回调后设置；拒绝覆盖或保存失败时不标记成功。更换目标、清空与切换账号均清除临时标记，不新增存档字段。
- 已补充两种模式的取消应用回归用例，但遵守仓库默认验证约定，本次后续改动未运行测试或浏览器验收。上述96/96和1402/1403仅对应之前已测试版本，不代表此后续改动已验收。
- 建议手动检查：应用→取消应用→全部方案；再次应用；取消不清空既有路线或模拟现场；模拟拒绝覆盖时按钮仍为“应用”。继续不合并、不更新版本、不推送。

## 后续发布授权

用户随后确认运行正常，并授权跨设备检查、优化及合并更新推送。最终发布和跨端记录见 `docs/superpowers/reports/2026-12-02-inscription-recommendations-1.1.71-release.md`，此前“暂不发布”仅为历史阶段记录。
