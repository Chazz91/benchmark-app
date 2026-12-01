import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { uploadResumeFile } from '@/lib/storage';
import { CSA_TEMPLATE_KEY, csaTemplateExists } from '@/lib/csaGenerator';

// The master CSA template is a real legal document with the company's own contact info, so it
// lives in the private S3 bucket (like every other document in this app), never in source
// control. GET reports whether one has been uploaded yet; POST uploads (or replaces) it.
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  return NextResponse.json({ exists: await csaTemplateExists() });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get('file') as File | null;
  if (!file) return NextResponse.json({ error: 'file is required' }, { status: 400 });

  const buffer = Buffer.from(await file.arrayBuffer());
  await uploadResumeFile(
    CSA_TEMPLATE_KEY,
    buffer,
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  );

  return NextResponse.json({ success: true });
}
