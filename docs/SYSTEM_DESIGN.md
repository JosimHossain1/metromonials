# Metromonial — System Design & Architecture Specification

## 1. Visual Design System (Royal Burgundy & Warm Ivory)

Derived directly from the 3 reference UI designs (Landing Page, User Dashboard, Admin Dashboard):

### Color Palette
| Token | Hex | Usage |
|---|---|---|
| `--color-burgundy-950` | `#4A0D1C` | Deep sidebar bottom gradient, dark accents |
| `--color-burgundy-900` | `#5F1326` | Sidebar top gradient, dark banners |
| `--color-burgundy-800` | `#7A1C34` | Primary brand burgundy, solid CTA buttons, headings |
| `--color-burgundy-700` | `#922541` | Hover states, active pills, progress bar fill |
| `--color-burgundy-600` | `#B03A56` | Secondary rose highlights, chart stroke |
| `--color-blush-200` | `#F1DCE0` | Subtle borders, dividers, chart area fade |
| `--color-blush-100` | `#F8ECEA` | Feature cards, stat pill backgrounds, tinted KPI cards |
| `--color-cream-100` | `#FAF5F1` | Global page background canvas |
| `--color-cream-50` | `#FDFBF9` | Elevated card background tint |
| `--color-surface` | `#FFFFFF` | Primary cards, modals, search bar |
| `--color-gold-600` | `#B8862B` | Gold icons, verified checks |
| `--color-gold-500` | `#D4A543` | "Most Popular" badge, "Active" pill, pending chart slice |
| `--color-gold-100` | `#FBF3E0` | Gold soft badge background |
| `--color-ink-900` | `#2B141A` | Primary headings & high-contrast text |
| `--color-ink-600` | `#634B51` | Body copy & descriptions |
| `--color-ink-400` | `#917A80` | Captions, metadata, timestamps |
| `--color-success-600` | `#1F8A5B` | Approved status, positive trends |
| `--color-success-100` | `#E6F6EE` | Approved badge background |
| `--color-danger-600` | `#C9364E` | Reject actions, warnings, badge dots |
| `--color-danger-100` | `#FDECEF` | Reject badge background |

### Typography
- **Display / Headings / Brand:** `Playfair Display` (weights 500, 600, 700 + italic for editorial emphasis such as *"Life Partner"*)
- **UI / Body / Data:** `Plus Jakarta Sans` (weights 400, 500, 600, 700)

### Component Radii & Elevation
- **Cards:** `rounded-2xl` (16px) or `rounded-3xl` (24px) with `1px solid #F0E4E1` and soft warm shadow `0 8px 30px -12px rgba(95, 19, 38, 0.08)`
- **Pills & Buttons:** `rounded-full` for primary/secondary actions and badges; `rounded-xl` for form inputs and sidebar nav items
- **Sidebar:** Fixed 260px deep burgundy gradient (`linear-gradient(180deg, #6E162B 0%, #4A0D1C 100%)`) with decorative botanical watermark at bottom-left

---

## 2. Application Architecture (Layered SSR)

```text
Browser / Client
       │
       ▼
Astro Middleware (src/middleware.ts)
  ├── Parse & verify signed HttpOnly session cookie
  ├── Attach locals.user, locals.profile, locals.subscription
  └── Enforce route guards: /dashboard/* (auth), /admin/* (admin|super_admin)
       │
       ├──► Astro SSR Pages (src/pages/**)
       │      └── Composed of reusable UI components (src/components/**)
       │
       └──► Astro API Endpoints (src/pages/api/**)
              └── Zod validation → Service Layer → Repository Layer
                     │
                     ▼
              Services (src/services/*)
                ├── AuthService (register, login, sessions, password hashing)
                ├── ProfileService (CRUD, completion score, approval, gender filter)
                ├── SubscriptionService (plans, active sub, quota check, demo payment)
                ├── MatchingService (bidirectional weighted match score)
                ├── InterestService (send, accept, reject, withdraw, mutual connections)
                ├── InteractionService (shortlists, profile views, contact unlocks)
                ├── SafetyService (reports, blocks, privacy, admin moderation)
                ├── NotificationService (in-app alerts, read state)
                └── AdminService (analytics, user/admin mgmt, CMS settings)
                     │
                     ▼
              Atomic JSON Storage (src/lib/json-storage.ts)
                └── Per-file async mutex queue + atomic temp-file rename
                     │
                     ▼
              /data/*.json (15 isolated collections outside /public)
```

---

## 3. Data Collections (`/data`)

1. `users.json` — Auth accounts (`id`, `name`, `email`, `phone`, `passwordHash`, `gender`, `dateOfBirth`, `religion`, `role`, `status`, `verifications`, `privacy`, `createdAt`, `lastLoginAt`)
2. `profiles.json` — 7-step matrimonial profiles (`id`, `userId`, `profileCreatedBy`, `basicInfo`, `education`, `profession`, `family`, `lifestyle`, `partnerPreferences`, `photos`, `approvalStatus`, `rejectionReason`, `isFeatured`, `completionScore`, `visibility`, `createdAt`, `updatedAt`)
3. `subscription-plans.json` — Configurable Free, Basic, Premium, Platinum plans with price, duration, limits, features, active state
4. `subscriptions.json` — User active/expired subscriptions with usage counters & viewed profile IDs array (for unique-view counting)
5. `payments.json` — Pending/success/failed payment records (demo/bKash/Nagad/SSLCommerz simulation)
6. `interests.json` — Sent/received interest requests (`pending`, `accepted`, `rejected`, `withdrawn`)
7. `connections.json` — Mutual connections unlocked when an interest is accepted
8. `shortlists.json` — Saved profiles with private personal notes
9. `profile-views.json` — Unique profile visit logs (powers "Profile Visitors" & unique quota tracking)
10. `contact-unlocks.json` — Unlocked contact records per user/target pair
11. `notifications.json` — Typed user/admin notifications with read flag and target link
12. `reports.json` — Reported profiles with reason, details, status, and admin resolution note
13. `blocks.json` — Bidirectional user block pairs
14. `messages.json` — Controlled Phase-2 connection messages (optional lightweight inbox for connected pairs)
15. `settings.json` — Site-wide CMS content (banners, stats, testimonials, FAQs, about, contact, legal pages, system flags)

---

## 4. Core Business Rules (Server-Enforced)

### 4.1 Gender & Approval Visibility Rule
Every profile discovery list, smart match list, profile detail page (`/dashboard/profile/[id]`), and API response runs through `ProfileService.assertCanViewProfile(viewer, targetProfile)`:
- `viewer.role` in `['admin', 'super_admin']` → allowed.
- `targetProfile.userId === viewer.id` → allowed (self-view only on own profile route, excluded from discovery).
- Otherwise:
  - `targetProfile.approvalStatus === 'approved'`
  - `targetProfile.visibility !== 'hidden'`
  - `targetUser.status === 'active'`
  - `targetProfile.gender !== viewer.gender`
  - Neither user has blocked the other.

### 4.2 Subscription Quota Enforcement
- **Profile Views:** Unique per billing cycle. If `targetProfileId` is already in `subscription.viewedProfileIds`, viewing again costs `0` quota. Otherwise requires `usage.profileViews < plan.limits.profileViews`.
- **Interests:** Sending interest requires `usage.interests < plan.limits.interests`.
- **Contact Unlocks:** Unlocking phone/email/WhatsApp requires:
  1. Target user's privacy allows contact unlocking (or mutual connection if configured).
  2. Not already unlocked (re-viewing unlocked contact costs `0`).
  3. `usage.contactUnlocks < plan.limits.contactUnlocks`.
- **Privacy Stripping:** `phone`, `email`, `whatsapp`, and `passwordHash` are NEVER returned in public/discovery/preview payloads unless explicitly unlocked or requested by Admin.

### 4.3 Smart Match Algorithm (100 Points)
Evaluates bidirectional compatibility (average of A→B and B→A where both have preferences):
- Age compatibility: **20%**
- Education match: **15%**
- Religion match: **15%**
- District / Location: **10%**
- Marital status: **10%**
- Profession: **10%**
- Family background / financial status: **10%**
- Height compatibility: **10%**

---

## 5. Reusable Component Architecture

- `src/components/common/`: `BrandLogo.astro`, `Icon.astro`, `Button.astro`, `Badge.astro`, `StatCard.astro`, `EmptyState.astro`, `Modal.astro`, `ToastContainer.astro`
- `src/components/layout/`: `Navbar.astro`, `Footer.astro`, `DashboardSidebar.astro`, `DashboardHeader.astro`, `AdminSidebar.astro`, `AdminHeader.astro`
- `src/components/landing/`: `HeroSection.astro`, `TrustStats.astro`, `WhyMetromonial.astro`, `FeaturedProfiles.astro`, `HowItWorks.astro`, `PricingSection.astro`, `SmartMatchSection.astro`, `SuccessStories.astro`, `SafetySection.astro`, `FaqSection.astro`, `AppBannerCta.astro`
- `src/components/profile/`: `ProfileCard.astro`, `MatchCard.astro`, `ProfileCompletionCard.astro`, `VerificationBadges.astro`, `ProfileWizardForm.astro`, `BiodataSheet.astro`
- `src/components/subscription/`: `PlanCard.astro`, `MembershipSummaryCard.astro`, `CheckoutModal.astro`
- `src/components/admin/`: `RegistrationChart.astro`, `ProfileStatusDonut.astro`, `PendingApprovalList.astro`, `RecentSubscriptionsList.astro`

---

## 6. Security Model

- Passwords hashed with `bcryptjs` (salt rounds: 10). Never logged or returned.
- Session token: HMAC-SHA256 signed payload (`userId`, `role`, `exp`, `nonce`) stored in `HttpOnly`, `SameSite=Lax`, `Path=/` cookie.
- Input validation on every POST/PUT/PATCH/DELETE API via `zod`.
- File uploads validated for MIME type (`image/jpeg`, `image/png`, `image/webp`) and size (<= 3MB), stored safely with sanitized UUID filenames in `public/uploads/profiles/`.
- All JSON storage lives in `/data/` (outside `public/`), never served statically.
