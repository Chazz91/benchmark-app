import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { sendProfileUpdatedAlertEmail } from '@/lib/email';

const FIELD_LABELS: Record<string, string> = {
  workingStatus: 'Working Status',
  currentClientId: 'Current Client',
  currentRig: 'Current Rig',
  phone: 'Phone',
  email: 'Email',
  location: 'Location',
  bio: 'Bio',
  emergencyContactName: 'Emergency Contact Name',
  emergencyContactPhone: 'Emergency Contact Phone',
  companyName: 'Company Name',
  gstNumber: 'GST Number',
  companyAddress: 'Company Address',
};

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== 'CONSULTANT') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const [consultant, clients] = await Promise.all([
    prisma.consultant.findUnique({
      where: { userId: session.user.id },
      include: {
        currentClient: true,
        // Never the polished "Benchmark Format" resume generated for clients/staff - a
        // consultant only ever sees their own original upload(s), same as evaluations below
        // never reaching them with the written feedback.
        resumes: { where: { isFormatted: false }, orderBy: { createdAt: 'desc' } },
        evaluations: {
          // Consultants only ever see their scores, never the written comments/feedback -
          // that's restricted to internal staff. Selecting only these fields means the
          // comment text never even reaches the consultant's browser.
          select: {
            id: true,
            overallScore: true,
            safetyScore: true,
            knowledgeScore: true,
            reportingScore: true,
            professionalismScore: true,
            wouldRecommend: true,
            evaluatorCompany: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    }),
    prisma.clientCompany.findMany({ orderBy: { name: 'asc' } }),
  ]);

  if (!consultant) return NextResponse.json({ error: 'No consultant profile found' }, { status: 404 });

  return NextResponse.json({ consultant, clients });
}

// POST - updates any subset of the consultant's own editable profile fields
export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== 'CONSULTANT') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const {
    workingStatus,
    currentClientId,
    currentRig,
    phone,
    email,
    location,
    bio,
    emergencyContactName,
    emergencyContactPhone,
    companyName,
    gstNumber,
    companyAddress,
  } = body;

  const consultant = await prisma.consultant.findUnique({ where: { userId: session.user.id } });
  if (!consultant) return NextResponse.json({ error: 'No consultant profile found' }, { status: 404 });

  const data: Record<string, unknown> = {};

  if (workingStatus !== undefined) {
    if (!['AVAILABLE', 'WORKING'].includes(workingStatus)) {
      return NextResponse.json({ error: 'Invalid workingStatus' }, { status: 400 });
    }
    data.workingStatus = workingStatus;
    // clear the client/rig if going back to Available; otherwise use whatever was entered
    data.currentClientId = workingStatus === 'AVAILABLE' ? null : currentClientId || null;
    data.currentRig = workingStatus === 'AVAILABLE' ? null : currentRig || null;
  }

  if (phone !== undefined) data.phone = phone || null;
  if (email !== undefined) data.email = email || null;
  if (location !== undefined) data.location = location || null;
  if (bio !== undefined) data.bio = bio || null;
  if (emergencyContactName !== undefined) data.emergencyContactName = emergencyContactName || null;
  if (emergencyContactPhone !== undefined) data.emergencyContactPhone = emergencyContactPhone || null;
  if (companyName !== undefined) data.companyName = companyName || null;
  if (gstNumber !== undefined) data.gstNumber = gstNumber || null;
  if (companyAddress !== undefined) data.companyAddress = companyAddress || null;

  const updated = await prisma.consultant.update({
    where: { id: consultant.id },
    data,
  });

  const changedFieldLabels = Object.keys(data)
    .filter((key) => key !== 'currentClientId' && key !== 'currentRig') // side effects of workingStatus, not their own fields
    .map((key) => FIELD_LABELS[key])
    .filter(Boolean);

  if (changedFieldLabels.length > 0) {
    try {
      const admins = await prisma.user.findMany({
        where: { role: 'ADMIN', isActive: true },
        select: { email: true },
      });
      await sendProfileUpdatedAlertEmail(
        admins.map((a) => a.email),
        `${consultant.firstName} ${consultant.lastName}`,
        consultant.id,
        changedFieldLabels
      );
    } catch (err) {
      console.error('Failed to send profile-updated alert email:', err);
      // Don't fail the profile save just because the notification email failed
    }
  }

  return NextResponse.json({ consultant: updated });
}