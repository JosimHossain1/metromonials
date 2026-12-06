/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />

import type { UserPublic, Profile, SubscriptionWithPlan } from './types/models';

declare global {
  namespace App {
    interface Locals {
      user: UserPublic | null;
      profile: Profile | null;
      subscription: SubscriptionWithPlan | null;
      unreadNotifications: number;
      pendingReceivedInterests: number;
    }
  }
}
