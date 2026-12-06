import crypto from 'node:crypto';
import type { MaritalStatus } from '../types/models';
import { HEIGHT_OPTIONS } from './constants';

export function generateId(prefix: string): string {
  const num = crypto.randomInt(100000, 999999);
  return `${prefix}-${num}`;
}

export function calculateAge(dateOfBirth?: string): number {
  if (!dateOfBirth) return 25;
  const dob = new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime())) return 25;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) {
    age--;
  }
  return Math.max(18, age);
}

export function cmToHeightLabel(cm?: number): string {
  if (!cm) return '5\' 5"';
  const closest = HEIGHT_OPTIONS.reduce((prev, curr) =>
    Math.abs(curr.cm - cm) < Math.abs(prev.cm - cm) ? curr : prev,
  );
  return closest.label;
}

export function formatBDT(amount: number): string {
  return `৳${new Intl.NumberFormat('en-IN').format(amount)}`;
}

export function formatDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function timeAgo(iso?: string): string {
  if (!iso) return 'Just now';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs > 1 ? 's' : ''} ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days} day${days > 1 ? 's' : ''} ago`;
  return formatDate(iso);
}

export function formatMaritalStatus(status?: MaritalStatus | string): string {
  switch (status) {
    case 'never_married':
      return 'Never Married';
    case 'divorced':
      return 'Divorced';
    case 'widowed':
      return 'Widowed';
    case 'annulled':
      return 'Annulled';
    default:
      return 'Never Married';
  }
}

export function capitalize(str?: string): string {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function maskEmail(email: string): string {
  const [name, domain] = email.split('@');
  if (!domain) return '***';
  return `${name.slice(0, 2)}***@${domain}`;
}

export function maskPhone(phone: string): string {
  if (phone.length < 6) return '***********';
  return `${phone.slice(0, 3)}****${phone.slice(-3)}`;
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
