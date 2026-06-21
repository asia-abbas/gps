import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'fallback_secret_key_for_development'
);

export async function middleware(request: NextRequest) {
  const token = request.cookies.get('token')?.value;

  // Protect /admin, /dx, /technician
  if (request.nextUrl.pathname.startsWith('/admin') || 
      request.nextUrl.pathname.startsWith('/dx') || 
      request.nextUrl.pathname.startsWith('/technician')) {
    
    if (!token) {
      return NextResponse.redirect(new URL('/', request.url));
    }

    try {
      const { payload } = await jwtVerify(token, JWT_SECRET);
      const role = payload.role as string;

      // Role-based authorization
      if (request.nextUrl.pathname.startsWith('/dx') && role !== 'DX') {
        return NextResponse.redirect(new URL('/', request.url));
      }
      if (request.nextUrl.pathname.startsWith('/admin') && role !== 'ADMIN' && role !== 'DX') {
        return NextResponse.redirect(new URL('/', request.url));
      }
      // Technician role can access /technician, Admin can access /admin and /technician, DX can access all
      if (request.nextUrl.pathname.startsWith('/technician') && role !== 'TECHNICIAN' && role !== 'ADMIN' && role !== 'DX') {
        return NextResponse.redirect(new URL('/', request.url));
      }
      
      return NextResponse.next();
    } catch (error) {
      // Invalid token
      return NextResponse.redirect(new URL('/', request.url));
    }
  }

  // If logged in and at home page (/), redirect to correct portal
  if (request.nextUrl.pathname === '/') {
    if (token) {
      try {
        const { payload } = await jwtVerify(token, JWT_SECRET);
        const role = payload.role as string;
        if (role === 'DX') return NextResponse.redirect(new URL('/dx', request.url));
        if (role === 'ADMIN') return NextResponse.redirect(new URL('/admin', request.url));
        if (role === 'TECHNICIAN') return NextResponse.redirect(new URL('/technician', request.url));
      } catch (error) {
        // ignore, let them see login page
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/admin/:path*', '/dx/:path*', '/technician/:path*'],
};
