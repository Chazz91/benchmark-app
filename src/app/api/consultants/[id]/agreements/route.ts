import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { uploadResumeFile } from '@/lib/storage';
import { generateCsaDocx, csaTemplateExists } from '@/lib/csaGenerator';
import { sendCsaForSignatureEmail } from '@/lib/email';

// GST #/company info is ADMIN-only (see /api/consultants/[id]), so generating and listing
// agreements built from it is restricted the same way.
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const agreements = await prisma.consultantAgreement.findMany({
    where: { consultantId: params.id },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ agreements });
}

// POST { effectiveDate, contractStart, contractEnd } - generates a new CSA .docx from this
// consultant's on-file business info and these dates, emails it to them, and saves a record.
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { effectiveDate, contractStart, contractEnd } = await request.json();
  if (!effectiveDate || !contractStart || !contractEnd) {
    return NextResponse.json(
      { error: 'effectiveDate, contractStart, and contractEnd are required' },
      { status: 400 }
    );
  }

  if (!(await csaTemplateExists())) {
    return NextResponse.json(
      { error: 'No CSA template has been uploaded yet - upload one under Admin -> CSA Template first' },
      { status: 400 }
    );
  }

  const consultant = await prisma.consultant.findUnique({ where: { id: params.id } });
  if (!consultant) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const missing: string[] = [];
  if (!consultant.companyName) missing.push('Company Name');
  if (!consultant.gstNumber) missing.push('GST Number');
  if (!consultant.companyAddress) missing.push('Company Address');
  if (missing.length > 0) {
    return NextResponse.json(
      { error: `Missing business info before a CSA can be generated: ${missing.join(', ')}` },
      { status: 400 }
    );
  }

  const docxBuffer = await generateCsaDocx({
    companyName: consultant.companyName as string,
    companyAddress: consultant.companyAddress as string,
    gstNumber: consultant.gstNumber as string,
    principalName: `${consultant.firstName} ${consultant.lastName}`,
    effectiveDate: new Date(effectiveDate),
    contractStart: new Date(contractStart),
    contractEnd: new Date(contractEnd),
  });

  const fileName = `${consultant.firstName} ${consultant.lastName} - CSA.docx`;
  const key = `agreements/${consultant.id}/${Date.now()}-${fileName}`;
  const documentUrl = await uploadResumeFile(
    key,
    docxBuffer,
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  );

  let emailedAt: Date | null = null;
  let emailError: string | undefined;
  if (consultant.email) {
    try {
      await sendCsaForSignatureEmail(consultant.email, consultant.firstName, docxBuffer, fileName);
      emailedAt = new Date();
    } catch (err) {
      emailError = (err as Error).message;
    }
  }

  const agreement = await prisma.consultantAgreement.create({
    data: {
      consultantId: consultant.id,
      effectiveDate: new Date(effectiveDate),
      contractStart: new Date(contractStart),
      contractEnd: new Date(contractEnd),
      documentUrl,
      documentFileName: fileName,
      emailedAt,
      createdById: session.user.id,
    },
  });

  await prisma.activityLog.create({
    data: {
      userId: session.user.id,
      action: 'GENERATED_CSA',
      entityType: 'Consultant',
      entityId: consultant.id,
      metadata: { agreementId: agreement.id, emailed: !!emailedAt },
    },
  });

  return NextResponse.json({
    agreement,
    emailed: !!emailedAt,
    emailError: consultant.email ? emailError : 'No email on file - not sent',
  });
}
