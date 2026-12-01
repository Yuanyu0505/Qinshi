# Workbook Completion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在原有分区接入已确认原表资料并测试，不发布。

**Architecture:** 新增`tools/build_workbook_completion.py`生成`data/workbook-completion.js`；`js/workbook-reference.js`负责纯查询和汇总，`js/workbook-reference-ui.js`负责四种只读视图。现有分区仅增加入口与精确图鉴导航，不改账号存储。

**Tech Stack:** Python标准库XML/ZIP、浏览器JavaScript UMD、Node test、Playwright。

**Spec:** docs/superpowers/specs/2026-11-30-workbook-completion-design.md

## Global Constraints

- 不提交、不合并、不更新PWA、不推送；不套用初始橙装材料链。
- 只读提取测试目录原表，保留来源；既有账号结构和无关修改不动。
- 用户明确授权本次自行测试。当前checkout复用，新建本地codex功能分支，不移动用户脏文件。

## Review Focus

- 紫装未知材料不能变成0，另一表的缺字只按明确对应补齐。
- 同名紫装不能改变现有个人进度的目标与配方。
- 卡册条件是等级，累计属性按已达档位相加，比例保留原值。
- 排期使用北京时间日期，负周期与跨年都正常，原表与推算不同。
- 图鉴别名精确匹配、无匹配时不显示其他相似角色。

## Task 1: 原表提取与纯核心

Files: create tools/build_workbook_completion.py, data/workbook-completion.js, js/workbook-reference.js, js/workbook-reference.test.js.

Interfaces: generated WORKBOOK_COMPLETION_DATA contains albums, albumConsumption, purpleForging, shop, purchases, encounters, scheduleRecords, breakthroughAudit. WORKBOOK_REFERENCE exposes filterAlbums, cumulativeAlbum, albumMaterials, summarizeForge, filterShop, scheduleForYear, originTargets.

- [x] 写核心行为测试，运行`node --test js/workbook-reference.test.js`确认缺功能失败。
- [x] 提取18册、57名奇遇、41名25阶核对、48+3条日期与紫装两表；对应项去重，不保存工作簿。
- [x] 实现纯核心及数据生成，重复运行验证确定性与完整来源。
- [x] 单元测试通过，记录实际源数据异常，不猜材料。

## Task 2: 原分区接入与UI

Files: create js/workbook-reference-ui.js, css/workbook-reference.css; modify index.html, js/other-reference-ui.js, js/zhulu-ui.js, js/six-halls-ui.js, js/app.js, .github/workflows/pages.yml (静态资源清单，不执行部署).

Interfaces: mount(root, host, kind) mounts albums/forging/shop/schedule using core and readonly data. Origin names dispatch qinshi:origin-atlas; app resets irrelevant atlas filters and uses exactQuery names.

- [x] 创建浏览器测试tests/workbook-completion-browser.cjs，先确认缺入口或缺导航失败。
- [x] 用已有栏目、按钮与样式接入四个只读视图及奇遇来源；内存筛选不写账号数据。
- [x] 用桌面、390px手机测试筛选、清除、跨年、材料未知提示、来源精确跳转、账号存储不变。

## Task 3: 回归及交付

- [x] 运行`npm test`及受影响浏览器测试，记录命令、通过数和所有失败。
- [x] 自审完整diff，检查版本、PWA与个人进度存储未变，保留用户原有脏文件。
- [x] 更新报告docs/superpowers/reports/2026-11-30-workbook-completion.md，含41人覆盖、4处差异、数据缺失和回滚文件清单。

## Execution Ledger

- 方案已确认，无需再次批准文档和计划。
- Ruling: 依用户要求不提交，跳过skill中的commit步骤；复用当前checkout，切换codex/reference-workbook-completion，避免搬动无关未提交改动。
- Pre-flight: Task 2只消费Task 1的独立只读数据，不向旧FORGING_DATA.items或账号目录追加记录。
- Task 1: complete — 新增8项核心/数据测试通过；18册、44紫装、57奇遇、51排期和41突破核对。
- Task 2: complete — 桌面1440px与手机390px端到端各1项通过，截图已检查，旧账号数据不变。
- Task 3: complete — 最终授权环境全量单元1379项，1378通过，唯一未通过为刻意不更新PWA造成的新资源预缓存门槛；既有受影响浏览器83/83、新增端到端2/2、核心8/8通过。只读审查的明确别名缺漏均已通过失败→通过修复；非阻断项及恢复方案记录于报告。
- 修订：此前卡册差异判断撤回。提取遗漏进阶三册第四张卡、满级累计遗漏40级档位，已按原表修正；当前两组汇总一致。本轮仅更新回归断言，未运行测试。
- 紫装后续UI修订：从原表字体及富文本逐项读取品质颜色；每件装备采用纵向阶段表，石头按分类阶段单独汇总；保留素材反查、同名不同品质分开合计。仅生成资料并补充回归断言，遵守仓库约定未执行测试、lint或浏览器验收。
- 最新UI反馈覆盖前述展示方向：主装备纵向表取消表头冻结，紫装素材反查恢复横向对比并放大黄色命中框；石头汇总为分类×阶段的一张横向表，只在主装备页展示；橙装未命中素材标签恢复主装备查询的轻底色和字重，红色命中样式保持。未执行验证或发布操作。
- 后续修订覆盖黄色命中框：紫装命中改为橙装同款红色，合计列移到表下，合计按蓝紫橙及首次阶段排序；紫装橙色使用现有橙装配色；橙装结果隐藏滚动条并增加与总览28px间距，统一通过显示映射呈现“5锻→橙金”。已同步回归断言，按仓库约定未运行验证，不更改账号存储、不发布。
- 全阶段展示修订覆盖“仅隐藏滚动条”的处理：移除内在最小宽度与不换行造成的横向撑宽，橙装两种查询、橙装总览、紫装反查及紫装石头总表统一为自适应列布局；手机完整阶段列表。紫装反查合计增加一键展开／收起，批量与单项操作同步按钮状态。仅补充待运行回归断言，未执行验证或发布。
- 最新裁定纠正上轮范围：装备名称应单行。橙装查询按内容分配列宽、压缩横向留白并按宽度适配字号，窄屏完整阶段列表；紫装反查和石头总表回退为可横滚宽表，不套用橙装无横滚布局。保留合计排序、表下合计、红色命中和一键开合。未运行验证或发布。
- 后续截图反馈：取消橙装结果`scrollbar-gutter:stable`空槽使表格填满右边缘；装备标签恢复原有16px/17px字号与素材9px、主装备14px横向内边距，不再动态缩字号；一键开合按钮位于合计标题旁，间隔16px。仅调整源码与待运行断言，未验证或发布。
- 桌面竖排纠错：删除我新增的自动列表兜底函数、观察器与专用CSS，桌面查询始终保持横向阶段对比；只减少单元格外侧留白，不改装备框原有字号和内边距。已补充待运行的表格显示/表头/同行阶段断言，不执行验证或发布。
- Ruling: .github/workflows/pages.yml仅添加新JS到静态打包清单 — 不发请求、不部署 — 用户后续授权发布时不丢资源；PWA预缓存保持未改。
