# Metromonial

**Connecting Hearts, Building Futures.**

A modern, privacy-first, subscription-based matrimonial platform tailored for Bangladeshi individuals and families — built with **Astro.js (SSR + Node Adapter)**, **Tailwind CSS**, **TypeScript**, **Zod**, **bcryptjs**, and a modular JSON repository layer designed for seamless migration to PostgreSQL/MySQL.

## Key Features

- **Role-Based Access Control:** Regular Users (Male/Female), Admin, and Super Admin with strict server-side authorization.
- **Strict Gender-Based Discovery:** Server-enforced opposite-gender visibility, approval gating, and block/privacy filtering across all pages and APIs.
- **7-Step Matrimonial Profile Builder:** Basic Info, Education, Profession, Family, Lifestyle, Partner Preferences, and Photos with live completion percentage and admin approval workflow.
- **Smart Match Recommendation:** Weighted two-way compatibility scoring (Age, Education, Religion, District, Marital Status, Profession, Family Background, Height).
- **Subscription & Quota Enforcement:** Free, Basic, Premium, and Platinum plans with unique profile view tracking, interest quotas, contact unlock limits, and simulated bKash/Nagad/SSLCommerz/Demo payment flow.
- **Connections & Shortlists:** Send/accept/reject/withdraw interest, automatic mutual connections, private shortlist notes, and profile visitor tracking.
- **Biodata PDF Generator:** Print-ready Bangladeshi matrimonial biodata builder with customizable privacy visibility toggles.
- **Safety & Moderation:** Profile reporting, user blocking, multi-level verification badges, privacy controls, and admin moderation queue.
- **Super Admin & Admin Panel:** Live analytics charts, profile approval queue, user/admin management, subscription plan editor, payment records, report resolution, and CMS content settings.

## Tech Stack

- **Framework:** Astro.js 5 (SSR mode with `@astrojs/node`)
- **Styling:** Tailwind CSS 4 + Custom Royal Burgundy & Warm Ivory Design System
- **Language:** TypeScript (strict)
- **Validation:** Zod
- **Security:** `bcryptjs` password hashing, HMAC-signed `HttpOnly`, `SameSite=Lax` session cookies, server-side middleware guards
- **Storage:** Atomic JSON repository layer in `/data` (abstracted behind service & repository interfaces)
- **Icons:** Lucide (`lucide-static` / inline reusable `<Icon />` component)

## Quick Start

```bash
npm install
npm run dev
```

### Demo Accounts (Seeded)

| Role | Email | Password | Notes |
|---|---|---|---|
| Super Admin | `superadmin@metromonial.com` | `Admin@123` | Full system & admin control |
| Admin | `admin@metromonial.com` | `Admin@123` | Moderation, approvals, plans |
| Male User (Premium) | `tanvir@example.com` | `User@123` | Approved profile, Premium plan |
| Female User (Premium) | `farzana@example.com` | `User@123` | Approved profile, Premium plan |
| Female User (Basic) | `nusrat@example.com` | `User@123` | Approved profile, Basic plan |
| Male User (Free) | `rafi@example.com` | `User@123` | Pending/Free testing |

## Architecture Documentation

See [docs/SYSTEM_DESIGN.md](docs/SYSTEM_DESIGN.md) for the complete system architecture, design tokens, API contracts, and data schemas.
