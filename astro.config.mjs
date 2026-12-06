import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';
import tailwindcss from '@tailwindcss/vite';

const DATA_FILES = [
  'data/blocks.json',
  'data/connections.json',
  'data/contact-unlocks.json',
  'data/interests.json',
  'data/messages.json',
  'data/notifications.json',
  'data/payments.json',
  'data/profile-views.json',
  'data/profiles.json',
  'data/reports.json',
  'data/settings.json',
  'data/shortlists.json',
  'data/subscription-plans.json',
  'data/subscriptions.json',
  'data/users.json',
];

export default defineConfig({
  output: 'server',
  adapter: vercel({
    includeFiles: DATA_FILES,
  }),
  security: {
    checkOrigin: false,
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
