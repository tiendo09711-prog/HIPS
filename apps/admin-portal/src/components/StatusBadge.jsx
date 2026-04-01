import React from 'react';

export default function StatusBadge({ value }) {
  const normalized = String(value || '').toUpperCase();
  const cls = ['badge'];
  if (['ACTIVE', 'PUBLISHED', 'OPEN', 'PAID'].includes(normalized)) cls.push('badge-success');
  if (['DRAFT', 'PENDING'].includes(normalized)) cls.push('badge-warn');
  if (['BLOCKED', 'CLOSED', 'FAILED', 'CANCELLED', 'NO_SHOW'].includes(normalized)) cls.push('badge-danger');
  return <span className={cls.join(' ')}>{value || '-'}</span>;
}
