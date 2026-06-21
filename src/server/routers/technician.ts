import { z } from 'zod';
import { router, protectedProcedure } from '../trpc';
import { extractTextFromPhoto } from '@/lib/gemini';
import { TRPCError } from '@trpc/server';

export const technicianRouter = router({
  // Mutation to run Gemini OCR on an uploaded image
  ocrImage: protectedProcedure
    .input(
      z.object({
        image: z.string(), // base64 representation of the image
        type: z.enum(['OLD_VIN', 'IMEI', 'NEW_VIN', 'OLD_PLATE', 'NEW_PLATE']),
      })
    )
    .mutation(async ({ input }) => {
      try {
        const result = await extractTextFromPhoto(input.image, input.type);
        return result;
      } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : 'Failed to process image OCR';
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: errorMessage,
        });
      }
    }),

  // Mutation to submit the swap request for validation
  submitSwapRequest: protectedProcedure
    .input(
      z.object({
        oldVin: z.string().trim(),
        imei: z.string().trim(),
        newVin: z.string().trim(),
        oldVinPhoto: z.string().optional(),
        imeiPhoto: z.string().optional(),
        newVinPhoto: z.string().optional(),
        oldPlatePhoto: z.string().optional(),
        newPlatePhoto: z.string().optional(),
        extractedOldVin: z.string().optional(),
        extractedImei: z.string().optional(),
        extractedNewVin: z.string().optional(),
        extractedOldPlate: z.string().optional(),
        extractedNewPlate: z.string().optional(),
        oldDriverName: z.string().optional(),
        oldVehicleModel: z.string().optional(),
        newDriverName: z.string().optional(),
        newVehicleModel: z.string().optional(),
        campaignId: z.string().optional(),
        id: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const isMock = process.env.MOCK_N8N === 'true';

      // 1. Find the currently active campaign
      const activeCampaign = await ctx.prisma.campaign.findFirst({
        where: { status: 'ACTIVE' },
        orderBy: { createdAt: 'desc' },
      });

      // 2. Create or Update a SwapRequest record in local database with PENDING_VALIDATION status
      let swapRequest;
      const swapData = {
        oldVin: input.oldVin,
        imei: input.imei,
        newVin: input.newVin,
        oldVinPhoto: input.oldVinPhoto,
        imeiPhoto: input.imeiPhoto,
        newVinPhoto: input.newVinPhoto,
        oldPlatePhoto: input.oldPlatePhoto,
        newPlatePhoto: input.newPlatePhoto,
        extractedOldVin: input.extractedOldVin,
        extractedImei: input.extractedImei,
        extractedNewVin: input.extractedNewVin,
        extractedOldPlate: input.extractedOldPlate,
        extractedNewPlate: input.extractedNewPlate,
        oldDriverName: input.oldDriverName,
        oldVehicleModel: input.oldVehicleModel,
        newDriverName: input.newDriverName,
        newVehicleModel: input.newVehicleModel,
        status: 'PENDING_VALIDATION',
        validationError: null,
        campaignId: input.campaignId || null,
      };

      if (input.id) {
        swapRequest = await ctx.prisma.swapRequest.update({
          where: { id: input.id },
          data: swapData,
        });
      } else {
        swapRequest = await ctx.prisma.swapRequest.create({
          data: swapData,
        });
      }

      // 2. Perform Validation
      if (isMock) {
        console.log(`[Validation Mock] Validating SwapRequest ID: ${swapRequest.id}`);

        // If validation succeeds: Transition status to PENDING_ADMIN
        const updatedRequest = await ctx.prisma.swapRequest.update({
          where: { id: swapRequest.id },
          data: { status: 'PENDING_ADMIN' },
        });

        await ctx.prisma.auditLog.create({
          data: {
            action: 'SWAP_SUBMITTED',
            details: `Technician submitted swap request for Old VIN ${input.oldVin} -> New VIN ${input.newVin}`,
            actor: ctx.user.username,
          }
        });

        return {
          success: true,
          status: updatedRequest.status,
          requestId: updatedRequest.id,
        };

      } else {
        // Send webhook trigger to n8n for validation
        const n8nWebhookUrl = process.env.N8N_WEBHOOK_VALIDATE || '';
        try {
          const response = await fetch(n8nWebhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              swapRequestId: swapRequest.id,
              oldVin: input.oldVin,
              imei: input.imei,
              newVin: input.newVin,
            }),
          });

          if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            const errMsg = errorData.message || `n8n validation webhook returned status ${response.status}`;
            
            await ctx.prisma.swapRequest.update({
              where: { id: swapRequest.id },
              data: { status: 'FAILED', validationError: errMsg },
            });
            throw new TRPCError({
              code: 'BAD_REQUEST',
              message: errMsg,
            });
          }

          const n8nResult = await response.json();
          // Expecting response: { isValid: boolean, error?: string, nextStatus: string }
          if (!n8nResult.isValid) {
            const errMsg = n8nResult.error || 'n8n validation failed.';
            await ctx.prisma.swapRequest.update({
              where: { id: swapRequest.id },
              data: { status: 'FAILED', validationError: errMsg },
            });
            throw new TRPCError({
              code: 'BAD_REQUEST',
              message: errMsg,
            });
          }

          const updatedRequest = await ctx.prisma.swapRequest.update({
            where: { id: swapRequest.id },
            data: { status: n8nResult.nextStatus || 'PENDING_ADMIN' },
          });

          await ctx.prisma.auditLog.create({
            data: {
              action: 'SWAP_SUBMITTED',
              details: `Technician submitted swap request for Old VIN ${input.oldVin} -> New VIN ${input.newVin}`,
              actor: ctx.user.username,
            }
          });

          return {
            success: true,
            status: updatedRequest.status,
            requestId: updatedRequest.id,
          };

        } catch (error: unknown) {
          console.error('[n8n Webhook Error] Failed to call validation webhook:', error);
          await ctx.prisma.swapRequest.update({
            where: { id: swapRequest.id },
            data: { status: 'FAILED', validationError: 'System error during workflow routing.' },
          });
          const errorMessage = error instanceof Error ? error.message : 'Error communicating with n8n workflow engine.';
          throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: errorMessage,
          });
        }
      }
    }),

  // Query to get recent requests
  getMyRequests: protectedProcedure.query(async ({ ctx }) => {
    return ctx.prisma.swapRequest.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }),

  // Query to get a specific request for editing
  getRequestById: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.prisma.swapRequest.findUnique({
        where: { id: input.id },
      });
    }),

  // Get all active campaigns
  getActiveCampaigns: protectedProcedure.query(async ({ ctx }) => {
    return ctx.prisma.campaign.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { createdAt: 'desc' },
    });
  }),
});
