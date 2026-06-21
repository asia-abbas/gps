import { initTRPC, TRPCError } from '@trpc/server';
import { Context } from './context';

// Initialize tRPC
const t = initTRPC.context<Context>().create();

// Export router and procedure helpers
export const router = t.router;
export const publicProcedure = t.procedure;
export const middleware = t.middleware;
export const mergeRouters = t.mergeRouters;

const isAuthed = t.middleware(({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({ code: 'UNAUTHORIZED' });
  }
  return next({
    ctx: {
      user: ctx.user,
    },
  });
});

export const protectedProcedure = t.procedure.use(isAuthed);

export const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== 'ADMIN' && ctx.user.role !== 'DX') {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Admin access required' });
  }
  return next({ ctx });
});

export const dxProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== 'DX' && ctx.user.role !== 'ADMIN') {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'DX or Admin access required' });
  }
  return next({ ctx });
});

export const monitorProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== 'DX' && ctx.user.role !== 'SYSTEM_MONITOR') {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Monitor access required' });
  }
  return next({ ctx });
});
