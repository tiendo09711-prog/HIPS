import React from 'react';

export default function StatusBadge({ value }) {
  const normalized = String(value || '').toUpperCase();
  const cls = ['badge'];
  if (['SUCCESS', 'SYNCED', 'READY', 'FINAL', 'OK'].includes(normalized)) cls.push('badge-success');
  if (['PENDING', 'DRAFT'].includes(normalized)) cls.push('badge-warn');
  if (['FAILED', 'ERROR'].includes(normalized)) cls.push('badge-danger');
  return <span className={cls.join(' ')}>{value || '-'}</span>;
}
