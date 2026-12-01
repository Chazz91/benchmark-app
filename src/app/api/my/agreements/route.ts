import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

// GET - a consultant's own Consulting Services Agreements, so they can see what's been sent to
// them and whether they still need to upload a signed copy back.
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== 'CONSULTANT') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const consultant = await prisma.consultant.findUnique({ where: { userId: session.user.id } });
  if (!consultant) return NextResponse.json({ error: 'No consultant profile found' }, { status: 404 });

  const agreements = await prisma.consultantAgreement.findMany({
    where: { consultantId: consultant.id },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ agreements });
}
