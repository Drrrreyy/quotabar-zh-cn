# QuotaBar ZH

[![CI](https://github.com/Drrrreyy/quotabar-zh-cn/actions/workflows/ci.yml/badge.svg)](https://github.com/Drrrreyy/quotabar-zh-cn/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Drrrreyy/quotabar-zh-cn)](https://github.com/Drrrreyy/quotabar-zh-cn/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

<p align="center">
  <img src="src-tauri/icons/app-icon.svg" alt="QuotaBar ZH 图标" width="128" />
</p>

QuotaBar ZH 是 QuotaBar 的简体中文社区本地化版。它常驻 macOS 或 Windows 系统托盘，用来查看 Claude Code、Codex、Cursor 和 Antigravity 的额度窗口、已用百分比、重置时间以及本地费用估算。

> 本项目基于 [majiayu000/quotabar](https://github.com/majiayu000/quotabar) v0.3.1，遵循上游 MIT 许可证。它不是原作者发布的官方中文版；原作者署名、许可证和 Git 历史均予保留。

## 下载

请从 [GitHub Releases](https://github.com/Drrrreyy/quotabar-zh-cn/releases/latest) 下载与你的系统对应的安装包：

| 系统 | 文件 | 说明 |
| --- | --- | --- |
| Windows 10/11 x64 | `.exe` | 推荐普通用户使用的安装程序 |
| Windows 10/11 x64 | `.msi` | 适合需要 MSI 的用户或管理员 |
| Apple 芯片 Mac | `.dmg` | 适用于 M1、M2、M3、M4 等 arm64 Mac |

当前安装包没有商业代码签名证书：Windows 可能显示 Microsoft Defender SmartScreen 提示；macOS 构建使用临时签名但没有苹果公证。请只从本仓库 Release 下载并核对该版本公布的 SHA-256。

## 主要功能

- 简体中文界面、设置、系统托盘菜单、通知和常见错误提示。
- Codex：显示 ChatGPT 短时和每周额度窗口，并结合本地 Codex CLI 会话估算每周使用速度。
- Claude Code：显示会话、每周及模型额度窗口。
- Cursor：显示登录账户可用的请求额度信息。
- Antigravity：显示当前可用状态；上游尚未提供稳定的额度窗口。
- Claude、Codex 和 Cursor 的今天、本周、本月本地费用估算。
- 每个服务都有独立托盘图标，可选择显示百分比、圆环或服务图标。
- 中文版使用独立应用标识、缓存和日志目录，不覆盖原版 QuotaBar。

托盘图标显示的是“已使用百分比”，不是剩余百分比。例如显示 `18%` 代表已经使用 18%，约剩 82%。

## Windows 安装与使用

1. 在 [Releases](https://github.com/Drrrreyy/quotabar-zh-cn/releases/latest) 下载 x64 `.exe` 或 `.msi`。
2. 双击安装。若 SmartScreen 出现提示，请先确认文件来自本仓库并核对 SHA-256；确认可信后再选择“更多信息”。
3. 启动 `QuotaBar ZH`。它是系统托盘应用，不一定显示普通主窗口或任务栏按钮。
4. 在任务栏右下角的托盘区域找到 Codex 图标并点击，即可查看 ChatGPT Pro/Codex 额度。
5. 图标没出现时，请先展开 Windows 的“隐藏的图标”区域。

### Windows 的账号读取方式

- Codex：读取当前用户目录中的 `.codex/auth.json`，建议先通过 Codex 官方登录流程完成登录。
- Cursor：优先读取 `CURSOR_SESSION_TOKEN`，否则从当前平台的 Cursor 配置目录查找登录状态。
- Claude Code：Windows 没有 macOS 钥匙串，需要用户在自己的电脑上配置 `CLAUDE_CODE_OAUTH_TOKEN`。
- QuotaBar ZH 不负责登录，也不会修改这些凭证。不要把 Token、密码、Cookie 或会话文件发到 Issue。

## macOS 安装与使用

1. 下载并打开 `.dmg`。
2. 把 `QuotaBar ZH` 拖入“应用程序”。
3. 首次打开如果被阻止，可在 Finder 中右键应用选择“打开”，或进入“系统设置 → 隐私与安全性”核对应用名称后选择“仍要打开”。不要关闭系统全局安全功能。
4. 这是菜单栏应用。打开后请点击屏幕顶部的 Codex、Claude 或 Cursor 图标。

## 隐私与安全边界

- 额度读取保持上游的只读设计，不管理提供商登录流程。
- 不要在 Issue、截图或日志中公开 Token、Cookie、会话、账号标识或私人身份信息。
- 本地费用数据来自设备上的 CLI 使用记录，可能在尚无本地记录时为空。
- 额度接口和返回格式由各提供商控制，未来变化可能导致暂时无法读取。

发现安全问题时，请使用 [GitHub 私有安全报告](https://github.com/Drrrreyy/quotabar-zh-cn/security/advisories/new)，不要创建包含凭证的公开 Issue。

## 本地开发

需要 Node.js、npm、Rust 和对应系统的 Tauri 前置依赖。

```bash
npm ci
npm test
npm run build
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo check --manifest-path src-tauri/Cargo.toml
cargo test --manifest-path src-tauri/Cargo.toml
```

构建安装包：

```bash
# macOS
npm run tauri build -- --bundles dmg

# Windows
npm run tauri build -- --bundles msi,nsis
```

正式公开的 Windows 安装包由仓库中的 `release-artifacts` GitHub Actions 工作流在 `windows-2022` 环境构建，再经校验后附加到 Release。

## 当前限制

- 公开构建目标是 Apple 芯片 macOS 和 Windows x64；Windows ARM 未验证。
- Windows 安装包未购买代码签名证书，可能触发 SmartScreen。
- macOS 安装包没有苹果开发者公证。
- Antigravity 目前只显示服务状态，没有真实额度窗口。
- Cursor 和各服务的非公开接口可能随提供商更新而变化。

## 许可证与致谢

本项目遵循 [MIT License](LICENSE)。

- 上游项目：[majiayu000/quotabar](https://github.com/majiayu000/quotabar)
- 上游作者与贡献者保留其原始版权和 Git 历史。
- 本仓库只维护简体中文本地化、独立发行标识和必要的跨平台兼容修改。
