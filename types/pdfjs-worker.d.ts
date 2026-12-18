declare module 'pdfjs-dist/legacy/build/pdf.mjs' {
  export const getDocument: any;
  export const GlobalWorkerOptions: any;
}

declare module 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url' {
  const workerSrc: string;
  export default workerSrc;
}
