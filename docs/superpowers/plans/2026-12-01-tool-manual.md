# 工具使用说明书 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在其他资料中提供完整、可检索、可跳转返回的使用说明书。
**Architecture:** 新增data/tool-manual.js结构化说明与js/tool-manual.js查询／UI，复用其他资料目录、惰性加载器和app分区切换；所有阅读状态驻留内存。
**Tech Stack:** 原生JavaScript、CSS、Node test、Playwright（本地临时上下文）。
**Spec:** docs/superpowers/specs/2026-12-01-tool-manual-design.md

## Global Constraints

- 不合并、不提交、不推送、不更新线上版本；保留无关脏文件。
- 用户已另行授权本轮自行验收，可运行本地测试和浏览器专项。
- 不改游戏计算或账号语义，不新增真实账号写入，不执行同步请求。
- 目录默认设置最后；筛选在前搜索在后；长下拉最多10项；移动端不整页横向滚动。

## Review Focus

- 搜索命中正文而非仅标题，空白与多关键词、HTML特殊字符安全。
- 从其他资料跳往其他资料，仍可恢复原说明书筛选与阅读位置。
- 惰性加载失败或快速切换，不留下过时导航或丢失返回入口。
- 新旧排序数据含未知／重复条目时仍保留设置及说明书入口。
- 浏览说明书与跳转不会扣库存、保存养成或发起云同步。

### Task 1: 资料核对与查询模型

**Files:** data/tool-manual.js、js/tool-manual.js、tests/tool-manual.test.js。
**Interfaces:** 数据包含sections/types/articles；filterArticles(data, filters)返回真实匹配条目，getDestination(data,id)只返回静态目录声明的目标。

- [x] 先写检索交集、正文关键词、多词、特殊字符和目标路由测试，观察缺少模块失败。
- [x] 对照源码编写各分区功能、步骤、注意事项，不对说明正文写自证式字符串测试。
- [x] 实现纯查询和安全目标解析，运行专项单元测试。

### Task 2: 阅读UI与跳转返回

**Files:** js/tool-manual.js、css/tool-manual.css、js/other-reference-ui.js、js/app.js、data/other-reference-data.js。
**Interfaces:** TOOL_MANUAL.mount(root,host)、capture(root)、restore(root,snapshot)；qinshi:manual-navigate事件携带articleId；app负责切换，返回调用restore。

- [x] 先添加浏览器专项：目录入口、两筛选交集、正文检索与清除、折叠和目标跳转返回，观察失败。
- [x] 实现阅读UI、目录接入和内存返回会话，保持已有其他资料跳转不变。
- [x] 补桌面1440／手机390／小屏320、键盘、快速切换、存储不变、内部子区返回测试并运行。

### Task 3: 离线与交付验收

**Files:** js/partition-loader.js、service-worker.js、index.html、.github/workflows/pages.yml及依赖目录计数相关测试。

- [x] 新模块加入惰性加载、CSS、预缓存与发布拷贝清单；版本仍1.1.68。
- [x] 运行专项单元、目录／发布资源回归和专项浏览器；全量单元与基线比较，不擅自修复无关失败。
- [x] 独立只读审查提出重要问题后已修复并重测；后半程自审，已查看截图并记录未验证项。
- [x] 留下验收记录和源码修改清单，交用户本地验收，不合并／推送。

## 执行记录

- 已在当前目录新建codex/tool-user-manual分支，保留既有未提交文件；不另建工作树以便用户直接验收。
- 实施计划由本会话连续执行，末尾安排一次独立审查。用户已选择推荐方案并授权直接做完，不再重复询问实施方式。
- 独立审查指出慢加载导航竞争、秘境／魂店历史维护和设置自动读取云状态的副作用；逐项以失败测试复现并修复。审查者在报告完这些问题后遇用量上限，未提供最终整体结论；剩余实现由本会话继续自审与自测。
- 规则：说明书进入只暂停自动持久化维护／自动远端刷新，不禁用用户在目标页明确点击保存、计算或同步；正常导航仍执行原维护规则。
- 全量单元在沙箱内遇本地HTTP连接EACCES，已在授权环境外重跑；既有锻造旧文案测试不在本轮改动范围。
