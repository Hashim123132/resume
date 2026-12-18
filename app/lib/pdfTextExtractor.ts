type PdfjsModule = typeof import('pdfjs-dist/legacy/build/pdf.mjs');

// pdfjs-dist does Node setup at module scope when imported: it tries to polyfill
// DOMMatrix/ImageData/Path2D from the optional native `@napi-rs/canvas` package,
// then immediately runs `const SCALE_MATRIX = new DOMMatrix()` at file scope
// (legacy/build/pdf.mjs). On a serverless runtime that native dependency is not
// available, so the polyfill fails and the file-scope statement throws
// `ReferenceError: DOMMatrix is not defined`, which crashes server-side
// rendering of every route that statically imports this module (production
// error: HTTP 500 on /resume-builder and /resume/[id]).
// Importing on demand keeps pdfjs out of the server's initial module graph;
// every caller runs inside a browser event handler, never during SSR.
let pdfjsPromise: Promise<PdfjsModule> | null = null;

async function loadPdfjs(): Promise<PdfjsModule> {
    if (!pdfjsPromise) {
        pdfjsPromise = import('pdfjs-dist/legacy/build/pdf.mjs').then((pdfjs) => {
            if (typeof window !== 'undefined') {
                pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
            }
            return pdfjs;
        });
    }
    return pdfjsPromise;
}

export async function extractTextFromPdf(file: File): Promise<string> {
    try {
        const { getDocument } = await loadPdfjs();
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await getDocument({ data: arrayBuffer }).promise;
        let fullText = "";

        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            const pageText = textContent.items
                .map((item: any) => item.str + (item.hasEOL ? "\n" : ""))
                .join("");
            fullText += pageText + "\n";
        }

        return fullText;
    } catch (err: any) {
        const name = err?.name || "";
        const message = String(err?.message || err || "");
        if (name === "PasswordException") {
            throw new Error("This PDF is password-protected. Remove the password and try again.");
        }
        if (name === "InvalidPDFException") {
            throw new Error("The stored PDF appears corrupted or is not a valid PDF file.");
        }
        if (/API version|worker version|does not match the Worker/i.test(message)) {
            throw new Error(`The PDF reader failed to initialize (worker version mismatch): ${message}`);
        }
        if (/worker|fake worker|dynamically imported module/i.test(message)) {
            throw new Error(`The PDF reader failed to initialize: ${message}`);
        }
        throw new Error(`Failed to extract text from PDF${message ? `: ${message}` : ""}`);
    }
}
