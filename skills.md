# Project Skills & Patterns

This document tracks specialized skills, patterns, and troubleshooting steps for the RESUME-ANALYZER project.

## PDF Export Troubleshooting

### Issue: "Unsupported color function oklch"
**Problem**: Modern Tailwind CSS templates (especially v3.4+ or v4) use `oklch()` for theme colors. Libraries like `html2pdf.js` (and `html2canvas`) cannot parse these colors, leading to export failures.

**Solution**:
- [x] Resolve oklch color parsing error (Converted `oklch()` values in `app/app.css` to standard HEX or RGB colors to ensure compatibility with legacy tools like `html2canvas` while maintaining the visual style.)
- [ ] Fix PDF layout stretching (Apply fixed width to preview container)

### Color Mapping Used:
- `oklch(1 0 0)` -> `#ffffff`
- `oklch(0.141 0.005 285.823)` -> `#1e1b22`
- `oklch(0.21 0.006 285.885)` -> `#2d2a33`
- `oklch(0.985 0 0)` -> `#fafafa`
- `oklch(0.967 0.001 286.375)` -> `#f5f5f5`
- `oklch(0.552 0.016 285.938)` -> `#827d89`
- `oklch(0.577 0.245 27.325)` -> `#ef4444`
- `oklch(0.92 0.004 286.32)` -> `#e5e5e5`
- `oklch(0.705 0.015 286.067)` -> `#a3a3a3`
- `oklch(0.646 0.222 41.116)` -> `#f97316`
- `oklch(0.6 0.118 184.704)` -> `#0ea5e9`
- `oklch(0.398 0.07 227.392)` -> `#0284c7`
- `oklch(0.828 0.189 84.429)` -> `#eab308`
- `oklch(0.769 0.188 70.08)` -> `#ca8a04`
- `oklch(0.274 0.006 286.033)` -> `#3f3c47`
- `oklch(0.704 0.191 22.216)` -> `#dc2626`
- `oklch(1 0 0 / 10%)` -> `rgba(255, 255, 255, 0.1)`
- `oklch(1 0 0 / 15%)` -> `rgba(255, 255, 255, 0.15)`
- `oklch(0.488 0.243 264.376)` -> `#6366f1`
- `oklch(0.696 0.17 162.48)` -> `#10b981`
- `oklch(0.627 0.265 303.9)` -> `#d946ef`
- `oklch(0.645 0.246 16.439)` -> `#ec4899`

### Preferred Solution: LaTeX-to-PDF Backend
**Problem**: Client-side HTML-to-PDF conversion often fails due to modern CSS (Tailwind 4) or viewport issues.
**Solution**: Use the backend LaTeX compilation endpoint. This is the only method that provides professional typesetting and is immune to browser CSS bugs.

```javascript
const response = await fetch(`${API_URL}/api/compileLatex`, {
    method: "POST",
    body: JSON.stringify({ latex: latexCode }),
});
const blob = await response.blob();
// ... trigger download
```

## PDF Export Reliability & Service Fallbacks

### Analysis of Current Strategies

| Method | Quality | Reliability | Privacy | Dependencies |
| :--- | :--- | :--- | :--- | :--- |
| **External LaTeX API** (`latex.online`) | ⭐⭐⭐⭐⭐ | ⭐ | ❌ | Network, External Service |
| **Local LaTeX** (`pdflatex`) | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ✅ | `texlive-latex-base` (Large) |
| **Backend Puppeteer** (HTML) | ⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ✅ | `puppeteer` (Already in project) |
| **Client html2pdf.js** | ⭐⭐ | ⭐⭐⭐ | ✅ | Browser-side only |

### The "Timeout" Problem
Public LaTeX compilation services (like `latex.online`) are prone to connection timeouts (`ConnectTimeoutError`) and rate limiting. In restricted or high-latency network environments, these services become a single point of failure.

### Planned Pivot: Backend Puppeteer Rendering
To guarantee **100% export success**, we are pivoting to a backend-driven Puppeteer implementation:
1. **Zero Network Dependency**: Puppeteer runs a local Chromium instance.
2. **Modern CSS Support**: Chromium handles `oklch()`, `flex`, and `grid` natively, bypassing the limitations of `html2canvas`.
3. **High Fidelity**: Professional-grade PDF generation with exact layout control.
4. **Existing Tech**: `puppeteer` is already a project dependency.

### Implementation Pattern:
```typescript
// Backend: api/exportPdf.ts
import puppeteer from 'puppeteer';

export async function exportPdf(html: string) {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'networkidle0' });
  const pdf = await page.pdf({ format: 'Letter', printBackground: true });
  await browser.close();
  return pdf;
}
```

## Development Best Practices
... (rest of the file)
