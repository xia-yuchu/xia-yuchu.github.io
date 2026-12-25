---
title: "折腾 Antigravity 中文汉化全记录：选型审计、更新失效到“卸载又自动重装”排坑"
date: 2026-12-25
category: 折腾记录
description: "记录在 Windows 上给 Google Antigravity 桌面客户端折腾开源汉化插件的完整历程：从零改包方案的局限、全量补丁切换与快捷方式修复，到官方出中文后遭遇“卸载又自动重装”的根因排查与无损还原。"
---

最近在 Windows 上折腾 Google Antigravity 桌面客户端的中文汉化，短短一周多走完了“找零侵入方案 → 遇更新失效且漏翻 → 换全量汉化包 → 修坏掉的桌面图标 → 官方出中文后卸载却自动重装 → 拆钩子彻底还原”的完整闭环。

整个过程里踩到的几个坑，其实对所有基于 Electron 的桌面软件打第三方补丁、做自动化守护和彻底卸载都很有参考价值，这里把真实排查过程和解法完整记下来。

## 选型前先划安全底线

动手之前我有两个硬性前提：

1. **尽量不触发账号风控**：任何第三方工具都不可能从政策上“百分百担保”未来不触发风控，但从社区经验与原理上看，真正容易触发封号的高危行为主要是抽离客户端 OAuth 凭证去接第三方反代/中转、多人共享订阅或异常网络环境。即便如此，选汉化工具时也必须先看开源代码，确认它**不读 Token / Cookie、不拦截或转发业务 API 流量**，只做本机前端界面文案替换。
2. **可核验、可回退**：下载发行包前核对官方 Release 的 SHA-256，安装前确认原版备份和还原路径清晰，绝不在不确定能否恢复的情况下直接改包。

先确认本机客户端的架构与版本：Antigravity 桌面端位于 `%LOCALAPPDATA%\Programs\antigravity`，是一个典型的 Electron 应用，核心前端资源打包在 `resources\app.asar` 里。

## 第一回合：零改包方案，为什么一更新就没了？

一开始我优先选择了风险最低的**零改包**路线——GitHub 上的开源项目 `yuexps/Antigravity-Hans`。

它的原理非常干净：不碰官方安装目录里的 `Antigravity.exe` 和 `app.asar`，不破坏数字签名，而是通过本机 `localhost` 的 Chrome DevTools Protocol（CDP）调试端口，在渲染层动态注入一段纯 DOM 文本替换脚本，并自动避开代码区和对话正文。

审计源码确认没有可疑外联和凭证读取后，我把它放进了独立软件目录，并生成了一个桌面快捷方式。不过实际用了一天就暴露出两个痛点：

### 痛点 1：客户端一自动更新，汉化就消失

第二天打开软件，界面直接变回了英文。用 PowerShell 查了一下正在运行的进程命令行，立刻定位到原因：

```powershell
Get-CimInstance Win32_Process |
  Where-Object { $_.Name -eq 'Antigravity.exe' } |
  Select-Object ProcessId, CommandLine
```

原来客户端在后台从 `2.41.1` 自动更新到了 `2.41.3`，官方更新器重启主程序时执行的是：

```text
"C:\Users\<你的用户名>\AppData\Local\Programs\antigravity\Antigravity.exe" --updated
```

因为当时只建了快捷方式、没装后台守护服务，官方更新器直接拉起原程序时自然不会带上调试端口，动态注入也就自动脱落了。

### 痛点 2：设置页漏翻较多

当时用的正式版 Release 词库（约 3,200 条词条）滞后于 `2.41.x` 的新版界面，设置页里有不少新增选项还是英文，体验比较割裂。

## 第二回合：切换全量汉化包与“桌面图标打不开”排坑

为了解决更新后失效和设置页漏翻问题，我审计并换用了另一个开源方案 `Ace2025001/antigravity-desktop-zhcn`：

- **词库覆盖更全**：内置 17,800+ 精确词条与 4,400+ 动态规则，并支持对未收录的新文案做可选补充翻译。
- **更新后自动跟进**：在安装前先备份原始 `app.asar`，客户端更新后能自动检测并重新适配；平时直接点原图标启动即可。
- **同样先做只读验证再动手**：在客户端保持运行时，先跑只读兼容性检查和结构锚点校验，确认 `2.41.3` 的补丁锚点与实时界面都能正常读取，再卸载旧的 `Antigravity-Hans`、预写入配置并切换。

### 踩坑：桌面图标双击完全没反应

新汉化包装好后，界面翻译完整多了，但很快遇到一个小问题：**双击桌面上的「Antigravity 中文」图标没有任何反应，也不报错。**

检查了桌面根目录和任务栏都没发现异常，后来递归扫描桌面子文件夹才找到原因：

```powershell
$sh = New-Object -ComObject WScript.Shell
$desk = [Environment]::GetFolderPath('Desktop')
Get-ChildItem -Path $desk -Recurse -Filter '*.lnk' -ErrorAction SilentlyContinue | ForEach-Object {
  $sc = $sh.CreateShortcut($_.FullName)
  if ($_.Name -match 'Antigravity' -or $sc.Arguments -match 'antigravity') {
    [PSCustomObject]@{
      Path   = $_.FullName
      Target = $sc.TargetPath
      Args   = $sc.Arguments
    }
  }
} | Format-List
```

输出结果一目了然：之前顺手把旧插件创建的快捷方式拖进了桌面子文件夹里，卸载旧插件时只清理了桌面根目录，漏掉了这一份。它的目标依然是：

```text
Target: C:\Windows\System32\conhost.exe
Args:   --headless "<旧插件目录>\antigravity-hans-windows-amd64.exe" --app --nogui
```

因为带着 `--headless` 无窗口参数去启动一个已经被删掉的旧 `.exe`，所以双击后就会“静默闪退、毫无提示”。

**解法很简单**：直接把该快捷方式的目标改回官方主程序并清空附加参数，保留原图标即可（新汉化包本身已直接生效在主程序上）：

```powershell
$sh = New-Object -ComObject WScript.Shell
$lnk = 'C:\Users\<你的用户名>\Desktop\<子文件夹>\Antigravity 中文.lnk'
$exe = 'C:\Users\<你的用户名>\AppData\Local\Programs\antigravity\Antigravity.exe'

$sc = $sh.CreateShortcut($lnk)
$sc.TargetPath = $exe
$sc.Arguments = ''
$sc.WorkingDirectory = Split-Path $exe -Parent
$sc.IconLocation = "$exe,0"
$sc.Save()
```

## 第三回合：官方出中文了，为什么“彻底卸载”完又自动装回来了？

又过了几天，Antigravity 更新到 `2.43.1`，官方正式上线了内置中文。第三方汉化包本身也很体面，主动弹出了提示，告知官方已有中文、可以点击按钮“彻底卸载”。

结果我点了“彻底卸载”并重启后，奇怪的事情发生了：**刚卸干净没两分钟，第三方汉化竟然又自己装回来了！**

查看 `%LOCALAPPDATA%\AntigravityZhcn\daemon\auto-follow.log`，真相瞬间水落石出：

```text
[--post-quit] 客户端退出后文件已被替换，开始检查新版本。
[--post-quit] 检测到客户端 2.43.1，设置=auto，运行中=true，处理=take-over
[--post-quit] 接管更新后重启的客户端并汉化，退出码 0
```

这是一个非常典型的**自动化钩子竞态 Bug**：

1. 点击“彻底卸载”后，客户端需要退出以便卸载程序把原版 `app.asar` 还原回去。
2. 就在客户端退出的瞬间，旧补丁注入在主进程里的退出钩子抢先拉起了后台监听脚本（`silent-auto-follow.vbs --post-quit`）。
3. 卸载程序把官方原版 `app.asar` 写回并重启客户端后，后台监听脚本检测到“文件与已汉化版本不同”，把它**误判成了“官方又发布了新更新”**；再读到配置里仍是 `autoFollow = auto`，于是尽职尽责地又把汉化重新打回去了。

### 彻底卸载与无损还原的正确顺序

搞清原理后，彻底清理只需要严格按“**先拆钩子 → 再删本体 → 退出后校验哈希还原原版**”三步走：

#### 第 1 步：在客户端退出前，先拆除全部自动重装机制

只要在退出客户端之前把触发链路全部掐断，主进程退出时就不可能再拉起后台监听：

1. 将 `%LOCALAPPDATA%\AntigravityZhcn\settings.json` 中的 `autoFollow`、`packAutoUpdate` 等全部设为 `off`。
2. 删除 `%APPDATA%\Antigravity\` 下的 hook 描述文件（如 `agy_zhcn_autofollow_hook.json`、`agy_zhcn_pack_hook.json`）及临时缓存文件。
3. 删除 `%LOCALAPPDATA%\AntigravityZhcn\daemon\silent-auto-follow.vbs` 与插件本体目录。
4. 清理可能存在的计划任务。

#### 第 2 步：完全退出客户端后，校验备份哈希并还原 `app.asar`

因为 Windows 下程序运行时会锁定 `resources\app.asar`，不要强杀进程，而是先确认 `%LOCALAPPDATA%\AntigravityZhcn\backups\2.43.1\` 下的原版备份 SHA-256 无误，再用一段小脚本等待 `Antigravity` 进程正常退出后完成覆盖和清理：

```powershell
$ErrorActionPreference = 'Stop'
$expected = '<官方原版SHA256校验值>'
$backup   = 'C:\Users\<你的用户名>\AppData\Local\AntigravityZhcn\backups\2.43.1\<备份目录>\app.asar'
$target   = 'C:\Users\<你的用户名>\AppData\Local\Programs\antigravity\resources\app.asar'
$agyExe   = 'C:\Users\<你的用户名>\AppData\Local\Programs\antigravity\Antigravity.exe'

if ((Get-FileHash -LiteralPath $backup -Algorithm SHA256).Hash -ne $expected) {
  throw '原版备份 SHA-256 校验失败，已中止。'
}

while (Get-Process -Name 'Antigravity' -ErrorAction SilentlyContinue) {
  Start-Sleep -Seconds 1
}
Start-Sleep -Seconds 2

Copy-Item -LiteralPath $backup -Destination $target -Force
if ((Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash -ne $expected) {
  throw '还原后的 app.asar 校验失败。'
}

Get-ChildItem "$env:APPDATA\Antigravity" -Filter '*zhcn*' -ErrorAction SilentlyContinue | Remove-Item -Force
Remove-Item -LiteralPath "$env:LOCALAPPDATA\AntigravityZhcn" -Recurse -Force -ErrorAction SilentlyContinue
Start-Process -FilePath $agyExe
```

#### 第 3 步：收尾验收清单

重新打开客户端后，不要只看界面像不像原版，最好跑一遍硬核验收：

- 核对 `resources\app.asar` 的 SHA-256 与官方原版完全一致。
- 检查运行中的 `Antigravity.exe` 命令行参数，确认不再包含自定义协议（如 `agy-zhcn`）。
- 确认 `%APPDATA%\Antigravity\*zhcn*`、`%LOCALAPPDATA%\AntigravityZhcn`、插件目录和相关计划任务全部归零。
- 核对桌面快捷方式直接指向官方 `Antigravity.exe` 且无残留参数。

## 这次折腾攒下的几点经验

- **零改包与改包各有代价**：CDP 动态注入不破坏官方文件，但天然依赖调试端口，没有后台守护就很容易在官方自动更新后脱落；静态补丁体验接近原生，但维护和卸载链路更复杂。
- **凡是无窗口静默启动的快捷方式，坏了都不会报错**：遇到双击图标没反应，优先查 `.lnk` 的 `TargetPath` 和 `Arguments`（尤其是经 `conhost.exe --headless` 或 `wscript.exe` 包装的入口）。
- **带“自动跟进/自愈”功能的补丁，卸载前务必先关掉自动化**：否则监控脚本很容易把用户的“手动还原”当成“被官方覆盖”而反复复活。
- **备份哈希校验是最后一道保险**：还原原版文件前后各做一次 SHA-256 比对，比盲目重装整个客户端省心得多。
