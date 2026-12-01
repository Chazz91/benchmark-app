import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

// GET - lightweight staff directory (name + email) for pickers like the "CC" list on the
// bulk-message compose form. Scoped to whoever can already send that message (ADMIN/RECRUITER),
// not locked to ADMIN-only like the full user-management page, since a recruiter composing a
// message still needs to see who they can loop in. Excludes the caller themselves - you don't
// CC yourself, you're already the sender.
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session || !['ADMIN', 'RECRUITER'].includes(session.user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const staff = await prisma.user.findMany({
    where: {
      isActive: true,
      role: { in: ['ADMIN', 'RECRUITER', 'VIEWER'] },
      id: { not: session.user.id },
    },
    select: { id: true, name: true, email: true },
    orderBy: { name: 'asc' },
  });

  return NextResponse.json({ staff });
}
