'use client';

import { useEffect, useState } from 'react';

type BillingUnit = 'FIXED' | 'HOURS' | 'DAYS';

interface LiveSurchargeTimerProps {
  billingUnit: BillingUnit;
  startedAt: string | Date;
  endedAt?: string | Date | null;
  isTimerActive: boolean;
  unitPrice?: number;
  costPrice?: number;
  source: 'CONDUCTOR' | 'TORRE';
  onStop?: () => void;
  onValue?: () => void;
}

function formatDuration(totalSeconds: number): string {
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (value: number) => String(value).padStart(2, '0');
  return days > 0
    ? `${pad(days)}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`
    : `${pad(Math.floor(totalSeconds / 3_600))}h ${pad(minutes)}m ${pad(seconds)}s`;
}

export function LiveSurchargeTimer({
  billingUnit,
  startedAt,
  endedAt,
  isTimerActive,
  unitPrice = 0,
  costPrice = 0,
  source,
  onStop,
  onValue,
}: LiveSurchargeTimerProps) {
  const [now, setNow] = useState(() => Date.now());
  const startTime = new Date(startedAt).getTime();
  const endTime = endedAt ? new Date(endedAt).getTime() : now;
  const elapsedMilliseconds = Math.max(0, endTime - startTime);
  const elapsedSeconds = Math.floor(elapsedMilliseconds / 1000);
  const divisor = billingUnit === 'DAYS' ? 86_400_000 : 3_600_000;
  const billingUnits = Math.max(1, Math.ceil(elapsedMilliseconds / divisor));
  const unitLabel = billingUnit === 'DAYS' ? 'día' : 'hora';
  const dateFormatter = new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  useEffect(() => {
    if (!isTimerActive) return;
    const timerId = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timerId);
  }, [isTimerActive]);

  if (billingUnit === 'FIXED') return null;

  return (
    <div
      style={{
        display: 'grid',
        gap: 5,
        padding: 9,
        border: '1px solid #bfdbfe',
        borderRadius: 8,
        background: '#eff6ff',
        color: '#1e3a8a',
        fontSize: 12,
      }}
    >
      <strong>
        Inició: {dateFormatter.format(new Date(startedAt))} ·{' '}
        {source === 'CONDUCTOR' ? 'Reportado por conductor' : 'Agregado en torre'}
      </strong>
      <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>
        {formatDuration(elapsedSeconds)}
      </span>
      <span
        style={{
          width: 'fit-content',
          padding: '3px 8px',
          borderRadius: 999,
          background: isTimerActive ? '#dbeafe' : '#dcfce7',
          color: isTimerActive ? '#1d4ed8' : '#166534',
          fontWeight: 700,
        }}
      >
        {isTimerActive
          ? `${billingUnits} ${unitLabel}${billingUnits === 1 ? '' : 's'} en curso`
          : `${billingUnits} ${unitLabel}${billingUnits === 1 ? '' : 's'} liquidado${billingUnits === 1 ? '' : 's'}`}
      </span>
      <span>
        {isTimerActive ? 'Acumulado' : 'Total liquidado'}: $
        {(billingUnits * unitPrice).toLocaleString('es-CO')}
        {costPrice > 0 &&
          ` · Costo: $${(billingUnits * costPrice).toLocaleString('es-CO')}`}
      </span>
      {endedAt && (
        <strong>Fin: {dateFormatter.format(new Date(endedAt))}</strong>
      )}
      <div style={{ display: 'flex', gap: 8 }}>
        {isTimerActive && onStop && (
          <button type="button" onClick={onStop}>
            Detener reloj
          </button>
        )}
        {onValue && (
          <button type="button" onClick={onValue}>
            Valorar ahora
          </button>
        )}
      </div>
    </div>
  );
}
