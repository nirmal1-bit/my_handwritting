// ── generator.js – Page generation logic ──

let currentZoom = 1.0;

function getTextCharacters(text) {
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
        return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)]
            .map(part => part.segment);
    }
    return Array.from(text);
}

function seededVariation(seed) {
    const value = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return (value - Math.floor(value)) * 2 - 1;
}

function setPreviewZoom(zoom) {
    currentZoom = Math.max(0.3, Math.min(2.0, zoom));
    applyZoomToPages();
    const zoomLabel = document.getElementById('zoomLabel');
    if (zoomLabel) {
        zoomLabel.textContent = `${Math.round(currentZoom * 100)}%`;
    }
}

function zoomIn() {
    setPreviewZoom(currentZoom + 0.1);
}

function zoomOut() {
    setPreviewZoom(currentZoom - 0.1);
}

function zoomFit() {
    const previewPanel = document.querySelector('.preview-panel');
    if (!previewPanel) return;
    const availableWidth = previewPanel.clientWidth - 48; // padding
    const scale = Math.min(1.0, availableWidth / getPaperDimensions().width);
    setPreviewZoom(Math.max(0.4, Math.round(scale * 100) / 100));
}

function applyZoomToPages() {
    const paper = getPaperDimensions();
    document.querySelectorAll('.page-scaler').forEach(scaler => {
        scaler.style.width = `${paper.width * currentZoom}px`;
        scaler.style.height = `${paper.height * currentZoom}px`;
        const page = scaler.querySelector('.page');
        if (page) {
            page.style.transform = `scale(${currentZoom})`;
        }
    });
}

async function generateAssignment() {
    const sourceText = document.getElementById('contentInput').value;
    if (!sourceText.trim()) {
        showToast('Please paste some content first!', 'error');
        return;
    }

    const s = getSettings();
    if (document.fonts && document.fonts.load) {
        await document.fonts.load(`${s.fontSize}px MyHandwriting`);
    }
    const assignmentSeed = Math.floor(Math.random() * 2147483647);
    const text = s.enableMarkdown ? markdownToHandwritingText(sourceText) : sourceText;
    const paper = getPaperDimensions();
    const container = document.getElementById('pagesContainer');
    container.innerHTML = '';

    // Remove empty preview message
    const emptyMsg = document.querySelector('.empty-preview');
    if (emptyMsg) emptyMsg.remove();

    // Reserve room for the maximum line-level and per-word spacing increases.
    const maxLineWordSpacing = Math.max(0, s.wordSpacing + s.fontSize * (s.wordSpacingVariation / 100) / 500);
    const maxWordGapIncrease = s.fontSize * (s.wordSpacingVariation / 100) / 400;
    const wrapWordSpacing = maxLineWordSpacing + maxWordGapIncrease;
    const lines = wrapText(text, s.fontSize, wrapWordSpacing, s.letterSpacing, s.leftMargin, s.rightMargin, s.edgeVariation);

    // Usable height
    const usableHeight = paper.height - s.topMargin - BOTTOM_MARGIN;

    const titleText = s.titleText.trim();
    const titleLines = titleText ? 2 : 0;

    const linesPerPage = Math.floor(usableHeight / s.lineSpacing);
    const firstPageLines = Math.max(1, linesPerPage - titleLines);

    // Split lines into chunks
    const pageChunks = [];
    let offset = 0;

    const firstChunk = lines.slice(0, firstPageLines);
    pageChunks.push(firstChunk);
    offset = firstPageLines;

    while (offset < lines.length) {
        pageChunks.push(lines.slice(offset, offset + linesPerPage));
        offset += linesPerPage;
    }

    if (pageChunks.length === 0) pageChunks.push([]);

    pageChunks.forEach((chunk, pageIdx) => {
        const scaler = document.createElement('div');
        scaler.className = 'page-scaler';
        scaler.style.width = `${paper.width * currentZoom}px`;
        scaler.style.height = `${paper.height * currentZoom}px`;

        const page = createPage(chunk, pageIdx + 1, pageChunks.length, s, pageIdx === 0, assignmentSeed);
        page.style.transform = `scale(${currentZoom})`;

        scaler.appendChild(page);
        container.appendChild(scaler);
    });

    document.getElementById('downloadBtn').disabled = false;
    showToast(`Generated ${pageChunks.length} page${pageChunks.length > 1 ? 's' : ''}`, 'success');

    if (typeof renderCurrentChatgptView === 'function') {
        renderCurrentChatgptView();
    }
}

function createPage(textLines, pageNum, totalPages, s, isFirstPage, assignmentSeed = 1) {
    const page = document.createElement('div');
    page.className = 'page';
    const paper = getPaperDimensions();
    page.style.width = `${paper.width}px`;
    page.style.height = `${paper.height}px`;
    page.style.setProperty('--scan-paper-color', s.paperColor);

    const paperSheet = document.createElement('div');
    paperSheet.className = 'paper-sheet';
    paperSheet.style.width = `${paper.width}px`;
    paperSheet.style.height = `${paper.height}px`;
    paperSheet.style.backgroundColor = s.paperColor;
    paperSheet.style.borderRadius = s.pageBorderRadius + 'px';
    paperSheet.style.filter = `brightness(${s.brightness}) contrast(${s.contrast})`;
    const sheetScale = 1 - (s.scanStrength || 0) / 100 * 0.35;
    const sheetShift = (s.scanStrength || 0) / 100 * paper.width * 0.09;
    paperSheet.style.transform = `translateX(${sheetShift}px) scale(${sheetScale}) rotate(${seededVariation(assignmentSeed + pageNum * 7919) * (s.scanStrength || 0) / 100 * 0.8}deg)`;

    // Paper color
    // Paper texture
    paperSheet.classList.remove('texture-grain', 'texture-parchment', 'texture-clean');
    if (s.paperTexture === 'grain') paperSheet.classList.add('texture-grain');
    else if (s.paperTexture === 'parchment') paperSheet.classList.add('texture-parchment');
    else if (s.paperTexture === 'clean') paperSheet.classList.add('texture-clean');

    // Border radius
    // Paper sheet gets a natural edge shadow against the tabletop.
    paperSheet.style.boxShadow = '0 8px 22px rgba(20, 18, 14, 0.38)';

    // Paper vignette / realistic scan shadow
    const vignette = document.createElement('div');
    vignette.className = 'page-vignette';
    vignette.style.background = 'radial-gradient(ellipse at 50% 50%, transparent 60%, rgba(0, 0, 0, 0.4) 100%)';
    vignette.style.opacity = s.vignette;
    paperSheet.appendChild(vignette);

    const scanOverlay = document.createElement('div');
    scanOverlay.className = 'scan-overlay';
    scanOverlay.style.opacity = (s.scanStrength || 0) / 100;
    paperSheet.appendChild(scanOverlay);

    // Left margin lines
    const leftMargin = s.leftMargin || 88;
    const ml1Pos = leftMargin - 18;
    const ml2Pos = leftMargin - 14;

    const ml1 = document.createElement('div');
    ml1.className = 'margin-line-1';
    ml1.style.left = `${ml1Pos}px`;
    ml1.style.background = hexToRgba(s.marginLineColor, 0.45);
    ml1.style.display = s.showMarginLines ? 'block' : 'none';
    paperSheet.appendChild(ml1);

    const ml2 = document.createElement('div');
    ml2.className = 'margin-line-2';
    ml2.style.left = `${ml2Pos}px`;
    ml2.style.background = hexToRgba(s.marginLineColor, 0.25);
    ml2.style.display = s.showMarginLines ? 'block' : 'none';
    paperSheet.appendChild(ml2);

    // Top red line
    const topLine = document.createElement('div');
    topLine.className = 'page-top-line';
    topLine.style.top = `${s.topMargin - s.lineSpacing}px`;
    topLine.style.background = hexToRgba(s.marginLineColor, 0.45);
    topLine.style.display = s.showMarginLines ? 'block' : 'none';
    paperSheet.appendChild(topLine);

    // Header
    if (s.headerStyle !== 'none') {
        const header = document.createElement('div');
        header.className = 'page-header';
        const dateStr = s.dateText && s.dateText.trim() ? s.dateText.trim() : '___/___/___';
        if (s.headerStyle === 'datepage') {
            header.innerHTML = `DATE : ${dateStr}<br>PAGE : ${pageNum}`;
        } else if (s.headerStyle === 'dateonly') {
            header.innerHTML = `DATE : ${dateStr}`;
        }
        paperSheet.appendChild(header);
    }

    // Ruled lines
    const linesContainer = document.createElement('div');
    linesContainer.className = 'lines-container';
    linesContainer.style.display = s.showRuledLines ? 'block' : 'none';
    const usableHeight = getPaperDimensions().height - s.topMargin - BOTTOM_MARGIN;
    const totalLines = Math.floor(usableHeight / s.lineSpacing);
    for (let i = 0; i <= totalLines; i++) {
        const line = document.createElement('div');
        line.className = 'ruled-line';
        line.style.top = (s.topMargin + i * s.lineSpacing) + 'px';
        line.style.background = hexToRgba(s.lineColor, 0.35);
        linesContainer.appendChild(line);
    }
    paperSheet.appendChild(linesContainer);

    // Title on first page
    const titleText = s.titleText.trim();
    let titleOffset = 0;
    if (isFirstPage && titleText) {
        const titleFontSize = Math.round(s.fontSize * 1.4);
        const titleEl = document.createElement('div');
        titleEl.className = 'page-title';
        getTextCharacters(titleText).forEach(character => {
            if (character === 'i') {
                const charEl = document.createElement('span');
                charEl.className = 'handwriting-i-only';
                charEl.textContent = character;
                titleEl.appendChild(charEl);
            } else {
                titleEl.appendChild(document.createTextNode(character));
            }
        });
        titleEl.style.left = `${leftMargin}px`;
        titleEl.style.fontSize = titleFontSize + 'px';
        titleEl.style.color = s.inkColor;
        titleEl.style.opacity = s.inkOpacity;
        titleEl.style.letterSpacing = s.letterSpacing + 'px';

        const titleTop = s.topMargin - s.lineSpacing - titleFontSize - 2;
        titleEl.style.top = `${Math.max(0, titleTop)}px`;

        if (s.textTilt !== 0) {
            titleEl.style.transform = `skewX(${s.textTilt}deg)`;
        }

        paperSheet.appendChild(titleEl);
        titleOffset = 2;
    }

    // Text content
    const content = document.createElement('div');
    content.className = 'page-content';
    content.style.left = `${leftMargin}px`;
    content.style.right = `${s.rightMargin}px`;

    let lineSpacingDrift = 0;
    textLines.forEach((text, i) => {
        const lineEl = document.createElement('div');
        lineEl.className = 'text-line';
        lineEl.style.fontSize = s.fontSize + 'px';
        lineEl.style.color = s.inkColor;
        lineEl.style.opacity = s.inkOpacity;
        const lineSeed = assignmentSeed + pageNum * 32452843 + i * 49999;
        const wordSpacingVariation = Math.max(0, s.wordSpacingVariation || 0);
        const lineWordOffset = seededVariation(lineSeed + 1) * wordSpacingVariation / 500 * s.fontSize;
        const lineWordSpacing = Math.max(0, s.wordSpacing + lineWordOffset);
        lineEl.style.wordSpacing = lineWordSpacing + 'px';
        lineEl.style.letterSpacing = s.letterSpacing + 'px';

        const variation = Math.max(0, s.characterVariation || 0);
        const characters = getTextCharacters(text);
        if (variation > 0 || wordSpacingVariation > 0) {
            const variationSeed = lineSeed + 9176;
            characters.forEach((character, charIdx) => {
                const seed = variationSeed + charIdx * 7919;
                const charEl = document.createElement('span');
                charEl.className = character === 'i'
                    ? 'handwriting-char handwriting-alt-i'
                    : 'handwriting-char';
                charEl.textContent = character;

                if (variation > 0) {
                    const scaleY = 1 + seededVariation(seed) * variation / 1000;
                    const rotation = seededVariation(seed + 1) * variation / 20;
                    const verticalShift = seededVariation(seed + 2) * variation / 500 * s.fontSize;
                    charEl.style.transform = `translateY(${verticalShift}px) rotate(${rotation}deg) scaleY(${scaleY})`;
                }
                const pressure = Math.max(0, s.pressureVariation || 0);
                if (pressure > 0) {
                    const strokeWidth = Math.max(0, (seededVariation(seed + 4) + 1) / 2 * pressure / 100 * 0.7);
                    charEl.style.webkitTextStroke = `${strokeWidth}px ${s.inkColor}`;
                }
                const inkVariation = Math.max(0, s.inkVariation || 0);
                if (inkVariation > 0) {
                    const opacityShift = seededVariation(seed + 5) * inkVariation / 100 * 0.25;
                    charEl.style.opacity = Math.max(0.55, Math.min(1, 1 + opacityShift));
                }
                if (character === ' ' && wordSpacingVariation > 0) {
                    const gapShift = (seededVariation(seed + 3) + 1) / 2 * wordSpacingVariation / 400 * s.fontSize;
                    charEl.style.marginRight = `${gapShift}px`;
                }
                lineEl.appendChild(charEl);
            });
        } else if (text.includes('i')) {
            characters.forEach(character => {
                if (character === 'i') {
                    const charEl = document.createElement('span');
                    charEl.className = 'handwriting-i-only';
                    charEl.textContent = character;
                    lineEl.appendChild(charEl);
                } else {
                    lineEl.appendChild(document.createTextNode(character));
                }
            });
        } else {
            lineEl.textContent = text;
        }

        // Vary each line's inset on both sides while keeping text within the page.
        const seed = (lineSeed + 104729) % 65521;
        const leftInset = s.edgeVariation ? (seed % 1000) / 1000 * s.edgeVariation : 0;
        const rightInset = s.edgeVariation ? ((seed * 37) % 1000) / 1000 * s.edgeVariation : 0;
        lineEl.style.left = `${leftInset}px`;
        lineEl.style.right = `${rightInset}px`;

        // Vary the gap before each line, with limits that reduce the chance of overlap.
        if (i > 0 && s.lineSpacingVariation > 0) {
            const availableLeading = Math.max(0, (s.lineSpacing - s.fontSize) * 0.45);
            const maxLineShift = Math.min(s.fontSize * 0.35, availableLeading);
            lineSpacingDrift += seededVariation(lineSeed + 2) * (s.lineSpacingVariation / 100) * maxLineShift;
        }

        const jitter = s.lineJitter ? seededVariation(lineSeed + 3) * s.lineJitter : 0;

        if (s.textTilt !== 0) {
            lineEl.style.transform = `skewX(${s.textTilt}deg)`;
        }

        const lineIdx = i + (isFirstPage ? titleOffset : 0);
        const lineY = s.topMargin + lineIdx * s.lineSpacing + lineSpacingDrift + jitter;
        lineEl.style.top = (lineY - s.fontSize * 0.75) + 'px';
        content.appendChild(lineEl);
    });
    paperSheet.appendChild(content);

    // Page number
    if (s.showPageNumber !== false) {
        const pageNumEl = document.createElement('div');
        pageNumEl.className = 'page-number';
        pageNumEl.textContent = `Page ${pageNum} / ${totalPages}`;
        paperSheet.appendChild(pageNumEl);
    }

    page.appendChild(paperSheet);
    if (s.focusBlur > 0) {
        const blurLayer = paperSheet.cloneNode(true);
        const focusSeed = assignmentSeed + pageNum * 104729;
        const focusStart = 24 + (seededVariation(focusSeed) + 1) * 10;
        const focusEnd = 60 + (seededVariation(focusSeed + 1) + 1) * 10;
        const fade = 10;
        const blurAmount = s.focusBlur * (0.55 + (seededVariation(focusSeed + 2) + 1) * 0.25);
        const focusMask = `linear-gradient(to bottom, #fff 0%, #fff ${focusStart}%, transparent ${focusStart + fade}%, transparent ${focusEnd}%, #fff ${focusEnd + fade}%, #fff 100%)`;
        blurLayer.classList.add('focus-blur-layer');
        blurLayer.style.filter = `brightness(${s.brightness}) contrast(${s.contrast}) blur(${blurAmount}px)`;
        blurLayer.style.transform = paperSheet.style.transform;
        blurLayer.style.maskImage = focusMask;
        blurLayer.style.webkitMaskImage = focusMask;
        page.appendChild(blurLayer);
    }
    return page;
}

// Live update of existing rendered pages without full re-chunking
function updateLiveStyles() {
    const pages = document.querySelectorAll('#pagesContainer .page');
    if (!pages.length) return;

    const s = getSettings();
    const leftMargin = s.leftMargin || 88;

    pages.forEach(page => {
        const paperSheet = page.querySelector('.paper-sheet');
        if (!paperSheet) return;
        page.style.setProperty('--scan-paper-color', s.paperColor);
        paperSheet.style.backgroundColor = s.paperColor;
        paperSheet.style.filter = `brightness(${s.brightness}) contrast(${s.contrast})`;
        paperSheet.style.borderRadius = s.pageBorderRadius + 'px';
        const sheetScale = 1 - (s.scanStrength || 0) / 100 * 0.35;
        const sheetShift = (s.scanStrength || 0) / 100 * getPaperDimensions().width * 0.09;
        paperSheet.style.transform = `translateX(${sheetShift}px) scale(${sheetScale})`;

        // Textures
        paperSheet.classList.remove('texture-grain', 'texture-parchment', 'texture-clean');
        if (s.paperTexture === 'grain') paperSheet.classList.add('texture-grain');
        else if (s.paperTexture === 'parchment') paperSheet.classList.add('texture-parchment');
        else if (s.paperTexture === 'clean') paperSheet.classList.add('texture-clean');

        // Vignette
        const vignette = page.querySelector('.page-vignette');
        if (vignette) vignette.style.opacity = s.vignette;
        const scanOverlay = page.querySelector('.scan-overlay');
        if (scanOverlay) scanOverlay.style.opacity = (s.scanStrength || 0) / 100;

        // Margins
        const ml1 = page.querySelector('.margin-line-1');
        const ml2 = page.querySelector('.margin-line-2');
        const topLine = page.querySelector('.page-top-line');
        const showMarg = s.showMarginLines ? 'block' : 'none';

        if (ml1) {
            ml1.style.display = showMarg;
            ml1.style.left = `${leftMargin - 18}px`;
            ml1.style.background = hexToRgba(s.marginLineColor, 0.45);
        }
        if (ml2) {
            ml2.style.display = showMarg;
            ml2.style.left = `${leftMargin - 14}px`;
            ml2.style.background = hexToRgba(s.marginLineColor, 0.25);
        }
        if (topLine) {
            topLine.style.display = showMarg;
            topLine.style.top = `${s.topMargin - s.lineSpacing}px`;
            topLine.style.background = hexToRgba(s.marginLineColor, 0.45);
        }

        // Ruled lines
        const linesContainer = page.querySelector('.lines-container');
        if (linesContainer) {
            linesContainer.style.display = s.showRuledLines ? 'block' : 'none';
            linesContainer.querySelectorAll('.ruled-line').forEach(line => {
                line.style.background = hexToRgba(s.lineColor, 0.35);
            });
        }

        // Content left alignment
        const content = page.querySelector('.page-content');
        if (content) {
            content.style.left = `${leftMargin}px`;
            content.style.right = `${s.rightMargin}px`;
        }

        // Text lines
        page.querySelectorAll('.text-line').forEach(lineEl => {
            lineEl.style.color = s.inkColor;
            lineEl.style.opacity = s.inkOpacity;
            lineEl.style.wordSpacing = s.wordSpacing + 'px';
            lineEl.style.letterSpacing = s.letterSpacing + 'px';
            lineEl.style.transform = s.textTilt !== 0 ? `skewX(${s.textTilt}deg)` : 'none';
        });

        // Title
        const titleEl = page.querySelector('.page-title');
        if (titleEl) {
            titleEl.style.left = `${leftMargin}px`;
            const titleFontSize = Math.round(s.fontSize * 1.4);
            titleEl.style.fontSize = `${titleFontSize}px`;
            const titleTop = s.topMargin - s.lineSpacing - titleFontSize - 2;
            titleEl.style.top = `${Math.max(0, titleTop)}px`;
            titleEl.style.color = s.inkColor;
            titleEl.style.opacity = s.inkOpacity;
            titleEl.style.letterSpacing = s.letterSpacing + 'px';
            titleEl.style.transform = s.textTilt !== 0 ? `skewX(${s.textTilt}deg)` : 'none';
        }

        // Page number visibility
        const pageNumEl = page.querySelector('.page-number');
        if (pageNumEl) {
            pageNumEl.style.display = s.showPageNumber !== false ? 'block' : 'none';
        }
    });
}

// Helper: hex color to rgba
function hexToRgba(hex, alpha) {
    if (!hex) return `rgba(0,0,0,${alpha})`;
    hex = hex.replace('#', '');
    if (hex.length === 3) {
        hex = hex[0]+hex[0]+hex[1]+hex[1]+hex[2]+hex[2];
    }
    const r = parseInt(hex.substring(0, 2), 16) || 0;
    const g = parseInt(hex.substring(2, 4), 16) || 0;
    const b = parseInt(hex.substring(4, 6), 16) || 0;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
