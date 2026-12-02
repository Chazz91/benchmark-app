import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const agreement = await prisma.consultantAgreement.findUnique({ where: { id: params.id } });
  if (!agreement) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  await prisma.consultantAgreement.delete({ where: { id: params.id } });

  await prisma.activityLog.create({
    data: {
      userId: session.user.id,
      action: 'DELETED_CSA',
      entityType: 'Consultant',
      entityId: agreement.consultantId,
      metadata: { agreementId: agreement.id },
    },
  });

  return NextResponse.json({ success: true });
}
