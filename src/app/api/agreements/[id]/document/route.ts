import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getResumeSignedUrl } from '@/lib/storage';

// GET /api/agreements/[id]/document?type=signed - redirects to a short-lived signed URL for
// either the generated (unsigned) copy, or the signed one once uploaded. Same visibility rule
// as the business info it's built from: ADMIN (not Recruiter/Viewer) and the consultant
// themselves only - never a request to the API itself, always forced to download rather than
// viewed inline, since a CSA has no reason to render in a browser tab.
export async function GET(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const agreement = await prisma.consultantAgreement.findUnique({
    where: { id: params.id },
    include: { consultant: true },
  });
  if (!agreement) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const isAdmin = session.user.role === 'ADMIN';
  const isOwner = session.user.role === 'CONSULTANT' && agreement.consultant.userId === session.user.id;
  if (!isAdmin && !isOwner) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const wantSigned = new URL(req.url).searchParams.get('type') === 'signed';

  const key = wantSigned ? agreement.signedDocumentUrl : agreement.documentUrl;
  const fileName = wantSigned ? agreement.signedFileName : agreement.documentFileName;
  if (!key) return NextResponse.json({ error: 'No document on file' }, { status: 404 });

  const signedUrl = await getResumeSignedUrl(key, fileName || undefined, true);
  return NextResponse.redirect(signedUrl);
}
