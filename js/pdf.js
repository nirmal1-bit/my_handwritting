// ── pdf.js – PDF download logic ──

const PDF_RENDER_SCALE = 1.5;
const PDF_JPEG_QUALITY = 0.92;

async function downloadPDF() {
    if (window.location.protocol === 'file:') {
        showToast('Open the app at http://127.0.0.1:8000 to export PDFs.', 'error');
        return;
    }

    const pages = [...document.querySelectorAll('#pagesContainer .page')];
    if (!pages.length) {
        showToast('Generate pages first!', 'error');
        return;
    }

    const overlay = document.getElementById('loadingOverlay');
    overlay.classList.add('active');
    const paper = getPaperDimensions();
    let renderHost;

    try {
        await document.fonts.ready;
        const titleInput = document.getElementById('titleText');
        const customTitle = titleInput?.value.trim()
            ? titleInput.value.trim().replace(/[^a-zA-Z0-9_-]/g, '_')
            : 'assignment';
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: paper.format });
        renderHost = document.createElement('div');
        Object.assign(renderHost.style, {
            position: 'fixed', left: '0', top: '0', zIndex: '-1',
            width: `${paper.width}px`, background: 'white', pointerEvents: 'none'
        });
        document.body.appendChild(renderHost);

        for (let i = 0; i < pages.length; i++) {
            const clone = pages[i].cloneNode(true);
            Object.assign(clone.style, {
                width: `${paper.width}px`, height: `${paper.height}px`, minHeight: `${paper.height}px`,
                margin: '0', boxShadow: 'none', transform: 'none', pageBreakAfter: 'auto'
            });
            renderHost.replaceChildren(clone);
            // Allow layout and custom fonts to settle before capturing this page.
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            const canvas = await html2canvas(clone, {
                scale: PDF_RENDER_SCALE, useCORS: true, backgroundColor: '#ffffff',
                width: paper.width, height: paper.height, windowWidth: paper.width,
                logging: false
            });
            if (i > 0) pdf.addPage(paper.format, 'portrait');
            pdf.addImage(canvas.toDataURL('image/jpeg', PDF_JPEG_QUALITY), 'JPEG', 0, 0, paper.widthMm, paper.heightMm);
        }

        pdf.save(`${customTitle}_handwritten.pdf`);
        showToast('PDF downloaded successfully!', 'success');
    } catch (err) {
        console.error('PDF generation error:', err);
        showToast('Error generating PDF. Check console for details.', 'error');
    } finally {
        if (renderHost) renderHost.remove();
        overlay.classList.remove('active');
    }
}
