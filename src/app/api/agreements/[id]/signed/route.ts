import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { uploadResumeFile } from '@/lib/storage';

// POST multipart/form-data: { file } - uploads the signed copy of this agreement, either by
// the consultant themselves (the normal path) or by an admin on their behalf (e.g. if the
// signed copy came back by email or in person instead of through the app). Same visibility
// rule as the rest of this feature: ADMIN or the consultant who owns this agreement, nobody
// else.
export async function POST(request: Request, { params }: { params: { id: string } }) {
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

  const formData = await request.formData();
  const file = formData.get('file') as File | null;
  if (!file) return NextResponse.json({ error: 'file is required' }, { status: 400 });

  const buffer = Buffer.from(await file.arrayBuffer());
  const key = `agreements/${agreement.consultantId}/signed-${Date.now()}-${file.name}`;
  const signedDocumentUrl = await uploadResumeFile(key, buffer, file.type);

  const updated = await prisma.consultantAgreement.update({
    where: { id: agreement.id },
    data: {
      signedDocumentUrl,
      signedFileName: file.name,
      signedUploadedAt: new Date(),
    },
  });

  await prisma.activityLog.create({
    data: {
      userId: session.user.id,
      action: 'UPLOADED_SIGNED_CSA',
      entityType: 'Consultant',
      entityId: agreement.consultantId,
      metadata: { agreementId: agreement.id, uploadedBy: isAdmin ? 'admin' : 'consultant' },
    },
  });

  return NextResponse.json({ agreement: updated });
}
