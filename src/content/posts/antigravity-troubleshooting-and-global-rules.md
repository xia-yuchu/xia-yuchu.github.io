---
title: "Antigravity 踩坑实录：远程插件权限拒绝、空壳对话冲突与全局规则配置"
date: 2026-12-25
category: 折腾记录
description: "记录一次排查 Google Antigravity 远程 GitHub/Google Drive 授权报错、修复本地空壳对话 ID 冲突，以及把 Obsidian 个人习惯固化为全局规则的完整过程。"
---

最近在 Windows 上折腾 Google Antigravity 客户端，一连踩了三个很典型的小坑：远程 GitHub 插件和新建远程项目的 Google Drive 始终连不上、本地项目突然无法新建对话、以及每次开新对话都要重新交代个人协作习惯。

把这次真实的排查弯路、定位方法和最终解法记下来，方便以后再遇到同类问题时直接对照处理。

## 一、远程 GitHub 与 Google Drive 连不上：别被报错文案带偏

### 遇到的问题

在 Antigravity 里连接 GitHub 时，出现了两个很反直觉的现象：

1. 点击连接 GitHub 后，浏览器能正常完成授权；去 GitHub 的「设置 → Applications → Authorized GitHub Apps」里也能查到 `Antigravity for GitHub`，但状态始终显示 **「从未使用过（Never used）」**。只要一跳回 Antigravity，就会弹窗报错：
   - 标题：`账户不匹配或访问被拒绝`
   - 内容：`请确认你登录的是最初连接时使用的同一个账户，并且拥有使用此插件的权限，然后再试一次。`
   - 在 GitHub 侧反复撤销并重新授权，结果完全一样。
2. 本地插件市场里的 **Google Drive 插件已经连接成功且能正常使用**，但在「新建项目 → 远程（Remote）→ 添加资源」里，Google Drive 却始终显示未连接、连不上去。

### 排查中踩过的两个弯路

**弯路 1：误判成默认浏览器不一致导致 OAuth 串号**

看到「账户不匹配」的提示，第一反应通常是默认浏览器和登录账号错位——比如客户端调起了 Edge，而平时登录账号都在 Chrome。

一开始在命令行里查了 Windows 注册表里的 `http` / `https` 协议关联，输出显示为 `MSEdgeHTM`，于是顺着这个方向折腾了一轮。结果实际核对下来，桌面默认浏览器本来就是 Chrome；更关键的是，即使在**只登录单个 Google 账号和单个 GitHub 账号的无痕窗口**里走完整授权流程，依然弹出完全相同的报错。

这一步给了一个很重要的教训：**隔离终端环境里读到的系统状态未必等同于桌面会话的真实状态**，当命令判断和实际现象冲突时，应该第一时间按实测结果纠偏。

**弯路 2：混为一谈「本地插件」和「远程项目资源」**

查了官方文档后才理清，Antigravity 里有两个彼此独立的 Google Drive 通道：

- **本地插件里的 Google Drive**：给 Agent 在对话中调用工具（搜索、读取、上传、下载云端文件）使用，独立保存本机插件授权。
- **新建远程项目里的 Google Drive**：属于云端 Remote Agents 的项目资源挂载通道，与本地插件**不共享授权状态**；而且它的作用是把云端已有文件挂载为上下文供 Agent 按需读取，并不是把一个新项目的源码目录直接建在 Google Drive 里同步。

中间还试过通过 `winget` 安装 Google Drive 桌面版来映射本地磁盘，后来确认没必要又卸载掉了。卸载时 `winget` 返回了退出码 `3010`，表面像卸载失败，其实在 Windows Installer 里 `3010` 代表的是**「卸载已成功，残余驱动将在下次重启后清理」**，复查主程序和安装包列表确实已经移除。

### 定位到真正原因

为了彻底排除本地浏览器、Cookie 和残留授权的干扰，我们在干净隔离的浏览器会话中完整核查了以下几项：

1. 检查 GitHub 的 **Installed GitHub Apps**（确认没有旧的安装记录）、**Authorized GitHub Apps**（只撤销 `Antigravity for GitHub`）和 **Authorized OAuth Apps**（确认无冲突项）。
2. 在 Antigravity 网页端确认登录的 Google 账号、订阅方案显示为 `Google AI Pro`，且设置里没有任何历史 GitHub 绑定记录。
3. 分别从「插件 → GitHub」和「新建项目 → 添加资源 → GitHub」两个入口重走一遍 OAuth 流程。

最终在回调跳转和浏览器控制台抓到了确凿的错误线索：

```text
回调参数：/remote/customizations?plugin_auth=failed&error=permission_denied
控制台日志：[remote] Plugin authentication failed: permission_denied
```

这就彻底破案了：GitHub 侧其实已经正常放行（所以才会有授权记录且显示「从未使用过」），真正拒绝连接的是 **Antigravity 服务端在回调验权时直接返回了 `permission_denied`**。

结合账号情况来看，虽然通过优惠渠道订阅的付费版 Google AI Pro（非免费试用）在模型权限上已正常识别，但远程插件和远程项目资源的后端资格校验，很可能把这类优惠付费方案误判成了无权限或试用资格；此外地区放开策略也可能触发同样的服务端拒绝。

### 最终处理方案

服务端 `permission_denied` 无法在本地强行绕过，最务实的做法是「提交带日志的官方反馈 + 本地工具兜底」：

1. **走内置反馈通道提交工单**：在 Antigravity 客户端打开 **设置 → 提供反馈**（或在输入框直接发 `/feedback`），保持勾选 **「附加 Antigravity 服务器日志」**，附上精确回调参数 `plugin_auth=failed&error=permission_denied`、付费 Pro 套餐类型，以及「已在干净无痕会话中排除多账号与旧授权冲突」的排查记录。
2. **本地工作流兜底不卡壳**：用 `winget` 在本地自定义目录装好 Git，代码仓库直接走「本机项目 + 本地 Git」拉取和推送，不依赖云端 GitHub 插件；文件云端同步则直接调用已经连通的本地 Google Drive 插件完成。

## 二、新建对话报错 `already exists`：清理本地空壳对话

### 遇到的问题

在同一个项目里点击「新建对话」发消息时，客户端直接弹窗报错：

```text
启动对话失败
Conversation with ID <你的对话UUID> already exists (error ID: <错误ID>)
```

### 排查定位

沿着报错里给出的对话 ID 往下查，很快锁定了问题现场：

1. 在 `C:\Users\<你的用户名>\.gemini\antigravity\` 下可以看到这个 ID 对应的残余文件已经存在：
   - `conversations\<你的对话UUID>.db`
   - `annotations\<你的对话UUID>.pbtxt`
   - `brain\<你的对话UUID>\`（里面只有空文件夹，没有聊天记录）
2. 查看本地日志 `C:\Users\<你的用户名>\AppData\Roaming\Antigravity\logs\language_server.log`，能看到连续多条同类记录：

```text
/exa.language_server_pb.LanguageServerService/StartCascade (unknown): conversation with ID <你的对话UUID> already exists
```

3. 调用 Antigravity 本地内置的 `ConversationService/GetConversation` 接口核实，这个对话处于 `RUN_STATE_IDLE` 状态，**没有标题、没有摘要、没有任何消息内容**。

原因很明确：之前某次初始化在服务端落盘了一个空壳对话，但前端「新建对话」界面一直卡着复用同一个草稿 ID 发起 `StartCascade`，服务端发现该 ID 已存在，于是每次都直接拦截。

### 不重启客户端的修复步骤

直接硬删本地数据库文件有风险，而且不一定能同步清掉运行中服务的内存索引。更稳妥的做法是**先备份，再走官方本地会话接口清理**：

1. **先备份文件（可回退）**：把冲突 ID 对应的 `.db` 和 `.pbtxt` 复制到临时备份目录。
2. **调用官方 `DeleteConversation` 接口删除空壳对话**（在 Agent 提供的内置环境变量上下文中运行，自动带本地服务地址与 CSRF Token）：

```powershell
$id = "<你的对话UUID>"
$headers = @{
  "Content-Type"             = "application/json"
  "Connect-Protocol-Version" = "1"
  "x-antigravity-csrf-token" = $env:ANTIGRAVITY_CSRF_TOKEN
}

Invoke-RestMethod `
  -Method Post `
  -Uri "http://$($env:ANTIGRAVITY_LS_ADDRESS)/product.v1.ConversationService/DeleteConversation" `
  -Headers $headers `
  -Body "{`"conversationId`":`"$id`"}"
```

3. **验证与回归**：
   - 再次调用 `GetConversation` 查询该 ID，返回 `404 Not Found`；
   - 复查磁盘上对应的 `.db`、`.pbtxt` 和目录已由服务端一并清理干净；
   - 调用 `CreateConversation` 新建一条测试对话并随即删除，确认新建对话功能立刻恢复正常，全程不需要重启客户端。

## 三、把 Obsidian 里的个人习惯变成全应用全局规则

### 为什么原来的写法不够稳定

平时我的跨项目协作习惯都整理在 Obsidian 笔记里（如 `D:\<你的Obsidian仓库>\项目协作偏好.md`）。之前在 Antigravity 的全局规则文件里只写了一句提示：「开始或接手本机项目时，先去读取这份笔记」。

实际用下来有两个短板：

- 并不是每轮普通提问都会主动触发「先去读外部文件」的动作；
- 切到其他项目时，如果关闭了非工作区文件访问权限，读取外部仓库路径还会被拦截或频繁弹窗询问。

### 用好全局 `GEMINI.md`

查阅 Antigravity 官方 Rules 文档确认，放在用户目录下的独立全局文件会**在所有项目、所有新建对话中默认常驻生效**（不需要写 YAML frontmatter，只要控制单文件在 24 KB 以内即可）：

```text
C:\Users\<你的用户名>\.gemini\GEMINI.md
```

具体做法分三步：

1. **先备份原文件**，确保随时可以恢复。
2. **精简内联写入**：把 Obsidian 笔记中高频、可跨项目复用的偏好整理成约 3 KB 的结构化 Markdown，直接写进 `C:\Users\<你的用户名>\.gemini\GEMINI.md`，包括：
   - 协作与沟通习惯（能自行排查测试的直接做、需要手动操作时用简体中文说清点哪个按钮、重启应用或电脑前先告知影响等安排时间、改配置优先可恢复方案）；
   - 交付与工具偏好（优先开源免费方案、付费先说明费用、自定义常用安装目录、界面直观且以真实输入端到端验收）；
   - 资料清理边界与隐私红线；
   - **与 Obsidian 保持双向同步的约定**：以后明确要求新增或修改长期习惯时，同时更新 Obsidian 主笔记与全局 `GEMINI.md`。
3. **零工具调用实测验证**：用 `ConversationService/CreateConversation` 发起一条**不绑定任何项目**的全新测试对话，要求它**不调用任何工具、不读取任何文件**直接回答几个偏好细节。确认它在第一轮就能准确答出后，把这条测试对话删除收尾。

## 复盘小结

这轮折腾下来，最值得留档的四条经验：

1. **报错文案可能复用了通用提示**：看到「账户不匹配」时，别只盯着账号切换，在干净的无痕环境里抓一次回调参数和控制台日志，能少走很多弯路。
2. **命令行和界面现象打架时，以实测为准**：隔离执行环境读到的系统配置可能和桌面真实状态不同步，发现矛盾要立刻验证而不是硬推。
3. **修本地客户端状态卡死，优先走官方接口**：先备份、再查日志、再用官方提供的 `ConversationService` 清理空壳记录，比硬删本地 `.db` 文件安全得多，还能免重启生效。
4. **高频偏好直接内联进全局规则**：把精简后的个人习惯写进 `~/.gemini/GEMINI.md` 并保留与 Obsidian 的同步约定，再跑一条不读文件的测试对话验证，才能真正做到「每个新对话一开场就懂你」。
