// ── renderer.js – Unified Markdown and LaTeX Rendering Pipeline (ChatGPT-Style) ──

/**
 * Pre-protects mathematical expressions from being mangled by Marked.js
 * (e.g. underscores becoming <em>, asterisks becoming <strong>, or math inside tables).
 * Code blocks and inline code are protected so math delimiters inside code are never touched.
 */
function protectMath(text) {
    const mathStore = [];
    const codeStore = [];

    // 1. Stash fenced code blocks and inline code first
    let processed = text.replace(/((```[\s\S]*?```)|(`[^`\n\r]+`))/g, (match) => {
        const id = 'CODEPLACEHOLDER' + codeStore.length + 'Z';
        codeStore.push(match);
        return id;
    });

    // 2. Stash display / block math: $$...$$ or \[...\]
    processed = processed.replace(/(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\])/g, (match) => {
        const id = 'MATHBLOCKPLACEHOLDER' + mathStore.length + 'Z';
        mathStore.push(match);
        return '\n\n' + id + '\n\n';
    });

    // 3. Stash inline math: $...$ or \(...\)
    // Non-whitespace after opening $ and non-whitespace before closing $ (prevents matching currency like $5 or $10)
    processed = processed.replace(/(^|[^\\])(?:\$([^\s\$\n\r](?:[^\$\n\r]*?[^\s\$\n\r])?)\$|\\\((.+?)\\\))/g, (match, prefix, math1, math2) => {
        const mathContent = math1 !== undefined ? ('$' + math1 + '$') : ('\\(' + math2 + '\\)');
        const id = 'MATHINLINEPLACEHOLDER' + mathStore.length + 'Z';
        mathStore.push(mathContent);
        return prefix + id;
    });

    // 4. Restore code blocks so Marked parses them normally as code
    processed = processed.replace(/CODEPLACEHOLDER(\d+)Z/g, (_, idx) => codeStore[parseInt(idx)] || '');

    return { processed, mathStore };
}

/**
 * Restores math placeholders back into the parsed HTML before KaTeX processing
 */
function restoreMath(html, mathStore) {
    return html.replace(/MATH(?:BLOCK|INLINE)PLACEHOLDER(\d+)Z/g, (_, idx) => {
        return mathStore[parseInt(idx)] || '';
    });
}

/**
 * Escapes raw HTML text safely
 */
function escapeHtml(string) {
    return String(string)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

/**
 * Unified Markdown and LaTeX rendering system
 * 
 * Pipeline:
 * 1. Receive raw AI-generated response.
 * 2. If Markdown enabled: parse Markdown using Marked.js (with math protected).
 * 3. Sanitize HTML using DOMPurify.
 * 4. Insert sanitized HTML into message container.
 * 5. Run KaTeX auto-render on the inserted container (if LaTeX enabled).
 * 6. Apply Highlight.js to code blocks with copy buttons.
 * 
 * @param {string} content - Raw AI-generated message string (or streaming chunk)
 * @param {HTMLElement} container - DOM element where the rendered message will be placed
 * @param {Object} [options] - Configuration options
 * @param {boolean} [options.enableMarkdown=true] - Whether to parse Markdown formatting
 * @param {boolean} [options.enableLatex=true] - Whether to parse LaTeX equations with KaTeX
 * @param {boolean} [options.isStreaming=false] - Whether content is currently streaming
 * @param {boolean} [options.addCopyButtons=true] - Whether to add copy buttons to code blocks
 */
function renderAIMessage(content, container, options = {}) {
    if (!container) return;

    // Check option flags (defaults to true if not specified)
    const enableMarkdown = options.enableMarkdown !== undefined ? options.enableMarkdown : true;
    const enableLatex = options.enableLatex !== undefined ? options.enableLatex : true;
    const isStreaming = options.isStreaming || false;
    const addCopyButtons = options.addCopyButtons !== undefined ? options.addCopyButtons : true;

    if (!content || !content.trim()) {
        container.innerHTML = `
            <div class="empty-preview">
                <div class="empty-icon">💬</div>
                <p>Paste AI-generated content or click <strong>Load AI Math Sample</strong> to preview ChatGPT-style Markdown & LaTeX rendering.</p>
            </div>
        `;
        return;
    }

    let finalHtml = '';

    // ── CASE 1: Both Markdown & LaTeX Disabled ──
    if (!enableMarkdown && !enableLatex) {
        container.innerHTML = `<div class="chatgpt-message raw-rendered-text">${escapeHtml(content)}</div>`;
        return;
    }

    // ── CASE 2: Markdown Enabled ──
    if (enableMarkdown) {
        let textToParse = content;
        let mathStore = [];

        // If LaTeX is also enabled, protect math from Marked mangling
        if (enableLatex) {
            const protectedData = protectMath(content);
            textToParse = protectedData.processed;
            mathStore = protectedData.mathStore;
        }

        // Configure Marked
        if (typeof marked !== 'undefined') {
            marked.setOptions({
                gfm: true,
                breaks: true,
                mangle: false,
                headerIds: false
            });
            try {
                finalHtml = marked.parse(textToParse);
            } catch (err) {
                console.error('Marked parsing error:', err);
                finalHtml = `<p>${escapeHtml(textToParse)}</p>`;
            }
        } else {
            finalHtml = `<p>${escapeHtml(textToParse)}</p>`;
        }

        // Restore math placeholders if LaTeX is enabled
        if (enableLatex && mathStore.length > 0) {
            finalHtml = restoreMath(finalHtml, mathStore);
        }

        // Sanitize with DOMPurify
        if (typeof DOMPurify !== 'undefined') {
            finalHtml = DOMPurify.sanitize(finalHtml, {
                USE_PROFILES: { html: true },
                ADD_ATTR: ['target', 'rel', 'class', 'style', 'id', 'data-code', 'type', 'checked'],
                ADD_TAGS: ['span', 'div', 'input', 'hr']
            });
        }

        // Insert into container
        container.innerHTML = `<div class="chatgpt-message">${finalHtml}</div>`;

        // Wrap tables in responsive horizontal scroll wrapper
        container.querySelectorAll('.chatgpt-message table').forEach(table => {
            if (!table.parentElement.classList.contains('table-responsive')) {
                const wrapper = document.createElement('div');
                wrapper.className = 'table-responsive';
                table.parentNode.insertBefore(wrapper, table);
                wrapper.appendChild(table);
            }
        });

        // Enhance code blocks: language badge, syntax highlighting, and copy button
        container.querySelectorAll('.chatgpt-message pre code').forEach(codeBlock => {
            const pre = codeBlock.parentElement;
            if (pre && !pre.parentElement.classList.contains('code-block-wrapper')) {
                // Detect language from class (e.g., class="language-python")
                let lang = 'code';
                const langMatch = codeBlock.className.match(/language-(\w+)/);
                if (langMatch) lang = langMatch[1];

                // Apply Highlight.js syntax highlighting
                if (typeof hljs !== 'undefined') {
                    try {
                        hljs.highlightElement(codeBlock);
                    } catch (e) {
                        // ignore syntax highlighting error
                    }
                }

                // Build code block wrapper
                const wrapper = document.createElement('div');
                wrapper.className = 'code-block-wrapper';

                const header = document.createElement('div');
                header.className = 'code-block-header';

                const langLabel = document.createElement('span');
                langLabel.className = 'code-lang-label';
                langLabel.textContent = lang;
                header.appendChild(langLabel);

                if (addCopyButtons) {
                    const copyBtn = document.createElement('button');
                    copyBtn.className = 'copy-code-btn';
                    copyBtn.type = 'button';
                    copyBtn.innerHTML = `📋 Copy code`;
                    copyBtn.addEventListener('click', () => {
                        const rawCode = codeBlock.textContent;
                        navigator.clipboard.writeText(rawCode).then(() => {
                            copyBtn.innerHTML = `✓ Copied!`;
                            copyBtn.classList.add('copied');
                            setTimeout(() => {
                                copyBtn.innerHTML = `📋 Copy code`;
                                copyBtn.classList.remove('copied');
                            }, 2000);
                        }).catch(() => {
                            showToast('Failed to copy', 'error');
                        });
                    });
                    header.appendChild(copyBtn);
                }

                pre.parentNode.insertBefore(wrapper, pre);
                wrapper.appendChild(header);
                wrapper.appendChild(pre);
            }
        });
    }

    // ── CASE 3: Markdown Disabled, LaTeX Enabled ──
    if (!enableMarkdown && enableLatex) {
        // Plain text with line breaks, preserving math for KaTeX
        const safeText = escapeHtml(content);
        const formatted = safeText.replace(/\n/g, '<br>');
        container.innerHTML = `<div class="chatgpt-message raw-rendered-text">${formatted}</div>`;
    }

    // ── RUN KATEX AUTO-RENDER (If LaTeX is Enabled) ──
    if (enableLatex && typeof renderMathInElement !== 'undefined') {
        try {
            renderMathInElement(container, {
                delimiters: [
                    { left: '$$', right: '$$', display: true },
                    { left: '\\[', right: '\\]', display: true },
                    { left: '$', right: '$', display: false },
                    { left: '\\(', right: '\\)', display: false },
                    { left: '\\begin{equation}', right: '\\end{equation}', display: true },
                    { left: '\\begin{align}', right: '\\end{align}', display: true },
                    { left: '\\begin{alignat}', right: '\\end{alignat}', display: true },
                    { left: '\\begin{gather}', right: '\\end{gather}', display: true },
                    { left: '\\begin{CD}', right: '\\end{CD}', display: true }
                ],
                throwOnError: false,
                errorCallback: (msg, err) => {
                    // Graceful handling of invalid or incomplete LaTeX
                    console.warn('KaTeX parsing note (handled gracefully):', msg);
                },
                ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code'],
                ignoredClasses: ['no-math']
            });
        } catch (katexErr) {
            console.error('KaTeX auto-render error:', katexErr);
        }
    }
}

// ── Educational Sample containing all test cases ──
const AI_MATH_SAMPLE = `# Optimization Algorithms in Deep Learning

Artificial Intelligence optimization relies heavily on finding the parameter vector $\\theta^* \\in \\mathbb{R}^d$ that minimizes an empirical loss function $\\mathcal{L}(\\theta)$. Let's explore the mathematical foundations and computational implementations.

---

## 1. Gradient Descent and Newton-Raphson

When optimizing a differentiable function $f: \\mathbb{R}^n \\to \\mathbb{R}$, **first-order methods** utilize the gradient $\\nabla f(x)$, while **second-order methods** incorporate the Hessian curvature matrix $H = \\nabla^2 f(x) \\in \\mathbb{R}^{n \\times n}$.

### Mathematical Formulation

The standard first-order Gradient Descent update rule with learning rate $\\eta > 0$ is:
$$x_{k+1} = x_k - \\eta \\nabla f(x_k)$$

For second-order optimization, **Newton's method** approximates the function locally using a quadratic Taylor expansion:
$$x_{k+1} = x_k - [H f(x_k)]^{-1} \\nabla f(x_k)$$

Where the symmetric Hessian matrix of second partial derivatives is defined as:
$$\\begin{bmatrix} \\frac{\\partial^2 f}{\\partial x_1^2} & \\frac{\\partial^2 f}{\\partial x_1 \\partial x_2} \\\\ \\frac{\\partial^2 f}{\\partial x_2 \\partial x_1} & \\frac{\\partial^2 f}{\\partial x_2^2} \\end{bmatrix}$$

---

## 2. Comparison of Optimization Methods

The following table summarizes convergence behavior where mathematical equations describe the asymptotic error bounds:

| Optimizer | Update Equation | Convergence Rate | Step Complexity | Memory Requirement |
| :--- | :--- | :--- | :--- | :--- |
| **Vanilla SGD** | $\\theta_{t+1} = \\theta_t - \\eta g_t$ | $\\mathcal{O}(1/\\sqrt{T})$ | $\\mathcal{O}(d)$ | $\\mathcal{O}(d)$ |
| **Momentum** | $v_{t+1} = \\gamma v_t + \\eta g_t$ | $\\mathcal{O}(1/T)$ | $\\mathcal{O}(d)$ | $2 \\times \\mathcal{O}(d)$ |
| **Newton-Raphson** | $\\theta_{t+1} = \\theta_t - H^{-1} g_t$ | $\\mathcal{O}(e^{-2^t})$ (Quadratic) | $\\mathcal{O}(d^3)$ | $\\mathcal{O}(d^2)$ |
| **Adam** | $\\theta_{t+1} = \\theta_t - \\frac{\\eta}{\\sqrt{\\hat{v}_t} + \\epsilon} \\hat{m}_t$ | Empirical Superlinear | $\\mathcal{O}(d)$ | $3 \\times \\mathcal{O}(d)$ |

---

## 3. Regularization & Complex Long Equations

In high-dimensional empirical risk minimization, we balance empirical loss with $L_1$ and $L_2$ regularization penalties (Elastic Net). Here is the complete objective function:

$$\\mathcal{L}_{reg}(\\theta) = \\frac{1}{N} \\sum_{i=1}^{N} \\left( y_i - \\sigma\\left( \\sum_{j=1}^{d} w_j x_{ij} + b \\right) \\right)^2 + \\frac{\\lambda_1}{2} \\sum_{j=1}^{d} w_j^2 + \\lambda_2 \\sum_{j=1}^{d} |w_j| + \\int_{0}^{1} \\sqrt{1 + \\left(\\frac{d\\phi}{dt}\\right)^2} dt$$

Notice how fractions like $\\frac{a}{b}$ and roots like $\\sqrt{x^2 + y^2}$ alongside integrals $\\int_{-\\infty}^{\\infty} e^{-x^2} dx = \\sqrt{\\pi}$ and limits $\\lim_{n \\to \\infty} \\left(1 + \\frac{1}{n}\\right)^n = e$ integrate seamlessly with surrounding text.

---

## 4. Key Takeaways & Taxonomy

- **Optimization Hierarchy:**
  - First-Order Methods
    - Batch Gradient Descent
    - Stochastic Mini-batch SGD
      - Momentum ($\\beta_1 = 0.9$)
      - Nesterov Accelerated Gradient (NAG)
  - Adaptive Learning Rate
    - AdaGrad ($\\sum g_\\tau^2$)
    - RMSProp ($\\beta_2 = 0.999$)
    - Adam & AdamW (weight decay decoupled)
  - Second-Order Methods
    - Exact Newton method ($H^{-1}$)
    - Quasi-Newton (BFGS and L-BFGS)

> **Key Theoretical Insight:**
> *"In non-convex neural network loss landscapes, saddle points with zero gradient ($\\nabla f = 0$) but negative eigenvalues in the Hessian are exponentially more prevalent than true local minima."*

---

## 5. Implementation in Code

### Python Implementation (PyTorch Custom Optimizer)

\`\`\`python
import torch

class CustomAdamOptimizer:
    def __init__(self, params, lr=1e-3, betas=(0.9, 0.999), eps=1e-8):
        self.params = list(params)
        self.lr = lr
        self.beta1, self.beta2 = betas
        self.eps = eps
        self.m = [torch.zeros_like(p) for p in self.params]
        self.v = [torch.zeros_like(p) for p in self.params]
        self.t = 0

    def step(self):
        self.t += 1
        for p, m, v in zip(self.params, self.m, self.v):
            if p.grad is None:
                continue
            g = p.grad.data
            # Momentum update: m_t = beta1 * m_{t-1} + (1 - beta1) * g
            m.mul_(self.beta1).add_(g, alpha=1 - self.beta1)
            # Variance update: v_t = beta2 * v_{t-1} + (1 - beta2) * g^2
            v.mul_(self.beta2).addcmul_(g, g, value=1 - self.beta2)
            # Bias correction
            m_hat = m / (1 - self.beta1 ** self.t)
            v_hat = v / (1 - self.beta2 ** self.t)
            # Parameter update
            p.data.addcdiv_(m_hat, torch.sqrt(v_hat) + self.eps, value=-self.lr)
\`\`\`

### JavaScript Implementation (Client-side SGD)

\`\`\`javascript
// Numerical Gradient Descent in JavaScript
function gradientDescent(fPrime, initialX, learningRate = 0.05, iterations = 100) {
    let x = initialX;
    const history = [];

    for (let step = 0; step < iterations; step++) {
        const grad = fPrime(x);
        x = x - learningRate * grad;
        history.push({ step, x: Number(x.toFixed(6)), grad: Number(grad.toFixed(6)) });
        
        if (Math.abs(grad) < 1e-7) {
            console.log(\`Converged at step \${step} with x = \${x}\`);
            break;
        }
    }
    return { optimalX: x, history };
}

// Example: minimize f(x) = x^2 - 4x + 4 => f'(x) = 2x - 4
const result = gradientDescent(x => 2 * x - 4, 10.0);
console.log("Found minimum:", result.optimalX);
\`\`\`

---

## 6. Fault Tolerance & LaTeX Error Handling

Here are intentionally malformed expressions tested for graceful degradation without crashing:
- Incomplete root: $\\sqrt{2x + 1$
- Unknown macro: $\\alpha + \\beta + \\unknownMacro{xyz}$
- Incomplete fraction: $\\frac{numerator}$
`;

// Expose globally
window.renderAIMessage = renderAIMessage;
window.AI_MATH_SAMPLE = AI_MATH_SAMPLE;
