
import { NextResponse, type NextRequest } from 'next/server';
import htmlToDocx from 'html-to-docx';
import { JSDOM } from 'jsdom';
import DOMPurify from 'dompurify';

// This API route handles the conversion of HTML to DOCX on the server-side.
export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { htmlContent } = body;

        if (!htmlContent) {
            return NextResponse.json({ message: 'Missing htmlContent' }, { status: 400 });
        }

        // Sanitize the HTML on the server before conversion to prevent corruption
        const window = new JSDOM('').window;
        const purify = DOMPurify(window);
        const cleanHtml = purify.sanitize(htmlContent);

        const fileBuffer = await htmlToDocx(cleanHtml, undefined, {
            margins: { top: 720, right: 720, bottom: 720, left: 720 },
        });

        // The library returns a Buffer on Node.js
        return new NextResponse(fileBuffer, {
            status: 200,
            headers: {
                'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                'Content-Disposition': 'attachment; filename="blog.docx"',
            },
        });
    } catch (error: any) {
        console.error('Error generating DOCX:', error);
        return NextResponse.json({ message: 'Error generating document', error: error.message }, { status: 500 });
    }
}
