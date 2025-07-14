
import { NextResponse, type NextRequest } from 'next/server';
import htmlToDocx from 'html-to-docx';
import { JSDOM } from 'jsdom';
import DOMPurify from 'dompurify';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { textContent } = body;

        if (!textContent) {
            return NextResponse.json({ message: 'Missing textContent' }, { status: 400 });
        }
        
        // Wrap the plain text in simple, valid HTML tags.
        // This avoids issues with complex/invalid HTML from the editor.
        const cleanHtml = `<p>${textContent.replace(/\n/g, '</p><p>')}</p>`;

        const fileBuffer = await htmlToDocx(cleanHtml, undefined, {
            margins: { top: 720, right: 720, bottom: 720, left: 720 },
        });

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
