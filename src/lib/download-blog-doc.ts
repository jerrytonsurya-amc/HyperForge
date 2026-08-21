function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function slugifyFilename(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'blog-post'
  );
}

export type BlogWordExport = {
  title: string;
  metaTitle: string;
  metaDescription: string;
  contentHtml: string;
};

/**
 * Downloads the blog as a .doc file Word can open. Uses Word-compatible HTML so
 * headings, lists and inline formatting from the editor are preserved.
 */
export function downloadBlogAsWordDocument({
  title,
  metaTitle,
  metaDescription,
  contentHtml,
}: BlogWordExport): void {
  const documentHtml = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<!--[if gte mso 9]>
<xml>
<w:WordDocument>
<w:View>Print</w:View>
<w:Zoom>100</w:Zoom>
</w:WordDocument>
</xml>
<![endif]-->
<style>
  body { font-family: Calibri, Arial, sans-serif; font-size: 11pt; line-height: 1.5; color: #000; }
  h1.doc-label { font-size: 12pt; font-weight: bold; margin: 0 0 4pt; color: #333; }
  h2.doc-label { font-size: 12pt; font-weight: bold; margin: 18pt 0 8pt; color: #333; }
  .field-value { margin: 0 0 12pt; }
  .meta-block { margin-bottom: 16pt; padding-bottom: 12pt; border-bottom: 1pt solid #ccc; }
  .meta-row { margin: 0 0 8pt; }
  .meta-label { font-weight: bold; }
</style>
</head>
<body>
  <h1 class="doc-label">Blog Title</h1>
  <p class="field-value">${escapeHtml(title)}</p>

  <div class="meta-block">
    <p class="meta-row"><span class="meta-label">Meta Title:</span> ${escapeHtml(metaTitle)}</p>
    <p class="meta-row"><span class="meta-label">Meta Description:</span> ${escapeHtml(metaDescription)}</p>
  </div>

  <h2 class="doc-label">Blog Content</h2>
  ${contentHtml}
</body>
</html>`;

  const blob = new Blob(['\ufeff', documentHtml], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${slugifyFilename(title)}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
