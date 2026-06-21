import { z } from 'zod';
import { publicProcedure, router } from '../trpc';
import { TRPCError } from '@trpc/server';
import bcrypt from 'bcryptjs';
import { SignJWT } from 'jose';
import { cookies } from 'next/headers';

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'fallback_secret_key_for_development'
);

export const authRouter = router({
  login: publicProcedure
    .input(z.object({ username: z.string(), password: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const user = await ctx.prisma.user.findUnique({
        where: { username: input.username },
      });

      if (!user) {
        throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Invalid credentials' });
      }

      const isValid = await bcrypt.compare(input.password, user.passwordHash);
      if (!isValid) {
        throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Invalid credentials' });
      }

      await ctx.prisma.auditLog.create({
        data: {
          action: 'USER_LOGIN',
          details: `User logged in with role ${user.role}`,
          actor: user.username,
        }
      });

      // Create JWT
      const token = await new SignJWT({ sub: user.id, username: user.username, role: user.role })
        .setProtectedHeader({ alg: 'HS256' })
        .setExpirationTime('24h')
        .sign(JWT_SECRET);

      // Set cookie
      cookies().set('token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24, // 24 hours
      });

      return { success: true, role: user.role };
    }),

  logout: publicProcedure.mutation(() => {
    cookies().delete('token');
    return { success: true };
  }),

  // Used for bootstrapping the first DX admin
  bootstrap: publicProcedure.mutation(async ({ ctx }) => {
    const userCount = await ctx.prisma.user.count();
    if (userCount > 0) {
      throw new TRPCError({ code: 'FORBIDDEN', message: 'System is already bootstrapped' });
    }

    const passwordHash = await bcrypt.hash('admin123', 10);
    await ctx.prisma.user.create({
      data: {
        username: 'admin',
        passwordHash,
        role: 'DX',
      },
    });

    await ctx.prisma.auditLog.create({
      data: {
        action: 'SYSTEM_BOOTSTRAP',
        details: 'Created initial admin user',
        actor: 'SYSTEM',
      }
    });

    return { success: true, message: 'Created initial admin user' };
  }),
});
