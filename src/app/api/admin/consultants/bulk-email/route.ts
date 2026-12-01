import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { sendPersonalizedConsultantEmails } from '@/lib/email';

// POST { consultantIds: string[], subject: string, message: string, ccEmails?: string[] }
// Include {name} anywhere in the subject or message and it's replaced with each recipient's
// actual first name. ccEmails, if given, is CC'd on every one of these individual emails - each
// consultant still only ever sees their own message, but whoever's CC'd sees a copy of all of
// them (and the consultant's address, since that's what CC does).
export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session || !['ADMIN', 'RECRUITER'].includes(session.user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { consultantIds, subject, message, ccEmails } = await request.json();

  if (!Array.isArray(consultantIds) || consultantIds.length === 0) {
    return NextResponse.json({ error: 'Select at least one consultant' }, { status: 400 });
  }
  if (!subject?.trim() || !message?.trim()) {
    return NextResponse.json({ error: 'Subject and message are required' }, { status: 400 });
  }

  const consultants = await prisma.consultant.findMany({
    where: { id: { in: consultantIds } },
    select: { id: true, firstName: true, lastName: true, email: true },
  });

  const withEmail = consultants.filter((c) => !!c.email);
  const withoutEmail = consultants.filter((c) => !c.email);

  if (withEmail.length === 0) {
    return NextResponse.json({ error: 'None of the selected consultants have an email on file' }, { status: 400 });
  }

  // Only ever CC real, active internal staff - never trust an arbitrary address from the
  // request body, even though only admins/recruiters can hit this route in the first place.
  let validCcEmails: string[] = [];
  if (Array.isArray(ccEmails) && ccEmails.length > 0) {
    const staff = await prisma.user.findMany({
      where: { isActive: true, role: { in: ['ADMIN', 'RECRUITER', 'VIEWER'] }, email: { in: ccEmails } },
      select: { email: true },
    });
    validCcEmails = staff.map((s) => s.email);
  }

  const results = await sendPersonalizedConsultantEmails(
    withEmail.map((c) => ({ email: c.email as string, firstName: c.firstName })),
    subject.trim(),
    message.trim(),
    session.user.name || 'Benchmark Engineering',
    session.user.email || 'no-reply@benchmarkeng.ca',
    validCcEmails
  );

  const succeeded = results.filter((r) => r.success);
  const failed = results.filter((r) => !r.success);

  await prisma.activityLog.create({
    data: {
      userId: session.user.id,
      action: 'BULK_EMAILED_CONSULTANTS',
      entityType: 'Consultant',
      entityId: 'bulk',
      metadata: {
        subject: subject.trim(),
        recipientCount: succeeded.length,
        failedCount: failed.length,
        ccEmails: validCcEmails,
      },
    },
  });

  return NextResponse.json({
    sentCount: succeeded.length,
    failed: failed.map((f) => f.email),
    skipped: withoutEmail.map((c) => `${c.firstName} ${c.lastName}`),
  });
}


