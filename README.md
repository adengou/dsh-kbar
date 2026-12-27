# dsh-kbar

[![npm](https://img.shields.io/npm/v/dsh-kbar)](https://www.npmjs.com/package/dsh-kbar)
[![license](https://img.shields.io/npm/l/dsh-kbar)](LICENSE)

DSH 的命令面板。按 `Ctrl+Shift+P`（macOS `Cmd+Shift+P`）打开，输入关键字，回车执行。

![KBar 命令面板](docs/screenshot.png)

## English

A command palette for DeepSeek Harness. Press `Ctrl+Shift+P` (`Cmd+Shift+P` on macOS), type a keyword, press Enter.

- Searches sessions, slash commands, skills, models, installed bundles and workspaces.
- Full-text session search over prompts, responses, thinking, tool calls and tool results, with highlighted excerpts.
- Workspaces list every folder they contain; Enter starts a session in that workspace.
- Auxiliary model entries open the shared default (Settings → Models) and each task's settings page.
- Runs registered DSH shortcut commands.
- Also reachable from the sidebar footer.

Requires DSH `0.4.0-rc.1` or newer.

```sh
dsh plugin --profile web add dsh-kbar
```

DSH Desktop: Settings → Plugins. `Ctrl+K` remains DSH's own session search.

## 能做什么

| 输入 | 结果 | 回车后 |
| --- | --- | --- |
| 会话标题里的词 | 匹配的会话 | 打开该会话 |
| 会话正文里的词 | 提问、回答、思考、工具调用、工具结果命中的会话，带摘要与高亮 | 打开该会话 |
| `flash`、`pro` | 当前会话可用的模型 | 切换模型 |
| 插件名的一部分 | 已安装的插件 | 打开插件详情页 |
| 技能名的一部分 | 当前工作区的技能 | 复制 `/技能名` |
| 工作区名或它的任一文件夹 | 工作区（显示全部文件夹） | 在该工作区新建会话 |
| `共用默认`、`会话标题`、`翻译` 等 | 辅助模型入口 | 打开 设置 → 模型，或该任务的设置页 |
| `新建`、`插件` | 内置动作 | 新建会话 / 打开插件页 |
| 命令名的一部分 | DSH 快捷键命令 | 执行该命令 |
| `/compact`、`/export` 等 | 当前会话的斜杠命令 | 直接执行；需要参数的命令复制 `/name ` |

`↑`/`↓` 选择，`Enter` 执行，`Esc` 关闭；右上角 `×` 也能关。

除了快捷键，侧边栏底部也有「打开命令面板」入口，点一下就开。

`Ctrl+K` 是 DSH 自带的会话搜索，所以这里用 `Ctrl+Shift+P`。想换键位：设置 → 快捷键。

## 安装

需要 DSH `0.4.0-rc.1` 或更新版本（全文搜索、工作区多目录和辅助模型入口依赖该版本的接口）。

```sh
# npm
dsh plugin --profile web add dsh-kbar

# GitHub
dsh plugin --profile web add "git+https://github.com/adengou/dsh-kbar.git"

# Gitee
dsh plugin --profile web add "git+https://gitee.com/adengou/dsh-kbar.git"
```

DSH 桌面版在 设置 → 插件 里安装。

## 常见问题

- **按 `Ctrl+Shift+P` 没反应**：确认插件已启用；桌面端先按一次 `Ctrl+F5`；再到 设置 → 快捷键 看 `kbar.open` 是否被改键或冲突。
- **侧边栏没有入口**：刷新或重启应用；侧边栏收起时显示为放大镜图标。
- **搜不到插件或技能**：插件和技能目录在面板打开后要一两秒加载；技能按当前工作区返回。
- **和 `Ctrl+K` 重复吗**：会话标题、目录和正文搜索确实和官方重叠（正文用的是同一个会话搜索索引），但面板还能搜模型、工作区、辅助模型、插件、技能、动作和快捷键命令；只想搜会话就直接按 `Ctrl+K`。
- **正文搜索结果怎么来的**：面板在输入停顿后调用 DSH 的会话搜索流，默认不含已归档会话；索引还在构建时页脚显示「索引构建中…」并在面板打开期间自动重试，命中超过一页时结果数显示 `+`。回车只打开会话，不定位到具体消息。
- **工作区多目录**：工作区条目显示它的全部文件夹（内置默认工作区显示为「默认工作区」），会话也能按这些文件夹搜索；技能目录仍按 DSH 自己的规则取当前会话工作目录（工作区主目录），不跨文件夹拼接，避免列出实际调不到的技能。
- **辅助模型按任务设置在哪**：共享默认在 设置 → 模型；每个任务的设置页由声明它的插件提供，面板会跳到对应的内置页或插件详情页。
- **面板能拖动吗**：不能，固定居中。拖动版本有 BUG，已移除。

## 许可

MIT License，版权归 adengou。完整文本见 [LICENSE](LICENSE)。
