import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

// GET /api/consultants?q=search&status=ACTIVE&keywordIds=id1,id2&matchMode=all|any&clientId=xyz&workingStatus=WORKING
export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role === 'CONSULTANT') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q') || undefined;
  const status = searchParams.get('status') || undefined;
  const discipline = searchParams.get('discipline') || undefined;
  const clientId = searchParams.get('clientId') || undefined;
  const workingStatus = searchParams.get('workingStatus') || undefined;
  const keywordIdsParam = searchParams.get('keywordIds');
  const matchMode = searchParams.get('matchMode') === 'all' ? 'all' : 'any';
  const sortBy = searchParams.get('sortBy') || 'name';
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
  const pageSize = 100;

  const keywordIds = keywordIdsParam ? keywordIdsParam.split(',').filter(Boolean) : [];

  const where: any = {
    ...(status ? { status } : {}),
    ...(discipline ? { discipline } : {}),
    ...(clientId ? { currentClientId: clientId } : {}),
    ...(workingStatus ? { workingStatus } : {}),
    ...(q
      ? {
          OR: [
            { firstName: { contains: q, mode: 'insensitive' } },
            { lastName: { contains: q, mode: 'insensitive' } },
            { title: { contains: q, mode: 'insensitive' } },
            { location: { contains: q, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  if (keywordIds.length > 0) {
    if (matchMode === 'all') {
      // consultant must have ALL selected keywords
      where.AND = keywordIds.map((id) => ({
        keywords: { some: { keywordId: id } },
      }));
    } else {
      // consultant must have ANY of the selected keywords
      where.keywords = { some: { keywordId: { in: keywordIds } } };
    }
  }

  const orderBy: any =
    sortBy === 'newest'
      ? { createdAt: 'desc' }
      : sortBy === 'updated'
        ? { updatedAt: 'desc' }
        : [{ lastName: 'asc' }, { firstName: 'asc' }];

  const [consultants, total] = await Promise.all([
    prisma.consultant.findMany({
      where,
      include: {
        keywords: { include: { keyword: true } },
        currentClient: true,
      },
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.consultant.count({ where }),
  ]);

  // GST #/company name/address are CSA business info restricted to ADMIN only (see
  // /api/consultants/[id] for the same rule) - strip them out of the list response too.
  if (session.user.role !== 'ADMIN') {
    for (const c of consultants) {
      delete (c as any).companyName;
      delete (c as any).gstNumber;
      delete (c as any).companyAddress;
    }
  }

  return NextResponse.json({ consultants, total });
}

// POST /api/consultants - create a new consultant record
export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session || !['ADMIN', 'RECRUITER'].includes(session.user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const { firstName, lastName, email, phone, title, yearsExperience, location, status, summary } = body;

  if (!firstName || !lastName) {
    return NextResponse.json({ error: 'firstName and lastName are required' }, { status: 400 });
  }

  const consultant = await prisma.consultant.create({
    data: {
      firstName,
      lastName,
      email,
      phone,
      title,
      yearsExperience,
      location,
      status: status || 'ACTIVE',
      summary,
      createdById: session.user.id,
    },
  });

  await prisma.activityLog.create({
    data: {
      userId: session.user.id,
      action: 'CREATED_CONSULTANT',
      entityType: 'Consultant',
      entityId: consultant.id,
    },
  });

  return NextResponse.json({ consultant }, { status: 201 });
}