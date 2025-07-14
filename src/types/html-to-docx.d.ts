// src/types/html-to-docx.d.ts
declare module 'html-to-docx' {
  const HTMLtoDOCX: (
    htmlString: string,
    headerHTMLString?: string | null,
    documentOptions?: any, // You can refine this 'any' if you know the structure
    footerHTMLString?: string | null
  ) => Promise<Buffer | Blob>; // The library can return Buffer in Node or Blob in browser-like envs
  export default HTMLtoDOCX;
}
