import { defineMiddleware } from 'astro:middleware';
import { AuthService } from './services/AuthService';
import { ProfileService } from './services/ProfileService';
import { SubscriptionService } from './services/SubscriptionService';
import { NotificationService } from './services/NotificationService';
import { InterestService } from './services/InterestService';
import { isAdmin } from './lib/permissions';

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;

  // Skip static asset paths
  if (
    pathname.startsWith('/_astro') ||
    pathname.startsWith('/images') ||
    pathname.startsWith('/uploads') ||
    pathname === '/favicon.svg'
  ) {
    return next();
  }

  const user = await AuthService.getSessionUser(context.cookies);
  context.locals.user = user;
  context.locals.profile = null;
  context.locals.subscription = null;
  context.locals.unreadNotifications = 0;
  context.locals.pendingReceivedInterests = 0;

  if (user) {
    const [profile, subscription, unreadNotifications, pendingReceivedInterests] = await Promise.all([
      ProfileService.getByUserId(user.id),
      SubscriptionService.getActiveSubscription(user.id),
      NotificationService.countUnread(user.id),
      InterestService.countPendingReceived(user.id),
    ]);
    context.locals.profile = profile;
    context.locals.subscription = subscription;
    context.locals.unreadNotifications = unreadNotifications;
    context.locals.pendingReceivedInterests = pendingReceivedInterests;
  }

  // Protected User Dashboard routes
  if (pathname.startsWith('/dashboard')) {
    if (!user) {
      const nextUrl = encodeURIComponent(pathname + context.url.search);
      return context.redirect(`/auth/login?next=${nextUrl}`);
    }
    if (user.status === 'suspended') {
      AuthService.clearSessionCookie(context.cookies);
      return context.redirect('/auth/login?error=suspended');
    }
  }

  // Protected Admin & Super Admin routes
  if (pathname.startsWith('/admin')) {
    if (!user) {
      return context.redirect(`/auth/login?next=${encodeURIComponent(pathname)}`);
    }
    if (!isAdmin(user)) {
      return context.redirect('/dashboard');
    }
  }

  // Protected Admin API routes
  if (pathname.startsWith('/api/admin')) {
    if (!user || !isAdmin(user)) {
      return new Response(JSON.stringify({ error: 'Administrator privileges required.' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  return next();
});
