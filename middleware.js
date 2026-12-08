import { NextResponse } from 'next/server';

// Mode maintenance : true = espace partenaires fermé (page /maintenance).
// Pour rouvrir la plateforme : passer à false, commit, push.
const MAINTENANCE = true;

// Chemins qui restent accessibles pendant la maintenance (admin pour Morgan).
const OPEN = ['/maintenance', '/admin', '/login', '/api'];

export function middleware(req) {
  if (!MAINTENANCE) return NextResponse.next();
  const { pathname } = req.nextUrl;
  if (OPEN.some((p) => pathname === p || pathname.startsWith(p + '/'))) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = '/maintenance';
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ['/((?!_next/|favicon|icon|apple-touch-icon|manifest|.*\\.(?:png|jpg|jpeg|svg|webp|ico|txt|xml|webmanifest)$).*)'],
};
