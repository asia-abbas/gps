import { z } from 'zod';
import { router, dxProcedure, monitorProcedure } from '../trpc';
import { TRPCError } from '@trpc/server';
import bcrypt from 'bcryptjs';

export const dxRouter = router({
  // Query swaps for DX dashboard
  getPendingSwaps: dxProcedure.query(async ({ ctx }) => {
    return ctx.prisma.swapRequest.findMany({
      where: { status: 'PENDING_DX' },
      orderBy: { createdAt: 'desc' },
      include: { campaign: true }
    });
  }),

  // User Management
  getUsers: dxProcedure.query(async ({ ctx }) => {
    return ctx.prisma.user.findMany({
      select: { id: true, username: true, role: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
  }),

  createUser: dxProcedure
    .input(
      z.object({
        username: z.string().trim().min(3),
        password: z.string().min(6),
        role: z.enum(['TECHNICIAN', 'ADMIN', 'DX']),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.prisma.user.findUnique({
        where: { username: input.username },
      });
      if (existing) {
        throw new TRPCError({ code: 'CONFLICT', message: 'Username already exists' });
      }

      const passwordHash = await bcrypt.hash(input.password, 10);
      const user = await ctx.prisma.user.create({
        data: {
          username: input.username,
          passwordHash,
          role: input.role,
        },
        select: { id: true, username: true, role: true },
      });

      await ctx.prisma.auditLog.create({
        data: {
          action: 'USER_CREATED',
          details: `DX Admin ${ctx.user.username} created user ${user.username} with role ${user.role}`,
          actor: ctx.user.username,
        },
      });

      return user;
    }),

  // Query audit logs
  getAuditLogs: monitorProcedure.query(async ({ ctx }) => {
    return ctx.prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }),

  // Get active vehicle-GPS records for reference
  getActiveRecords: dxProcedure.query(async ({ ctx }) => {
    return ctx.prisma.activeRecord.findMany({
      orderBy: { updatedAt: 'desc' },
    });
  }),

  // Confirm and execute the GPS IMEI swap (unlinking from old, linking to new)
  confirmSwap: dxProcedure
    .input(z.object({ requestId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const isMock = process.env.MOCK_N8N === 'true';

      try {
        const swapRequest = await ctx.prisma.swapRequest.findUnique({
          where: { id: input.requestId },
        });

        if (!swapRequest) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Swap request not found.',
          });
        }

        if (swapRequest.status !== 'PENDING_DX') {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: `Cannot execute swap in status: ${swapRequest.status}`,
          });
        }

        // Execution path
        if (isMock) {
          console.log(`[DX Swap Execution Mock] Executing IMEI swap for Request ID: ${swapRequest.id}`);
          
          // 1. Unlink and link: Clean up any conflicting records within the SAME campaign first
          await ctx.prisma.activeRecord.deleteMany({
            where: {
              campaignId: swapRequest.campaignId,
              OR: [
                { vin: swapRequest.newVin },
                { imei: swapRequest.imei }
              ]
            }
          });

          // Create the clean active state linking the new VIN to the IMEI, scoped to this campaign
          await ctx.prisma.activeRecord.create({
            data: {
              vin: swapRequest.newVin,
              imei: swapRequest.imei,
              campaignId: swapRequest.campaignId,
            }
          });

          // 2. Remove the New VIN from the master/pending list since it is now active
          await ctx.prisma.masterVehicle.deleteMany({
            where: { vin: swapRequest.newVin },
          });

          // 3. Update the SwapRequest state to COMPLETED
          const updated = await ctx.prisma.swapRequest.update({
            where: { id: input.requestId },
            data: {
              status: 'COMPLETED',
              dxConfirmedAt: new Date(),
            },
          });

          await ctx.prisma.auditLog.create({
            data: {
              action: 'SWAP_CONFIRMED_DX',
              details: `DX confirmed swap request for Old VIN ${swapRequest.oldVin} -> New VIN ${swapRequest.newVin}`,
              actor: ctx.user.username,
            }
          });

          return { success: true, status: updated.status };

        } else {
          // Actual n8n flow
          const n8nWebhookUrl = process.env.N8N_WEBHOOK_CONFIRM_DX || '';
          
          const response = await fetch(n8nWebhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              swapRequestId: swapRequest.id,
              oldVin: swapRequest.oldVin,
              imei: swapRequest.imei,
              newVin: swapRequest.newVin,
            }),
          });

          if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            const errMsg = errorData.message || `n8n execution webhook returned status ${response.status}`;
            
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
          // Expecting: { success: boolean, error?: string }
          if (!n8nResult.success) {
            const errMsg = n8nResult.error || 'n8n execution swap failed.';
            await ctx.prisma.swapRequest.update({
              where: { id: swapRequest.id },
              data: { status: 'FAILED', validationError: errMsg },
            });
            throw new TRPCError({
              code: 'BAD_REQUEST',
              message: errMsg,
            });
          }

          // SYNC TO LOCAL BACKUP DATABASE (Automated Synchronized Backup requirement)
          // Since n8n executed successfully, replicate the state change in the backup database:
          const activeRecord = await ctx.prisma.activeRecord.findFirst({
            where: {
              vin: swapRequest.oldVin,
              imei: swapRequest.imei,
            },
          });

          if (activeRecord) {
            // Update active record's VIN to the new VIN
            await ctx.prisma.activeRecord.update({
              where: { id: activeRecord.id },
              data: { vin: swapRequest.newVin },
            });
          }

          // Remove new VIN from master pending list
          await ctx.prisma.masterVehicle.deleteMany({
            where: { vin: swapRequest.newVin },
          });

          // Update local status to COMPLETED
          const updated = await ctx.prisma.swapRequest.update({
            where: { id: input.requestId },
            data: {
              status: 'COMPLETED',
              dxConfirmedAt: new Date(),
            },
          });

          await ctx.prisma.auditLog.create({
            data: {
              action: 'SWAP_CONFIRMED_DX',
              details: `DX confirmed swap request for Old VIN ${swapRequest.oldVin} -> New VIN ${swapRequest.newVin}`,
              actor: ctx.user.username,
            }
          });

          return { success: true, status: updated.status };
        }
      } catch (error: unknown) {
        if (error instanceof TRPCError) throw error;
        const errorMessage = error instanceof Error ? error.message : 'Failed to confirm swap execution.';
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: errorMessage,
        });
      }
    }),

  // User Management: Get all users
  getUsers: dxProcedure.query(async ({ ctx }) => {
    return ctx.prisma.user.findMany({
      select: { id: true, username: true, role: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
  }),

  // User Management: Create user
  createUser: dxProcedure
    .input(z.object({ username: z.string(), password: z.string().min(6), role: z.enum(['TECHNICIAN', 'ADMIN', 'DX', 'SYSTEM_MONITOR']) }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.prisma.user.findUnique({ where: { username: input.username } });
      if (existing) throw new TRPCError({ code: 'CONFLICT', message: 'Username already exists' });

      const passwordHash = await bcrypt.hash(input.password, 10);
      const user = await ctx.prisma.user.create({
        data: { username: input.username, passwordHash, role: input.role },
        select: { id: true, username: true, role: true },
      });

      await ctx.prisma.auditLog.create({
        data: {
          action: 'USER_CREATED',
          details: `Created new user ${input.username} with role ${input.role}`,
          actor: ctx.user.username,
        }
      });

      return user;
    }),

  // User Management: Delete user
  deleteUser: dxProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      // @ts-ignore
      if (ctx.user?.id === input.id) throw new TRPCError({ code: 'FORBIDDEN', message: 'Cannot delete yourself' });
      await ctx.prisma.user.delete({ where: { id: input.id } });

      await ctx.prisma.auditLog.create({
        data: {
          action: 'USER_DELETED',
          details: `Deleted user with ID ${input.id}`,
          actor: ctx.user.username,
        }
      });

      return { success: true };
    }),

  // Reject a swap request back to Admin
  rejectSwap: dxProcedure
    .input(z.object({ requestId: z.string(), reason: z.string() }))
    .mutation(async ({ ctx, input }) => {
      try {
        const swapRequest = await ctx.prisma.swapRequest.findUnique({
          where: { id: input.requestId },
        });

        if (!swapRequest) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Swap request not found.',
          });
        }

        if (swapRequest.status !== 'PENDING_DX') {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: `Cannot reject swap in status: ${swapRequest.status}`,
          });
        }

        // Update local state to REJECTED_BY_DX
        const updated = await ctx.prisma.swapRequest.update({
          where: { id: input.requestId },
          data: {
            status: 'REJECTED_BY_DX',
            validationError: input.reason,
          },
        });

        await ctx.prisma.auditLog.create({
          data: {
            action: 'SWAP_REJECTED_DX',
            details: `DX rejected swap request for Old VIN ${swapRequest.oldVin}. Reason: ${input.reason}`,
            actor: ctx.user.username,
          }
        });

        // Optionally send a webhook to n8n informing of rejection
        const isMock = process.env.MOCK_N8N === 'true';
        if (!isMock) {
          const n8nWebhookUrl = process.env.N8N_WEBHOOK_REJECT_DX || '';
          if (n8nWebhookUrl) {
            await fetch(n8nWebhookUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                swapRequestId: input.requestId,
                status: 'REJECTED',
                reason: 'Rejected by DX',
              }),
            }).catch(() => {});
          }
        }

        return { success: true, status: updated.status };
      } catch (error: unknown) {
        if (error instanceof TRPCError) throw error;
        const errorMessage = error instanceof Error ? error.message : 'Failed to reject swap request.';
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: errorMessage,
        });
      }
    }),
});
