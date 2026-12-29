// ===================================================
// TIA BACKEND - REAL-TIME CREATOR SEARCH & DISCOVERY API
// Redis Cached, Paginated, Rate Limited & Observable
// ===================================================

import { NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { getOrSetCache } from '@/lib/cache/redis';
import { buildPaginationMeta, parsePaginationParams } from '@/lib/api/pagination';
import { enforceRateLimit, getClientIp, RATE_LIMIT_TIERS } from '@/lib/security/rate-limiter';
import { withApiObservability } from '@/lib/observability/telemetry';
import { handleApiError } from '@/lib/errors/api-error';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return withApiObservability('GET /api/creators/search', request, async () => {
    try {
      await enforceRateLimit(getClientIp(request), RATE_LIMIT_TIERS.STANDARD);

      const { searchParams } = new URL(request.url);
      const category = searchParams.get('category') || undefined;
      const query = searchParams.get('q') || undefined;
      const verifiedOnly = searchParams.get('verified') === 'true';
      const paginationParams = parsePaginationParams(searchParams, { defaultLimit: 20, maxLimit: 50 });

      const cacheKey = `creators:search:${category || 'ALL'}:${verifiedOnly ? '1' : '0'}:${query || ''}:p${paginationParams.page}:l${paginationParams.limit}`;

      const { data: payload, hit } = await getOrSetCache(cacheKey, 60, async () => {
        const whereClause: any = {};
        if (query) {
          whereClause.OR = [
            { displayName: { contains: query, mode: 'insensitive' } },
            { username: { contains: query, mode: 'insensitive' } },
            { bio: { contains: query, mode: 'insensitive' } },
          ];
        }

        if (category && category !== 'ALL') {
          whereClause.categories = { contains: category, mode: 'insensitive' };
        }

        if (verifiedOnly) {
          whereClause.verificationStatus = {
            in: ['VERIFIED_CREATOR', 'GOVERNMENT_ID_VERIFIED', 'IDENTITY_VERIFIED'],
          };
        }

        const [creators, total] = await Promise.all([
          prisma.creator.findMany({
            where: whereClause,
            select: {
              id: true,
              displayName: true,
              username: true,
              bio: true,
              country: true,
              city: true,
              categories: true,
              languages: true,
              verificationStatus: true,
              reputationScore: true,
              botShieldAuthenticity: true,
              socialAccounts: {
                select: {
                  platform: true,
                  username: true,
                  audienceSize: true,
                  engagementRate: true,
                  connectionStatus: true,
                },
              },
              rateCard: {
                select: {
                  startingPrice: true,
                  currency: true,
                },
              },
            },
            orderBy: { reputationScore: 'desc' },
            skip: paginationParams.skip,
            take: paginationParams.limit,
          }),
          prisma.creator.count({ where: whereClause }),
        ]);

        return {
          success: true,
          creators,
          pagination: buildPaginationMeta(paginationParams.page, paginationParams.limit, total),
        };
      });

      return NextResponse.json(payload, {
        headers: { 'X-Cache': hit ? 'HIT' : 'MISS' },
      });
    } catch (error) {
      return handleApiError(error, 'GET /api/creators/search');
    }
  });
}
