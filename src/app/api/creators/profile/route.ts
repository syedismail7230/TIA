import { NextResponse } from 'next/server';
import crypto from 'crypto';
import prisma from '@/lib/db/prisma';
import { getCurrentUser } from '@/lib/auth/session';
import { sanitizeAvatarUrl } from '@/lib/auth/avatar';

export const dynamic = 'force-dynamic';

// GET creator's own profile and rate card
export async function GET(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const creator = await prisma.creator.findFirst({
      where: { userId: session.id },
      include: {
        rateCard: true,
        socialAccounts: true,
        availability: true,
        scores: { take: 1, orderBy: { calculatedAt: 'desc' } },
      },
    });

    if (!creator) {
      return NextResponse.json({
        creator: null,
        user: {
          id: session.id,
          name: session.name,
          email: session.email,
          country: session.country || 'India',
        },
      });
    }

    return NextResponse.json({ creator });
  } catch (error: any) {
    console.error('Fetch Creator Profile Error:', error);
    return NextResponse.json({ error: 'Failed to fetch profile' }, { status: 500 });
  }
}

// PUT / UPDATE creator profile and rate card
export async function PUT(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const {
      displayName,
      username,
      phone,
      bio,
      country,
      city,
      categories,
      languages,
      avatarUrl,
      startingPrice,
      currency = 'INR',
      deliverablePricing,
    } = body;

    // Ensure User row exists before updating/creating Creator profile
    let dbUser = await prisma.user.findUnique({ where: { id: session.id } });
    if (!dbUser && session.email) {
      dbUser = await prisma.user.findUnique({
        where: { email: session.email.toLowerCase().trim() },
      });
    }

    const effectiveUserId = dbUser?.id || session.id;
    const cleanDisplayName =
      typeof displayName === 'string' && displayName.trim().length > 0
        ? displayName.trim()
        : undefined;

    if (!dbUser) {
      dbUser = await prisma.user.create({
        data: {
          id: effectiveUserId,
          email: (session.email || `${effectiveUserId}@creator.tia.agency`).toLowerCase().trim(),
          passwordHash: crypto.randomBytes(24).toString('hex'),
          name: cleanDisplayName || session.name || 'Creator',
          role: 'CREATOR',
          emailVerified: true,
          country: 'India',
        },
      });
    }

    let creator = await prisma.creator.findFirst({
      where: { userId: dbUser.id },
    });

    const requestedRawHandle =
      typeof username === 'string'
        ? username.replace(/^@/, '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '')
        : undefined;

    if (!creator) {
      const baseHandle =
        requestedRawHandle ||
        (dbUser.email ? dbUser.email.split('@')[0] : 'creator')
          .toLowerCase()
          .replace(/[^a-z0-9._-]/g, '') ||
        'creator';
      let uniqueHandle = baseHandle;
      const clash = await prisma.creator.findFirst({
        where: { username: { equals: uniqueHandle, mode: 'insensitive' } },
      });
      if (clash) {
        uniqueHandle = `${baseHandle}_${Math.floor(100 + Math.random() * 9000)}`;
      }
      creator = await prisma.creator.create({
        data: {
          userId: dbUser.id,
          displayName: cleanDisplayName || dbUser.name || 'Creator',
          username: uniqueHandle,
          country: 'India',
          verificationStatus: 'EMAIL_VERIFIED',
        },
      });
    }

    let nextUsername = creator.username;
    if (requestedRawHandle !== undefined && requestedRawHandle.length > 0 && requestedRawHandle !== creator.username.toLowerCase()) {
      if (requestedRawHandle.length < 2) {
        return NextResponse.json(
          { error: 'Handle must be at least 2 characters.' },
          { status: 400 }
        );
      }
      const existingHandle = await prisma.creator.findFirst({
        where: {
          username: { equals: requestedRawHandle, mode: 'insensitive' },
          id: { not: creator.id },
        },
      });
      if (existingHandle) {
        return NextResponse.json(
          { error: `Handle @${requestedRawHandle} is already taken.` },
          { status: 409 }
        );
      }
      nextUsername = requestedRawHandle;
    }

    // Location resolution: support explicit city + country, or single "City, Country" location string
    let resolvedCity = creator.city;
    let resolvedCountry = creator.country;
    if (city !== undefined) {
      resolvedCity = typeof city === 'string' ? city.trim() || null : creator.city;
    }
    if (country !== undefined) {
      const trimmedCountry = typeof country === 'string' ? country.trim() : '';
      if (city === undefined && trimmedCountry.includes(',')) {
        const parts = trimmedCountry.split(',').map((p: string) => p.trim()).filter(Boolean);
        resolvedCity = parts[0] || null;
        resolvedCountry = parts.slice(1).join(', ') || trimmedCountry;
      } else {
        if (city === undefined) {
          resolvedCity = null;
        }
        resolvedCountry = trimmedCountry || creator.country;
      }
    }

    const cleanPhone = typeof phone === 'string' ? phone.trim() : undefined;
    const normalizedLanguages =
      Array.isArray(languages)
        ? JSON.stringify(languages.filter(Boolean))
        : typeof languages === 'string'
        ? JSON.stringify(
            languages
              .split(',')
              .map((l: string) => l.trim())
              .filter(Boolean)
          )
        : creator.languages;

    const updated = await prisma.creator.update({
      where: { id: creator.id },
      data: {
        displayName: cleanDisplayName || creator.displayName,
        username: nextUsername,
        phone: cleanPhone !== undefined ? cleanPhone : creator.phone,
        bio: bio !== undefined ? String(bio) : creator.bio,
        country: resolvedCountry,
        city: resolvedCity,
        categories: Array.isArray(categories) ? JSON.stringify(categories) : creator.categories,
        languages: normalizedLanguages,
      },
    });

    const sanitizedIncomingAvatar =
      avatarUrl !== undefined ? sanitizeAvatarUrl(avatarUrl) || null : undefined;

    const userUpdateData: Record<string, any> = {};
    if (cleanDisplayName) userUpdateData.name = cleanDisplayName;
    if (cleanPhone !== undefined) userUpdateData.phone = cleanPhone || null;
    if (resolvedCountry) userUpdateData.country = resolvedCountry;
    if (sanitizedIncomingAvatar !== undefined) userUpdateData.avatarUrl = sanitizedIncomingAvatar;

    let updatedUser = dbUser;
    if (Object.keys(userUpdateData).length > 0) {
      try {
        updatedUser = await prisma.user.update({
          where: { id: dbUser.id },
          data: userUpdateData,
        });
      } catch (e) {
        console.warn('User profile sync note:', e);
      }
    }

    // Update rate card (supports zero and numeric startingPrice)
    const numericStartingPrice =
      startingPrice !== undefined && startingPrice !== null && Number.isFinite(Number(startingPrice))
        ? Math.max(0, Math.round(Number(startingPrice) * 100))
        : undefined;

    if (numericStartingPrice !== undefined || deliverablePricing) {
      await prisma.creatorRateCard.upsert({
        where: { creatorId: creator.id },
        update: {
          ...(numericStartingPrice !== undefined
            ? {
                startingPrice: numericStartingPrice,
                minBudgetAccepted: numericStartingPrice,
              }
            : {}),
          currency,
          ...(deliverablePricing ? { deliverableRates: JSON.stringify(deliverablePricing) } : {}),
        },
        create: {
          creatorId: creator.id,
          startingPrice: numericStartingPrice ?? 2500000,
          minBudgetAccepted: numericStartingPrice ?? 2500000,
          currency,
          deliverableRates: deliverablePricing ? JSON.stringify(deliverablePricing) : '{}',
        },
      });
    }

    // Upsert connected social accounts cleanly without inventing placeholder follower/ER numbers
    if (Array.isArray(body.socialAccounts)) {
      for (const sa of body.socialAccounts) {
        if (sa.platform && sa.username && String(sa.username).toLowerCase() !== 'not connected') {
          const parsedFollowers = Math.max(0, Number(sa.audienceSize) || 0);
          const parsedEr = Math.max(0, Number(sa.engagementRate) || 0);
          const parsedViews = Math.max(0, Number(sa.averageViews) || 0);
          try {
            await prisma.socialAccount.upsert({
              where: {
                platform_platformAccountId: {
                  platform: sa.platform,
                  platformAccountId: sa.platformAccountId || `${sa.platform}_${sa.username}`,
                },
              },
              update: {
                creatorId: creator.id,
                username: sa.username,
                audienceSize: parsedFollowers,
                engagementRate: parsedEr,
                connectionStatus: 'CONNECTED',
                lastSyncedAt: new Date(),
              },
              create: {
                creatorId: creator.id,
                platform: sa.platform,
                platformAccountId: sa.platformAccountId || `${sa.platform}_${sa.username}`,
                username: sa.username,
                profileUrl: `https://${sa.platform.toLowerCase()}.com/${sa.username}`,
                audienceSize: parsedFollowers,
                engagementRate: parsedEr,
                averageViews: parsedViews,
                contentCount: 0,
                connectionStatus: 'CONNECTED',
              },
            });
          } catch (e: any) {
            console.warn('Social account upsert note:', e.message);
          }
        }
      }
    }

    const fullCreator = await prisma.creator.findFirst({
      where: { id: creator.id },
      include: { rateCard: true, socialAccounts: true },
    });

    return NextResponse.json({
      success: true,
      creator: fullCreator || updated,
      user: {
        id: updatedUser.id,
        name: updatedUser.name,
        phone: updatedUser.phone,
        country: updatedUser.country,
        avatarUrl: sanitizeAvatarUrl(updatedUser.avatarUrl) || null,
      },
    });
  } catch (error: any) {
    console.error('Update Creator Profile Error:', error);
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 });
  }
}
