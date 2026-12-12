import crypto from 'crypto';
import prisma from '@/lib/db/prisma';

export interface BankAccountUpsertData {
  creatorId: string;
  accountHolderName: string;
  bankName: string;
  branchName?: string | null;
  branchCity?: string | null;
  branchState?: string | null;
  accountNumberMasked: string;
  accountNumberLast4: string;
  accountNumberEncrypted: string;
  ifscCode: string;
  accountType: string;
  upiId?: string | null;
  panNumber?: string | null;
  verificationStatus?: string;
  razorpayCustomerId?: string | null;
}

export interface BankAccountUpdateData {
  verificationStatus?: string;
  verificationMethod?: string;
  razorpayContactId?: string | null;
  razorpayFundAccountId?: string | null;
  razorpayValidationId?: string | null;
  verificationOrderId?: string | null;
  verificationPaymentId?: string | null;
  verificationRefundId?: string | null;
  verificationUtr?: string | null;
  registeredNameFromBank?: string | null;
  verifiedVpa?: string | null;
  upiId?: string | null;
  failureReason?: string | null;
  verifiedAt?: Date | null;
}

function getDelegate(): any {
  return (prisma as any).creatorBankAccount;
}

export async function findBankAccountByCreatorId(creatorId: string): Promise<any | null> {
  const delegate = getDelegate();
  if (delegate) {
    return await delegate.findUnique({ where: { creatorId } });
  }

  const rows: any[] = await prisma.$queryRaw`
    SELECT * FROM "CreatorBankAccount" WHERE "creatorId" = ${creatorId} LIMIT 1
  `;
  return rows[0] || null;
}

export async function findBankAccountByIdAndCreator(id: string, creatorId: string): Promise<any | null> {
  const delegate = getDelegate();
  if (delegate) {
    return await delegate.findFirst({ where: { id, creatorId } });
  }

  const rows: any[] = await prisma.$queryRaw`
    SELECT * FROM "CreatorBankAccount" WHERE "id" = ${id} AND "creatorId" = ${creatorId} LIMIT 1
  `;
  return rows[0] || null;
}

export async function findBankAccountByOrderIdOrId(orderId?: string | null, id?: string | null): Promise<any | null> {
  const delegate = getDelegate();
  if (delegate) {
    if (id) {
      const byId = await delegate.findUnique({ where: { id } });
      if (byId) return byId;
    }
    if (orderId) {
      return await delegate.findFirst({ where: { verificationOrderId: orderId } });
    }
    return null;
  }

  if (id) {
    const rows: any[] = await prisma.$queryRaw`
      SELECT * FROM "CreatorBankAccount" WHERE "id" = ${id} LIMIT 1
    `;
    if (rows[0]) return rows[0];
  }
  if (orderId) {
    const rows: any[] = await prisma.$queryRaw`
      SELECT * FROM "CreatorBankAccount" WHERE "verificationOrderId" = ${orderId} LIMIT 1
    `;
    return rows[0] || null;
  }
  return null;
}

export async function upsertBankAccount(data: BankAccountUpsertData): Promise<any> {
  const delegate = getDelegate();
  if (delegate) {
    return await delegate.upsert({
      where: { creatorId: data.creatorId },
      update: {
        accountHolderName: data.accountHolderName,
        bankName: data.bankName,
        branchName: data.branchName || null,
        branchCity: data.branchCity || null,
        branchState: data.branchState || null,
        accountNumberMasked: data.accountNumberMasked,
        accountNumberLast4: data.accountNumberLast4,
        accountNumberEncrypted: data.accountNumberEncrypted,
        ifscCode: data.ifscCode,
        accountType: data.accountType,
        upiId: data.upiId || null,
        panNumber: data.panNumber || null,
        verificationStatus: data.verificationStatus || 'PENDING',
        verificationMethod: 'RAZORPAY_REVERSE_PENNY_DROP',
        razorpayCustomerId: data.razorpayCustomerId || undefined,
        razorpayContactId: null,
        razorpayFundAccountId: null,
        razorpayValidationId: null,
        verificationOrderId: null,
        verificationPaymentId: null,
        verificationRefundId: null,
        verificationUtr: null,
        registeredNameFromBank: null,
        verifiedVpa: null,
        failureReason: null,
        verifiedAt: null,
      },
      create: {
        creatorId: data.creatorId,
        accountHolderName: data.accountHolderName,
        bankName: data.bankName,
        branchName: data.branchName || null,
        branchCity: data.branchCity || null,
        branchState: data.branchState || null,
        accountNumberMasked: data.accountNumberMasked,
        accountNumberLast4: data.accountNumberLast4,
        accountNumberEncrypted: data.accountNumberEncrypted,
        ifscCode: data.ifscCode,
        accountType: data.accountType,
        upiId: data.upiId || null,
        panNumber: data.panNumber || null,
        verificationStatus: data.verificationStatus || 'PENDING',
        razorpayCustomerId: data.razorpayCustomerId || null,
      },
    });
  }

  const existing = await findBankAccountByCreatorId(data.creatorId);
  const now = new Date();
  const id = existing?.id || crypto.randomUUID();

  if (existing) {
    await prisma.$executeRaw`
      UPDATE "CreatorBankAccount"
      SET
        "accountHolderName" = ${data.accountHolderName},
        "bankName" = ${data.bankName},
        "branchName" = ${data.branchName || null},
        "branchCity" = ${data.branchCity || null},
        "branchState" = ${data.branchState || null},
        "accountNumberMasked" = ${data.accountNumberMasked},
        "accountNumberLast4" = ${data.accountNumberLast4},
        "accountNumberEncrypted" = ${data.accountNumberEncrypted},
        "ifscCode" = ${data.ifscCode},
        "accountType" = ${data.accountType},
        "upiId" = ${data.upiId || null},
        "panNumber" = ${data.panNumber || null},
        "verificationStatus" = ${data.verificationStatus || 'PENDING'},
        "verificationMethod" = 'RAZORPAY_REVERSE_PENNY_DROP',
        "razorpayCustomerId" = COALESCE(${data.razorpayCustomerId || null}, "razorpayCustomerId"),
        "razorpayContactId" = NULL,
        "razorpayFundAccountId" = NULL,
        "razorpayValidationId" = NULL,
        "verificationOrderId" = NULL,
        "verificationPaymentId" = NULL,
        "verificationRefundId" = NULL,
        "verificationUtr" = NULL,
        "registeredNameFromBank" = NULL,
        "verifiedVpa" = NULL,
        "failureReason" = NULL,
        "verifiedAt" = NULL,
        "updatedAt" = ${now}
      WHERE "creatorId" = ${data.creatorId}
    `;
  } else {
    await prisma.$executeRaw`
      INSERT INTO "CreatorBankAccount" (
        "id", "creatorId", "accountHolderName", "bankName", "branchName", "branchCity", "branchState",
        "accountNumberMasked", "accountNumberLast4", "accountNumberEncrypted", "ifscCode", "accountType",
        "upiId", "panNumber", "verificationStatus", "razorpayCustomerId", "createdAt", "updatedAt"
      ) VALUES (
        ${id}, ${data.creatorId}, ${data.accountHolderName}, ${data.bankName}, ${data.branchName || null}, ${data.branchCity || null}, ${data.branchState || null},
        ${data.accountNumberMasked}, ${data.accountNumberLast4}, ${data.accountNumberEncrypted}, ${data.ifscCode}, ${data.accountType},
        ${data.upiId || null}, ${data.panNumber || null}, ${data.verificationStatus || 'PENDING'}, ${data.razorpayCustomerId || null}, ${now}, ${now}
      )
    `;
  }

  return await findBankAccountByCreatorId(data.creatorId);
}

export async function updateBankAccountById(id: string, patch: BankAccountUpdateData): Promise<any> {
  const delegate = getDelegate();
  if (delegate) {
    return await delegate.update({
      where: { id },
      data: patch,
    });
  }

  const rows: any[] = await prisma.$queryRaw`
    SELECT * FROM "CreatorBankAccount" WHERE "id" = ${id} LIMIT 1
  `;
  const current = rows[0];
  if (!current) throw new Error('Bank account record not found');

  const now = new Date();
  await prisma.$executeRaw`
    UPDATE "CreatorBankAccount"
    SET
      "verificationStatus" = ${patch.verificationStatus !== undefined ? patch.verificationStatus : current.verificationStatus},
      "verificationMethod" = ${patch.verificationMethod !== undefined ? patch.verificationMethod : current.verificationMethod},
      "razorpayContactId" = ${patch.razorpayContactId !== undefined ? patch.razorpayContactId : current.razorpayContactId},
      "razorpayFundAccountId" = ${patch.razorpayFundAccountId !== undefined ? patch.razorpayFundAccountId : current.razorpayFundAccountId},
      "razorpayValidationId" = ${patch.razorpayValidationId !== undefined ? patch.razorpayValidationId : current.razorpayValidationId},
      "verificationOrderId" = ${patch.verificationOrderId !== undefined ? patch.verificationOrderId : current.verificationOrderId},
      "verificationPaymentId" = ${patch.verificationPaymentId !== undefined ? patch.verificationPaymentId : current.verificationPaymentId},
      "verificationRefundId" = ${patch.verificationRefundId !== undefined ? patch.verificationRefundId : current.verificationRefundId},
      "verificationUtr" = ${patch.verificationUtr !== undefined ? patch.verificationUtr : current.verificationUtr},
      "registeredNameFromBank" = ${patch.registeredNameFromBank !== undefined ? patch.registeredNameFromBank : current.registeredNameFromBank},
      "verifiedVpa" = ${patch.verifiedVpa !== undefined ? patch.verifiedVpa : current.verifiedVpa},
      "upiId" = ${patch.upiId !== undefined ? patch.upiId : current.upiId},
      "failureReason" = ${patch.failureReason !== undefined ? patch.failureReason : current.failureReason},
      "verifiedAt" = ${patch.verifiedAt !== undefined ? patch.verifiedAt : current.verifiedAt},
      "updatedAt" = ${now}
    WHERE "id" = ${id}
  `;

  const updatedRows: any[] = await prisma.$queryRaw`
    SELECT * FROM "CreatorBankAccount" WHERE "id" = ${id} LIMIT 1
  `;
  return updatedRows[0];
}

export async function deleteBankAccountByCreatorId(creatorId: string): Promise<void> {
  const delegate = getDelegate();
  if (delegate) {
    await delegate.deleteMany({ where: { creatorId } });
    return;
  }

  await prisma.$executeRaw`
    DELETE FROM "CreatorBankAccount" WHERE "creatorId" = ${creatorId}
  `;
}

export async function updateBankAccountByValidationId(validationId: string, patch: {
  verificationStatus: string;
  registeredNameFromBank?: string | null;
  verificationUtr?: string | null;
  verifiedAt?: Date | null;
  failureReason?: string | null;
}): Promise<void> {
  const delegate = getDelegate();
  if (delegate) {
    await delegate.updateMany({
      where: { razorpayValidationId: validationId },
      data: patch,
    });
    return;
  }

  const now = new Date();
  await prisma.$executeRaw`
    UPDATE "CreatorBankAccount"
    SET
      "verificationStatus" = ${patch.verificationStatus},
      "registeredNameFromBank" = COALESCE(${patch.registeredNameFromBank ?? null}, "registeredNameFromBank"),
      "verificationUtr" = COALESCE(${patch.verificationUtr ?? null}, "verificationUtr"),
      "verifiedAt" = ${patch.verifiedAt ?? null},
      "failureReason" = ${patch.failureReason ?? null},
      "updatedAt" = ${now}
    WHERE "razorpayValidationId" = ${validationId}
  `;
}
