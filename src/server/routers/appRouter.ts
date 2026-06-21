import { router } from '../trpc';
import { adminRouter } from './admin';
import { technicianRouter } from './technician';
import { dxRouter } from './dx';
import { authRouter } from './auth';

export const appRouter = router({
  admin: adminRouter,
  technician: technicianRouter,
  dx: dxRouter,
  auth: authRouter,
});

export type AppRouter = typeof appRouter;
