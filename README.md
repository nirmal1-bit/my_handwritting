# ✍️ Assignment Maker – Handwriting & ChatGPT-Style AI Response Renderer

A modern, browser-based handwriting assignment generator and ChatGPT-style Markdown + LaTeX rendering system. Paste your text or AI responses, tweak the settings, and preview with full mathematical equations and syntax-highlighted code blocks or download as a realistic handwritten A4 PDF — no server required.

![Vanilla JS](https://img.shields.io/badge/Vanilla-JS-yellow) ![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white) ![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white) ![KaTeX](https://img.shields.io/badge/LaTeX-KaTeX-00d26a) ![Marked](https://img.shields.io/badge/Markdown-Marked.js-blue)

---

## Features

### 1. 💬 ChatGPT-Style Markdown & LaTeX Renderer
- **Unified Pipeline** via `renderAIMessage(content, container, options)`:
  1. Mathematical expressions are pre-protected from Markdown mangling.
  2. Markdown is parsed with **Marked.js** (GFM, breaks, tables, lists, code, blockquotes).
  3. Sanitized with **DOMPurify** to eliminate XSS vulnerabilities.
  4. Mathematical equations are auto-rendered with **KaTeX** ($x^2$, $$\\frac{a}{b}$$, limits, integrals, matrices).
  5. Code blocks are syntax-highlighted with **Highlight.js** and include language badges and copy-to-clipboard buttons.
- **Enable / Disable Toggles**:
  - **Render Markdown**: When toggled off, Markdown syntax (`#`, `**`, lists, tables) is not parsed and remains literal text.
  - **Render LaTeX**: When toggled off, equations (`$...$`, `$$...$$`) are not parsed and remain raw text.
  - When both are off, raw text is safely displayed.
- **Fault-Tolerant Math**: Configured with `throwOnError: false` so invalid or incomplete LaTeX degrades gracefully without crashing.
- **Responsive Tables & Long Math**: Markdown tables and long display equations scroll horizontally without breaking on mobile screens.

### 2. 📝 Realistic Handwriting Generator
- Renders text using the custom MyHandwriting font, with lowercase “i” glyphs in standard Arial.
- Real-time adjustment controls:
  - **Paper & Lighting**: Brightness, Contrast, Scanner Vignette, Paper Color, Textures (*Grain, Parchment, Clean White*), Border Radius.
  - **Humanizer**: Baseline Jitter (0–2.5px) mimicking natural handwriting wobbles.
  - **Pen Types**: Blue Ballpoint, Gel Pen, Fountain Pen, Pencil, and Red Pen.
  - **Margins & Lines**: Custom margin position (50–130px), margin line colors, ruled line colors, and toggles.
- **Live Preview & Presets**: Notebook, Exam Paper, Clean Sheet, Vintage.
- **A4 Multi-page PDF Export** using `html2pdf.js` with 1:1 scale preservation.

---

## Project Structure

```
├── index.html                   Main entry point
├── assets/
│   └── fonts/
│       └── MyHandwriting.ttf        Main handwriting font
│   └── images/
│       └── nepali-bedsheet.png      Camera-scan surface texture
├── css/
│   ├── style.css                Global layout, buttons, toolbar, toasts
│   ├── controls.css             Sidebar, collapsible sections, custom switches
│   ├── page.css                 A4 paper, texture overlays, zoom controls
│   ├── renderer.css             ChatGPT-style message cards, KaTeX & code styling
│   └── responsive.css           Mobile & tablet breakpoints
├── js/
│   ├── renderer.js              Unified Markdown & LaTeX rendering engine (renderAIMessage)
│   ├── app.js                   Application bootstrap
│   ├── controls.js              Control bindings, view switcher, presets
│   ├── generator.js             Handwritten page rendering & zoom logic
│   ├── pdf.js                   1:1 PDF export via html2pdf.js
│   └── utils.js                 Text wrapping, word count, toast notifications
└── README.md
```

---

## Technology Stack

- **Marked.js** (v12.0.2) – Markdown parser supporting GFM, tables, task lists.
- **KaTeX** (v0.16.9) & **KaTeX Auto-render** – Fast mathematical typesetting.
- **Highlight.js** (v11.9.0) – Syntax highlighting across programming languages.
- **DOMPurify** (v3.0.9) – HTML sanitization for XSS prevention.
- **html2pdf.js** (v0.10.1) – Multi-page A4 PDF compilation.
- **Vanilla HTML5, CSS3, JavaScript (ES6+)** – Zero build steps or frameworks.

---

## License

MIT
