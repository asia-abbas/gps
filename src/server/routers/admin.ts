import { z } from 'zod';
import { router, protectedProcedure } from '../trpc';
import { TRPCError } from '@trpc/server';
import bcrypt from 'bcryptjs';

export const adminRouter = router({
  // Create a new campaign
  createCampaign: protectedProcedure
    .input(
      z.object({
        name: z.string().trim().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {

      // Create new active campaign
      const campaign = await ctx.prisma.campaign.create({
        data: {
          name: input.name,
          status: 'ACTIVE',
          createdBy: ctx.user.username,
        },
      });

      await ctx.prisma.auditLog.create({
        data: {
          action: 'CAMPAIGN_CREATED',
          details: `Admin ${ctx.user.username} created new campaign: ${input.name}`,
          actor: ctx.user.username,
        },
      });

      return campaign;
    }),

  // Get all active campaigns
  getActiveCampaigns: protectedProcedure.query(async ({ ctx }) => {
    return ctx.prisma.campaign.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { createdAt: 'desc' },
    });
  }),

  // Upload Excel/CSV expected vehicles
  uploadExpectedVehicles: protectedProcedure
    .input(
      z.object({
        campaignId: z.string(),
        vehicles: z.array(
          z.object({
            vin: z.string().trim(),
            make: z.string().optional(),
            model: z.string().optional(),
            year: z.number().optional(),
          })
        ),
      })
    )
    .mutation(async ({ ctx, input }) => {
      let addedCount = 0;
      for (const v of input.vehicles) {
        // Upsert to handle re-uploads smoothly
        await ctx.prisma.masterVehicle.upsert({
          where: { vin: v.vin },
          update: { campaignId: input.campaignId },
          create: {
            vin: v.vin,
            make: v.make,
            model: v.model,
            year: v.year,
            campaignId: input.campaignId,
          },
        });
        addedCount++;
      }

      await ctx.prisma.auditLog.create({
        data: {
          action: 'CAMPAIGN_UPLOAD',
          details: `Uploaded ${addedCount} vehicles to Campaign ${input.campaignId}`,
          actor: ctx.user.username,
        },
      });

      return { success: true, count: addedCount };
    }),

  // Get campaign reconciliation metrics and lists
  getCampaignReconciliation: protectedProcedure
    .input(z.object({ campaignId: z.string() }))
    .query(async ({ ctx, input }) => {
      // 1. Get all expected vehicles for this campaign
      const expectedVehicles = await ctx.prisma.masterVehicle.findMany({
        where: { campaignId: input.campaignId },
      });

      // 2. Get all actual swap requests for this campaign
      const actualSwaps = await ctx.prisma.swapRequest.findMany({
        where: { campaignId: input.campaignId },
        orderBy: { createdAt: 'desc' },
      });

      const expectedVins = new Set(expectedVehicles.map((v) => v.vin));
      
      const pendingSwaps = [];
      const completedSwaps = [];
      const dxSwaps = [];
      let unlistedPendingCount = 0;
      const swappedVins = new Set<string>();

      // Categorize actual swaps
      for (const swap of actualSwaps) {
        if (swap.status === 'COMPLETED') {
          swappedVins.add(swap.newVin);
          completedSwaps.push({ ...swap, isExpected: expectedVins.has(swap.newVin) });
        } else if (swap.status === 'PENDING_VALIDATION' || swap.status === 'PENDING_ADMIN' || swap.status === 'REJECTED_BY_DX') {
          const isExpected = expectedVins.has(swap.newVin);
          if (!isExpected) unlistedPendingCount++;
          pendingSwaps.push({ ...swap, isExpected });
        } else if (swap.status === 'PENDING_DX') {
          const isExpected = expectedVins.has(swap.newVin);
          dxSwaps.push({ ...swap, isExpected });
        }
      }

      // Find remaining expected vehicles
      const remainingWorkload = expectedVehicles.filter(
        (v) => !swappedVins.has(v.vin)
      );

      return {
        pendingCount: pendingSwaps.length,
        unlistedPendingCount,
        completedCount: completedSwaps.length,
        remainingCount: remainingWorkload.length,
        dxCount: dxSwaps.length,
        pendingSwaps,
        completedSwaps,
        remainingWorkload,
        dxSwaps,
      };
    }),

  // Manually approve a swap
  approveSwap: protectedProcedure
    .input(z.object({ swapId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const swap = await ctx.prisma.swapRequest.findUnique({
        where: { id: input.swapId },
      });

      if (!swap) throw new TRPCError({ code: 'NOT_FOUND' });

      // Add to MasterVehicle to retroactively verify it if it wasn't already in the list
      await ctx.prisma.masterVehicle.upsert({
        where: { vin: swap.newVin },
        update: { campaignId: swap.campaignId },
        create: {
          vin: swap.newVin,
          campaignId: swap.campaignId,
        },
      });

      // Update status to PENDING_DX (Handing off to DX role)
      await ctx.prisma.swapRequest.update({
        where: { id: swap.id },
        data: { 
          status: 'PENDING_DX',
          adminApprovedAt: new Date()
        },
      });

      await ctx.prisma.auditLog.create({
        data: {
          action: 'SWAP_APPROVED',
          details: `Admin manually approved swap ID: ${swap.id}`,
          actor: ctx.user.username,
        },
      });

      return { success: true };
    }),

  // Manually reject a swap
  rejectSwap: protectedProcedure
    .input(z.object({ swapId: z.string(), reason: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const swap = await ctx.prisma.swapRequest.findUnique({
        where: { id: input.swapId },
      });

      if (!swap) throw new TRPCError({ code: 'NOT_FOUND' });

      // Update swap status to REJECTED_BY_ADMIN
      await ctx.prisma.swapRequest.update({
        where: { id: swap.id },
        data: { status: 'REJECTED_BY_ADMIN', validationError: input.reason }
      });

      await ctx.prisma.auditLog.create({
        data: {
          action: 'SWAP_REJECTED',
          details: `Admin manually rejected swap ID: ${swap.id}`,
          actor: ctx.user.username,
        },
      });

      return { success: true };
    }),
});
