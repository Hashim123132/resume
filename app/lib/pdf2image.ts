type PdfjsModule = typeof import('pdfjs-dist/legacy/build/pdf.mjs');

// See app/lib/pdfTextExtractor.ts: pdfjs-dist must not be statically imported.
// Its file-scope `new DOMMatrix()` throws when the optional native
// `@napi-rs/canvas` polyfill is unavailable, which crashes server-side
// rendering of any route that reaches this module. Loaded on demand instead;
// the only caller is browser-only (it uses `document.createElement`).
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

export interface PdfConversionResult {
  imageUrl: string;
  file: File | null;
  error?: string;
}

export async function convertPdfToImage(file: File): Promise<PdfConversionResult> {
  try {
    const { getDocument } = await loadPdfjs();
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await getDocument({ data: arrayBuffer }).promise;
    const page = await pdf.getPage(1);

    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");

    canvas.width = viewport.width;
    canvas.height = viewport.height;

    if (context) {
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
    }

    await page.render({ canvas, canvasContext: context!, viewport }).promise;

    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        if (blob) {
          const imageFile = new File([blob], `${file.name.replace(/\.pdf$/i, "")}.png`, {
            type: "image/png",
          });
          resolve({ imageUrl: URL.createObjectURL(blob), file: imageFile });
        } else {
          resolve({ imageUrl: "", file: null, error: "Failed to create image blob" });
        }
      }, "image/png");
    });
  } catch (err) {
    console.error(
      "[pdf2image] PDF to image conversion failed:",
      err instanceof Error ? `${err.name}: ${err.message}` : err
    );
    return { imageUrl: "", file: null, error: `Failed to convert PDF: ${err}` };
  }
}
