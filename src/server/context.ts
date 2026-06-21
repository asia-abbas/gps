import { PrismaClient } from '@prisma/client';
import { FetchCreateContextFnOptions } from '@trpc/server/adapters/fetch';
import { jwtVerify } from 'jose';

// Ensure we don't recreate the Prisma client on every hot reload in development
const globalForPrisma = global as unknown as { prisma: PrismaClient };

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'fallback_secret_key_for_development'
);

export async function createContext({ req }: FetchCreateContextFnOptions) {
  let user = null;
  try {
    const cookieHeader = req.headers.get('cookie') || '';
    const match = cookieHeader.match(/token=([^;]+)/);
    if (match) {
      const token = match[1];
      const { payload } = await jwtVerify(token, JWT_SECRET);
      if (payload) {
        user = {
          id: payload.sub as string,
          username: payload.username as string,
          role: payload.role as string,
        };
      }
    }
  } catch (err) {
    // Invalid token, user stays null
  }

  return {
    prisma,
    user,
  };
}

export type Context = Awaited<ReturnType<typeof createContext>>;
