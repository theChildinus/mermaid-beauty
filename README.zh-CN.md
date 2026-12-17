<h1 align="center">Mermaid Beauty</h1>

<p align="center">
  让 Obsidian 里的 Mermaid 图更易读。
</p>

<p align="center">
  <a href="https://community.obsidian.md/plugins/mermaid-beauty"><img src="https://img.shields.io/badge/Obsidian-1.12.7%2B-7555c9?style=flat-square&amp;logo=obsidian&amp;logoColor=white" width="116" alt="Obsidian 1.12.7+"></a>
  <a href="https://github.com/theChildinus/mermaid-beauty/releases/latest"><img src="https://img.shields.io/github/v/release/theChildinus/mermaid-beauty?style=flat-square&amp;label=Release&amp;color=247c73" width="88" alt="最新版本"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-416da3?style=flat-square" width="74" alt="MIT 许可证"></a>
</p>

<p align="center">
  <a href="https://community.obsidian.md/plugins/mermaid-beauty"><strong>安装插件</strong></a> ·
  <a href="docs/images/demo.gif">15 秒演示</a> ·
  <a href="docs/examples.md">示例源码</a> ·
  <a href="README.md">English</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/preview-dark.png">
    <img src="docs/images/preview-light.png" width="640" alt="Mermaid 流程图用两种颜色区分导出用途，SVG 用于文档，PNG 用于幻灯片。">
  </picture>
</p>

Mermaid Beauty 为已有的 `mermaid` 代码块自动排版、分组配色，跟随 Obsidian 切换浅色和深色主题。图表在本地渲染，不改写笔记，也不上传源码。你在源码里指定的样式和布局优先。

<details>
<summary><strong>复制上图的 Mermaid 源码</strong></summary>

把下面的完整代码块粘贴到笔记里。使用默认的「清爽」配色，插件就会自动为两个分支上色。

````markdown
```mermaid
flowchart LR
  A[Diagram] --> B{Format?}
  B --> C[SVG] --> D[Documentation]
  B --> E[PNG] --> F[Slides]
```
````

</details>

<details>
<summary><strong>查看美化前后对比</strong> · 发布流程、中文长标签和深色模式</summary>

每组图片使用[同一份源码](docs/examples.md)，按相同比例展示。上图是原生 Mermaid 11.13.0 的 Dagre 布局，下图是 Mermaid Beauty 自动选择的 ELK 布局和「清爽」配色。

**发布流程** · 图中保留了全部 11 个节点和 16 条连线。检查、验证、发布从左到右排列，反馈回路沿主流程下方返回。

[![发布流程美化前后对比，检查、验证、发布三个阶段依次对齐](docs/images/flowchart-comparison-stacked.png)](docs/images/flowchart-comparison-stacked.png)

**中文长标签** · 三种颜色区分准备、评审和归档。需要补充材料时，沿下方连线返回准备阶段。

![带有中文长标签和补充材料回路的评审流程对比](docs/images/chinese-comparison-stacked.png)

**深色模式** · 质量检查失败时，可以沿重试路径找到重新处理数据的步骤。

![深色主题下带重试回路的数据处理流程对比](docs/images/dark-comparison-stacked.png)

</details>

## 安装

1. 打开 Obsidian 的 **设置 → 第三方插件 → 浏览**。需要 **Obsidian 1.12.7** 或更高版本。
2. 搜索 **Mermaid Beauty**，依次点击「安装」和「启用」。
3. 打开含有 `mermaid` 代码块的笔记，切换到**阅读视图**，或在**实时预览**中将光标移出代码块。

Obsidian 1.15 及以上版本会自动显示图表。使用旧版时，请确认信任当前笔记库后，再开启 **设置 → 编辑器 → 在笔记中显示 Mermaid 图表**。

<details>
<summary>从 GitHub 手动安装</summary>

1. 从[同一个 Release](https://github.com/theChildinus/mermaid-beauty/releases/latest) 下载 `main.js`、`manifest.json` 和 `styles.css`。
2. 把三个文件放入笔记库的 `.obsidian/plugins/mermaid-beauty/` 目录。
3. 重新加载 Obsidian，在「第三方插件」中启用 **Mermaid Beauty**。

</details>

## 调整外观

在 **设置 → Mermaid Beauty** 中，可以为整个笔记库设置默认外观，也可以按图类型单独调整。

| 设置项 | 可以做什么 |
| --- | --- |
| **配色** | 选择「清爽」「冷静」「自然」或统一单色，也可以分别自定义浅色和深色主题的颜色。 |
| **布局** | 调整字号、连线粗细、圆角、间距和图表宽度。 |
| **图类型** | 为流程图、时序图、类图、思维导图等分别设置外观。选择「原有渲染器」可保留该类图的原生效果。 |

新安装默认使用协调多色，升级时会保留已有设置。要试用首图的配色，在 **默认外观 → 配色方式** 中选择「协调多色」，再选「清爽」。

## 其他图类型

插件识别 33 种图，除流程图外还包括时序图、类图、ER 图、甘特图、时间线、看板、四象限图、桑基图等。已有代码块会自动应用对应的样式。

- 时序图突出参与者，淡化生命线。类图和 ER 图用字重区分标题和字段，保留关系箭头与基数符号。
- 甘特图用颜色区分普通、已完成、进行中和关键任务。看板用列背景区分阶段。
- 柱线混合图降低柱子的填充不透明度，方便看清交叠的折线。桑基图让渐变色跟随节点，流带宽度仍由数据决定。

[试用时序图、ER 图和柱线混合图](docs/examples.md#diagram-types)

## 阅读宽图

默认的「智能适宽」会在设置的正文字号预计缩至 11px 时停止缩小，超出部分可横向滚动。在「图表宽度」里，选「适应笔记宽度」可以看到整张图，选「原始大小」可以保留原始比例。以前关闭了适宽的图会继续使用原始大小。

点击图表左下角的「放大预览」，用滚轮或 **+**、**−** 缩放，拖动平移，按 **0** 复位。预览复用当前图表，缩放不会改变笔记或导出尺寸。插件优先使用 Obsidian 的 Pele 缩放功能。若图表已显示 Mermaid Zoom 的工具栏，请使用它的全屏按钮。

## 流程图状态配色

给流程图节点加上 `:::success`、`:::danger`、`:::warning` 或 `:::info`，即可使用适配明暗主题的状态色。`style` 和 `classDef` 显式指定的颜色优先。通过 `linkStyle` 设置连线颜色时，两端箭头会跟随连线颜色。[试用状态配色示例](docs/examples.md#status-colors)

## 展开和折叠思维导图

已有的 `mindmap` 代码块会默认全部展开。点击带 **+** 或 **−** 的节点，或用 Tab 选中后按 Enter 或空格键，就能展开或折叠该分支。收起再打开父节点时，子分支会保留各自的展开状态。重新渲染后恢复全部展开，笔记源码不变。

点击左下角的「导图层级」可全部展开、全部折叠，或只显示前几层。根节点算第 1 层。两种适宽模式都会在窄栏自动改用缩进布局。复制和导出只保留当前可见的内容，图片中不显示折叠按钮。如果源码指定了其他 `layout`，插件会沿用该布局，折叠功能仅适用于默认导图布局。[试用城市漫游示例](docs/examples.md#city-walk)

## 复制与导出

点击图表左下角的 **复制与导出**，也可以在命令面板搜索 **Mermaid Beauty**。如果当前笔记里有多张图，执行命令后可以选择其中一张。

- **SVG** 适合需要放大查看的文档。粘贴到 Obsidian 笔记时，插件会把 SVG 保存为附件并嵌入笔记。复制和粘贴期间请保持插件启用。
- **PNG** 适合幻灯片、文档和聊天，能保留当前的文字和配色。设备限制复制图片时，可以选择「导出为 PNG」。

<details>
<summary>保存位置、图片清晰度和导出限制</summary>

- 桌面端可以选择文件名和保存位置。首次导出默认打开附件目录，以后会记住上次成功导出的文件夹。点击「在文件夹中显示」可定位到文件。
- 移动端会保存到配置的附件目录。触屏设备上的导出按钮常显，点击区域为 44 像素。
- 两种格式都保留当前主题。SVG 使用查看设备上可用的字体。PNG 最高按 2 倍分辨率导出，单边最多 4,096 像素，总像素最多 1,600 万。
- 外链图片可能需要联网才能显示。导出仅支持嵌入式图片，请先将外链图片嵌入图中。

</details>

## 常见问题

**旧图看起来没变化？** 在命令面板执行「Mermaid Beauty：刷新图表」，检查「启用美化渲染」开关和该图类型的渲染方式。如果有多个插件接管 Mermaid 渲染，请只启用其中一个。

**在多台设备上使用？** 请在每台设备上单独安装插件。内置渲染器约 **6 MB**，超过 Obsidian Sync Standard 的 5 MB 单文件限制。iOS 和 Android 的兼容性仍待真机验证。

在命令面板打开「Mermaid Beauty：使用指南」可查看操作说明。更多跨设备设置和排查方法见[使用指南](docs/usage.md#中文说明)。

## 反馈

[报告问题](https://github.com/theChildinus/mermaid-beauty/issues/new?template=bug_report.yml) · [提出建议](https://github.com/theChildinus/mermaid-beauty/issues/new?template=feature_request.yml) · [搜索已有反馈](https://github.com/theChildinus/mermaid-beauty/issues)

报告问题时，请附上 Obsidian 和插件版本、操作系统、复现步骤，以及能复现问题的最小公开 Mermaid 示例。请勿提交笔记库内容、内部图表或凭据。

---

[更新日志](CHANGELOG.md) · [参与贡献](CONTRIBUTING.md) · [MIT 许可证](LICENSE) · [第三方许可声明](THIRD_PARTY_LICENSES.md)
