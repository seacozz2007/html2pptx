# html2pptx

将 HTML 幻灯片转换为**原生可编辑** PPTX 文件。

通过 Playwright 在真实浏览器中渲染 HTML，提取每个 DOM 元素的精确位置和样式，再用 PptxGenJS 在 PPTX 中创建对应的原生元素（文本框、形状、图片等）。

与 HTML→PDF→PPTX 的"截图式"方案不同，生成的 PPT 中文字可编辑、元素可选中移动。

## 安装

### 全局安装（推荐）

```bash
npm install -g .
```

安装后会自动下载 Playwright Chromium 浏览器。如果自动下载失败，手动执行：

```bash
npx playwright install chromium
```

### 本地安装

```bash
npm install
npx playwright install chromium
```

## 使用

### 全局命令

```bash
# 基本用法：指定 HTML 目录和输出文件
html2pptx --html_dir ./slides --output presentation.pptx

# 指定布局比例
html2pptx --html_dir ./slides --output presentation.pptx --layout 16:9

# 设置作者和标题
html2pptx --html_dir ./slides --output presentation.pptx --author "张三" --title "季度报告"
```

### 本地运行

```bash
# 通过 npm script
npm run convert -- --html_dir ../slides --output ../output.pptx

# 或直接 node
node convert.js --html_dir ./slides --output output.pptx
```

## 参数说明

| 参数 | 默认值 | 说明 |
|------|--------|------|
| `--html_dir` | `../slides` | HTML 幻灯片所在目录 |
| `--output` | `presentation.pptx` | 输出 PPTX 文件路径 |
| `--layout` | `auto` | 布局比例：`auto`（从 HTML 尺寸自动推断）、`16:9`、`4:3` |
| `--author` | `html2pptx` | PPT 作者信息 |
| `--title` | `Presentation` | PPT 标题信息 |

## HTML 幻灯片要求

每个 HTML 文件代表一页幻灯片，需满足：

- `<body>` 设置固定宽高（如 `width: 1280px; height: 720px`）
- 文件按文件名排序即为幻灯片顺序（如 `slide_01.html`, `slide_02.html`...）
- 支持内联样式和 `<style>` 标签

### 支持的元素类型

- 文本：`<p>`, `<h1>`-`<h6>`, `<span>` 及内联格式（加粗、斜体、颜色等）
- 列表：`<ul>`, `<ol>` 自动转为 PPTX 项目符号列表
- 容器：`<div>` 带背景色/边框 → PPTX 形状
- 图片：`<img>` → PPTX 图片
- CSS 渐变/阴影：自动截图为 PNG 嵌入

## 技术原理

```
HTML 文件
    ↓ Playwright 打开
浏览器渲染 DOM
    ↓ page.evaluate() 遍历所有元素
提取位置 (x,y,w,h) + 样式 (字体/颜色/粗体...)
    ↓ CSS 渐变等不支持的样式 → 截图为 PNG
PptxGenJS 创建原生 PPTX 元素
    ↓
可编辑的 .pptx 文件
```

## 依赖

- [Playwright](https://playwright.dev/) — 浏览器自动化，用于渲染 HTML 和提取 DOM
- [PptxGenJS](https://github.com/gitbrent/PptxGenJS) — JavaScript 生成 PPTX
- [fast-glob](https://github.com/mrmlnc/fast-glob) — 文件匹配
- [minimist](https://github.com/minimistjs/minimist) — CLI 参数解析

## 作为模块使用

```javascript
const pptxgen = require('pptxgenjs');
const html2pptx = require('./html2pptx');

async function convert() {
  const pptx = new pptxgen();
  await html2pptx('slide_01.html', pptx);
  await html2pptx('slide_02.html', pptx);
  await pptx.writeFile({ fileName: 'output.pptx' });
}
```

## License

MIT
