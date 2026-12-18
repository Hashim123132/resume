/**
 * Client-side PDF export using the browser's native print API.
 * No server required — works on Netlify and anywhere.
 *
 * @param elementId   - The DOM element ID to print (e.g. 'resume-preview-content')
 * @param fileName    - Desired filename shown in the print/save dialog (hint only)
 */
export function printElementAsPdf(elementId: string, fileName: string = "document") {
  const element = document.getElementById(elementId);
  if (!element) {
    throw new Error(`Element with id "${elementId}" not found`);
  }

  // Clone and sanitize to remove print-hostile inline styles
  const clone = element.cloneNode(true) as HTMLElement;
  clone.style.overflow = 'visible';
  clone.style.maxHeight = 'none';
  clone.style.aspectRatio = 'auto';

  clone.querySelectorAll('*').forEach(el => {
    const h = el as HTMLElement;
    h.style.overflow = 'visible';
    h.style.maxHeight = 'none';
    h.style.minHeight = 'auto';
  });

  const content = clone.outerHTML;

  // Gather all <style> blocks from the current page
  const styles = Array.from(document.querySelectorAll("style"))
    .map((s) => s.innerHTML)
    .join("\n");

  // Gather all external stylesheets (<link rel="stylesheet">)
  const stylesheetLinks = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
    .map((link) => link.outerHTML)
    .join("\n");

  // Open a minimal print window
  const printWindow = window.open("", "_blank", "width=900,height=1200");
  if (!printWindow) {
    throw new Error("Popup blocked — please allow popups for this site.");
  }

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8" />
        <title>${fileName}</title>
        ${stylesheetLinks}
        <style>
          ${styles}

          /* Force letter-size, no margin */
          * { box-sizing: border-box; }

          /* Neutralize preview inline styles that break print pagination */
          #resume-preview-content,
          #resume-preview-content * {
            overflow: visible !important;
            max-height: none !important;
            min-height: auto !important;
            aspect-ratio: auto !important;
          }
          html, body {
            margin: 0;
            padding: 0;
            width: 8.5in;
            background: white;
            font-family: "Computer Modern Serif", Georgia, serif;
          }
          ::-webkit-scrollbar { display: none !important; }
          * { scrollbar-width: none !important; }
          @page {
            size: letter;
            margin: 0in;
          }
          @media print {
            ::-webkit-scrollbar { display: none !important; }
            * { 
              box-shadow: none !important; 
              scrollbar-width: none !important;
            }
          }
        </style>
      </head>
      <body>
        ${content}
        <script>
          // Trigger print immediately after load, then close the window
          window.onload = function () {
            setTimeout(function () {
              window.print();
              window.onafterprint = function () { window.close(); };
            }, 500);
          };
        <\/script>
      </body>
    </html>
  `);
  printWindow.document.close();
}
