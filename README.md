<h1 align="center">Mermaid Beauty</h1>

<p align="center">
  Automatic layout and color for the Mermaid diagrams in your Obsidian notes.
</p>

<p align="center">
  <a href="https://community.obsidian.md/plugins/mermaid-beauty"><img src="https://img.shields.io/badge/Obsidian-1.12.7%2B-7555c9?style=flat-square&amp;logo=obsidian&amp;logoColor=white" width="116" alt="Obsidian 1.12.7+"></a>
  <a href="https://github.com/theChildinus/mermaid-beauty/releases/latest"><img src="https://img.shields.io/github/v/release/theChildinus/mermaid-beauty?style=flat-square&amp;label=Release&amp;color=247c73" width="88" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-416da3?style=flat-square" width="74" alt="MIT License"></a>
</p>

<p align="center">
  <a href="https://community.obsidian.md/plugins/mermaid-beauty"><strong>Install</strong></a> ·
  <a href="docs/images/demo.gif">15s demo</a> ·
  <a href="docs/examples.md">Examples</a> ·
  <a href="README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/preview-dark.png">
    <img src="docs/images/preview-light.png" width="640" alt="A Mermaid flowchart branches into two color-coded paths, SVG for documentation and PNG for slides.">
  </picture>
</p>

Mermaid Beauty renders existing `mermaid` blocks on your device, without editing your notes or uploading diagram text. Colors follow Obsidian’s light or dark theme. Styles and layouts you specify in the source take precedence.

<details>
<summary><strong>Copy the Mermaid source for this diagram</strong></summary>

Paste the entire block into a note. The default **Fresh** palette assigns the branch colors automatically.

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
<summary><strong>Before and after</strong> · Release workflow, Chinese labels, and dark mode</summary>

Each comparison shows native Mermaid 11.13.0 with Dagre on top and Mermaid Beauty with automatic ELK layout and the Fresh palette below. Both use the [same source](docs/examples.md) at the same scale.

**Release workflow** · All 11 nodes and 16 connections are preserved. The three stages run left to right, with the feedback loop below the main path.

[![Release workflow before and after, showing aligned checks, validation, and release stages](docs/images/flowchart-comparison-stacked.png)](docs/images/flowchart-comparison-stacked.png)

**Chinese labels** · Colors separate the three stages, and the revision loop runs below them.

![Chinese document review workflow with long labels and a revision loop](docs/images/chinese-comparison-stacked.png)

**Dark mode** · Follow a failed quality check back through the retry queue.

![Data pipeline with a retry loop, rendered in both dark themes](docs/images/dark-comparison-stacked.png)

</details>

## Install

1. In **Obsidian 1.12.7+**, open **Settings → Community plugins → Browse**.
2. Search for **Mermaid Beauty**, then select **Install** and **Enable**.
3. Open a note with a `mermaid` block in **Reading view**, or move the cursor outside the block in **Live Preview**.

If Obsidian asks to display Mermaid diagrams, allow it only for a vault you trust. You can review this permission under **Settings → Editor → Show Mermaid diagrams in notes**.

<details>
<summary>Install manually from a GitHub release</summary>

1. Download `main.js`, `manifest.json`, and `styles.css` from the [same release](https://github.com/theChildinus/mermaid-beauty/releases/latest).
2. Place all three files in `<vault>/.obsidian/plugins/mermaid-beauty/`.
3. Reload Obsidian and enable **Mermaid Beauty** under **Community plugins**.

</details>

## Customize your diagrams

Open **Settings → Mermaid Beauty**. Set a default appearance for your vault, then override it for individual diagram types.

| Setting | What you can change |
| --- | --- |
| **Colors** | Choose Fresh, Cool, or Natural. You can also use a single hue or customize light and dark colors separately. |
| **Layout** | Adjust text size, line width, corners, and spacing. Turn off **Fit available width** to scroll wide diagrams at their natural size. |
| **Diagram types** | Style flowcharts, sequences, class diagrams, and mind maps individually. Choose **Existing renderer** to opt out for a specific type. |

New installations use coordinated colors. Upgrades preserve your settings. To try the palette shown above, choose **Default appearance → Color style → Coordinated colors**, then **Fresh**.

## Copy and export

Select **Copy and export** in the bottom-left corner of a diagram. You can also search for **Mermaid Beauty** in the command palette and choose a diagram from the current note.

- **SVG** scales cleanly in documentation. Paste it into an Obsidian note to save an SVG attachment and embed it. Keep the plugin enabled between copying and pasting.
- **PNG** captures the current appearance for slides, documents, and chat. If your device blocks image copying, choose **Export as PNG**.

<details>
<summary>Save locations, image quality, and export limits</summary>

- On desktop, choose a filename and folder. The first export starts in your attachment folder. Later exports remember the last folder you used. Select **Show in folder** to locate the file.
- On mobile, exports use the configured attachment folder. On touch screens the button stays visible with a 44-pixel target.
- Both formats preserve the current theme. SVG uses fonts available in the viewer. PNG uses up to 2× resolution, capped at 4,096 pixels per side and 16 million pixels in total.
- Linked images may require a network connection to display. Export works only with embedded images, so embed any linked images first.

</details>

## Troubleshooting

**Still seeing the original diagram?** Run **Mermaid Beauty: Refresh diagrams**. Check **Enhanced rendering** and the renderer for that diagram type. If two plugins replace Mermaid rendering, enable only one at a time.

**Using more than one device?** Install the plugin on each device. The bundled renderer is about **6 MB**, above Obsidian Sync Standard’s 5 MB per-file limit. Testing on physical iOS and Android devices is pending.

Open **Mermaid Beauty: Getting started** from the command palette for a walkthrough, or see the [usage guide](docs/usage.md).

## Feedback

[Report a bug](https://github.com/theChildinus/mermaid-beauty/issues/new?template=bug_report.yml) · [Request a feature](https://github.com/theChildinus/mermaid-beauty/issues/new?template=feature_request.yml) · [Search issues](https://github.com/theChildinus/mermaid-beauty/issues)

For bug reports, include your Obsidian and plugin versions, platform, steps to reproduce, and a minimal public Mermaid example. Keep vault contents, proprietary diagrams, and credentials private.

---

[Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [MIT License](LICENSE) · [Third-party notices](THIRD_PARTY_LICENSES.md)
