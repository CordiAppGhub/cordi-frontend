'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy, ExternalLink, ReceiptText } from 'lucide-react';
import { Button } from '@/components/atoms/button/button';
import { useAuthStore } from '@/store/use-auth.store';
import type { Operation } from '@/types/operation-types';
import {
  financeService,
  type ClientBillingStatus,
  type CreateFinancialMovementInput,
  type FinancialMovementType,
  type SettlementStatus,
} from '@/services/finance.service';
import { showToast } from '@/utils/alerts';
import styles from './operation-finance-panel.module.css';

const MOVEMENT_TYPES: Array<{ value: FinancialMovementType; label: string }> = [
  { value: 'ANTICIPO_TRANSFERENCIA', label: 'Anticipo por transferencia' },
  { value: 'VALE_COMBUSTIBLE', label: 'Vale de combustible' },
  { value: 'PEAJES', label: 'Peajes' },
  { value: 'VIATICOS', label: 'Viáticos' },
  { value: 'DESCUENTO', label: 'Descuento' },
  { value: 'OTRO_GASTO', label: 'Otro gasto' },
];

const MOVEMENT_STATUS_LABELS: Record<string, string> = {
  PENDIENTE: 'Pendiente',
  APROBADO: 'Aprobado',
  ANULADO: 'Anulado',
};

const SETTLEMENT_STATUS_LABELS: Record<SettlementStatus, string> = {
  SIN_LIQUIDAR: 'Sin liquidar',
  LISTO_PARA_LIQUIDAR: 'Listo para liquidar',
  LIQUIDADO: 'Liquidado',
  PAGADO: 'Pagado',
};

const BILLING_STATUSES: Array<{
  value: Exclude<ClientBillingStatus, 'PENDIENTE_FACTURAR'>;
  label: string;
}> = [
  { value: 'PREFACTURADO', label: 'Prefacturado' },
  { value: 'FACTURADO', label: 'Facturado' },
  { value: 'COBRADO', label: 'Cobrado' },
];

const formatCurrency = (amount: number) =>
  `$ ${amount.toLocaleString('es-CO', {
    maximumFractionDigits: 0,
  })}`;

const formatDate = (date: string) =>
  new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(date));

export function OperationFinancePanel({
  operation,
}: {
  operation: Operation;
}) {
  const isAdmin = useAuthStore((state) => state.user?.role === 'ADMIN');
  const queryClient = useQueryClient();
  const movementKey = ['operation-financial-movements', operation.id] as const;
  const summaryKey = ['operation-financial-summary', operation.id] as const;
  const movementsQuery = useQuery({
    queryKey: movementKey,
    queryFn: () => financeService.getMovements(operation.id),
  });
  const summaryQuery = useQuery({
    queryKey: summaryKey,
    queryFn: () => financeService.getOperationSummary(operation.id),
    enabled: isAdmin,
  });
  const [type, setType] = useState<FinancialMovementType>(
    'ANTICIPO_TRANSFERENCIA',
  );
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [affectsDriverSettlement, setAffectsDriverSettlement] = useState(
    operation.vehicle ? operation.vehicle.ownershipType !== 'PROPIO' : false,
  );
  const [receipt, setReceipt] = useState<File | null>(null);
  const [approveImmediately, setApproveImmediately] = useState(false);
  const [allowOverdraft, setAllowOverdraft] = useState(false);
  const [settlementStatus, setSettlementStatus] =
    useState<'LIQUIDADO' | 'PAGADO'>('LIQUIDADO');
  const [paymentReceipt, setPaymentReceipt] = useState<File | null>(null);
  const [billingStatus, setBillingStatus] =
    useState<Exclude<ClientBillingStatus, 'PENDIENTE_FACTURAR'>>('PREFACTURADO');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [remesaNumber, setRemesaNumber] = useState('');
  const summary = summaryQuery.data;

  useEffect(() => {
    setAffectsDriverSettlement(
      operation.vehicle ? operation.vehicle.ownershipType !== 'PROPIO' : false,
    );
  }, [operation.id, operation.vehicle?.ownershipType]);

  useEffect(() => {
    if (!summary) return;
    setInvoiceNumber(summary.operation.syscomInvoiceNumber ?? '');
    setRemesaNumber(summary.operation.syscomRemesaNumber ?? '');
    if (summary.operation.clientBillingStatus !== 'PENDIENTE_FACTURAR') {
      setBillingStatus(summary.operation.clientBillingStatus);
    }
  }, [summary]);

  const invalidateFinance = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: movementKey }),
      queryClient.invalidateQueries({ queryKey: summaryKey }),
      queryClient.invalidateQueries({ queryKey: ['finance-summary'] }),
      queryClient.invalidateQueries({
        queryKey: ['trafico-detail', operation.id],
      }),
    ]);
  };

  const createMovementMutation = useMutation({
    mutationFn: (input: CreateFinancialMovementInput) =>
      financeService.createMovement(operation.id, input),
    onSuccess: async () => {
      setAmount('');
      setDescription('');
      setReferenceNumber('');
      setReceipt(null);
      setApproveImmediately(false);
      await invalidateFinance();
      showToast.success('El anticipo o gasto quedó registrado.');
    },
    onError: (error: unknown) =>
      showToast.error(error, 'No se pudo registrar el movimiento.'),
  });
  const approveMutation = useMutation({
    mutationFn: ({ id, allow }: { id: number; allow: boolean }) =>
      financeService.approveMovement(id, allow),
    onSuccess: async () => {
      await invalidateFinance();
      showToast.success('Movimiento aprobado.');
    },
    onError: (error: unknown) =>
      showToast.error(error, 'No se pudo aprobar el movimiento.'),
  });
  const voidMutation = useMutation({
    mutationFn: (id: number) => financeService.voidMovement(id),
    onSuccess: async () => {
      await invalidateFinance();
      showToast.success('Movimiento anulado.');
    },
    onError: (error: unknown) =>
      showToast.error(error, 'No se pudo anular el movimiento.'),
  });
  const settleMutation = useMutation({
    mutationFn: () =>
      financeService.settleDriver(
        operation.id,
        settlementStatus,
        paymentReceipt,
      ),
    onSuccess: async () => {
      setPaymentReceipt(null);
      await invalidateFinance();
      showToast.success(
        settlementStatus === 'PAGADO'
          ? 'Pago registrado con soporte.'
          : 'Liquidación del viaje registrada.',
      );
    },
    onError: (error: unknown) =>
      showToast.error(error, 'No se pudo liquidar el viaje.'),
  });
  const billingMutation = useMutation({
    mutationFn: () =>
      financeService.updateBillingStatus(operation.id, {
        status: billingStatus,
        syscomInvoiceNumber: invoiceNumber,
        syscomRemesaNumber: remesaNumber,
      }),
    onSuccess: async () => {
      await invalidateFinance();
      showToast.success('Datos de facturación actualizados.');
    },
    onError: (error: unknown) =>
      showToast.error(error, 'No se pudieron guardar los datos de Syscom.'),
  });

  const handleCreateMovement = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      showToast.error('Ingresa un monto mayor que cero.');
      return;
    }
    createMovementMutation.mutate({
      type,
      amount: parsedAmount,
      description: description.trim(),
      referenceNumber: referenceNumber.trim() || undefined,
      affectsDriverSettlement,
      approveImmediately: isAdmin && approveImmediately,
      allowOverdraft: isAdmin && allowOverdraft,
      receipt,
    });
  };

  const copyToClipboard = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      showToast.success(`${label} copiado.`);
    } catch (error: unknown) {
      showToast.error(error, `No se pudo copiar ${label.toLowerCase()}.`);
    }
  };

  const currentSettlementStatus =
    summary?.operation.driverSettlementStatus ??
    operation.driverSettlementStatus ??
    'SIN_LIQUIDAR';
  const isSettled =
    currentSettlementStatus === 'LIQUIDADO' ||
    currentSettlementStatus === 'PAGADO';
  const effectiveBillingStatus =
    summary?.operation.clientBillingStatus ?? 'PENDIENTE_FACTURAR';
  const syscomValues = [
    { label: 'NIT cliente', value: operation.client?.nit ?? '' },
    { label: 'Placa cabezote', value: operation.vehicle?.plate ?? '' },
    { label: 'Placa tráiler', value: operation.trailer?.plate ?? '' },
    { label: 'Contenedor', value: operation.containerNumber ?? '' },
    {
      label: 'Flete base',
      value: String(summary?.operation.fleteBaseCliente ?? ''),
    },
    {
      label: 'Total recargos',
      value: String(summary?.totals.totalRecargosCliente ?? ''),
    },
  ];

  return (
    <div className={styles.panel}>
      {isAdmin && (
        <section className={styles.kpiGrid} aria-label="Resumen financiero">
          <Kpi
            label="Ingreso cliente"
            value={summary ? formatCurrency(summary.totals.totalIngresosCliente) : '—'}
          />
          <Kpi
            label="Flete vehículo"
            value={summary ? formatCurrency(summary.totals.totalFleteVehiculo) : '—'}
          />
          <Kpi
            label="Anticipos / gastos"
            value={
              summary
                ? formatCurrency(
                    summary.totals.totalAnticiposDescontables +
                      summary.totals.totalGastosOperativos,
                  )
                : '—'
            }
          />
          <Kpi
            label="Saldo neto a pagar"
            value={summary ? formatCurrency(summary.totals.saldoNetoVehiculo) : '—'}
          />
          <Kpi
            label="Utilidad neta"
            value={
              summary
                ? `${formatCurrency(summary.totals.utilidadBrutaOperacion)} · ${summary.totals.margenPorcentaje.toLocaleString('es-CO')}%`
                : '—'
            }
          />
        </section>
      )}

      {isAdmin && summaryQuery.isError && (
        <p className={styles.error} role="alert">
          No se pudo cargar el resumen financiero. Actualiza la pestaña para reintentar.
        </p>
      )}

      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <div>
            <h3>Anticipos y gastos de ruta</h3>
            <p>Registra movimientos con soporte y consulta su estado.</p>
          </div>
        </div>

        {movementsQuery.isError && (
          <p className={styles.error} role="alert">
            No se pudo cargar el historial financiero.
          </p>
        )}
        {movementsQuery.isLoading ? (
          <p className={styles.muted}>Cargando movimientos…</p>
        ) : (movementsQuery.data?.length ?? 0) === 0 ? (
          <p className={styles.muted}>Aún no hay anticipos ni gastos registrados.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Fecha / tipo</th>
                  <th>Detalle</th>
                  <th>Monto</th>
                  <th>Estado</th>
                  <th>Soporte</th>
                  {isAdmin && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {movementsQuery.data?.map((movement) => (
                  <tr key={movement.id}>
                    <td>
                      <strong>{MOVEMENT_TYPES.find((item) => item.value === movement.type)?.label ?? movement.type}</strong>
                      <small>{formatDate(movement.movementDate)}</small>
                    </td>
                    <td>
                      {movement.description}
                      {movement.referenceNumber && (
                        <small>Ref. {movement.referenceNumber}</small>
                      )}
                    </td>
                    <td>{formatCurrency(movement.amount)}</td>
                    <td>
                      <span className={`${styles.status} ${styles[movement.status.toLowerCase()]}`}>
                        {MOVEMENT_STATUS_LABELS[movement.status]}
                      </span>
                    </td>
                    <td>
                      {movement.receiptUrl ? (
                        <a
                          className={styles.receiptLink}
                          href={movement.receiptUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <ExternalLink size={14} /> Ver
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                    {isAdmin && (
                      <td>
                        {movement.status !== 'ANULADO' && !isSettled && (
                          <div className={styles.actions}>
                            {movement.status === 'PENDIENTE' && (
                              <Button
                                type="button"
                                variant="secondary"
                                disabled={approveMutation.isPending || voidMutation.isPending}
                                onClick={() =>
                                  approveMutation.mutate({
                                    id: movement.id,
                                    allow: allowOverdraft,
                                  })
                                }
                              >
                                <Check size={14} /> Aprobar
                              </Button>
                            )}
                            <Button
                              type="button"
                              variant="secondary"
                              disabled={approveMutation.isPending || voidMutation.isPending}
                              onClick={() => voidMutation.mutate(movement.id)}
                            >
                              Anular
                            </Button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className={styles.section}>
        <h3>Registrar anticipo o gasto</h3>
        {isSettled && (
          <p className={styles.notice}>
            La operación ya está liquidada; no admite nuevos movimientos.
          </p>
        )}
        <form className={styles.form} onSubmit={handleCreateMovement}>
          <label>
            Tipo de movimiento
            <select
              value={type}
              onChange={(event) =>
                setType(event.target.value as FinancialMovementType)
              }
              disabled={isSettled}
            >
              {MOVEMENT_TYPES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Monto (COP)
            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              disabled={isSettled}
            />
          </label>
          <label className={styles.wideField}>
            Descripción
            <input
              type="text"
              minLength={3}
              maxLength={500}
              required
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              disabled={isSettled}
            />
          </label>
          <label>
            Número de comprobante / vale
            <input
              type="text"
              maxLength={100}
              value={referenceNumber}
              onChange={(event) => setReferenceNumber(event.target.value)}
              disabled={isSettled}
            />
          </label>
          <label>
            Soporte (imagen o PDF)
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(event) =>
                setReceipt(event.target.files?.[0] ?? null)
              }
              disabled={isSettled}
            />
          </label>
          <label className={styles.checkField}>
            <input
              type="checkbox"
              checked={affectsDriverSettlement}
              onChange={(event) =>
                setAffectsDriverSettlement(event.target.checked)
              }
              disabled={isSettled}
            />
            Descontar de liquidación del vehículo
          </label>
          {isAdmin && (
            <div className={styles.checkGroup}>
              <label className={styles.checkField}>
                <input
                  type="checkbox"
                  checked={approveImmediately}
                  onChange={(event) =>
                    setApproveImmediately(event.target.checked)
                  }
                  disabled={isSettled}
                />
                Aprobar inmediatamente
              </label>
              <label className={styles.checkField}>
                <input
                  type="checkbox"
                  checked={allowOverdraft}
                  onChange={(event) => setAllowOverdraft(event.target.checked)}
                  disabled={isSettled || !approveImmediately}
                />
                Autorizar sobregiro
              </label>
            </div>
          )}
          <div className={styles.formActions}>
            <Button
              type="submit"
              disabled={isSettled || createMovementMutation.isPending}
            >
              {createMovementMutation.isPending
                ? 'Guardando…'
                : 'Registrar movimiento'}
            </Button>
          </div>
        </form>
      </section>

      {isAdmin && (
        <>
          <section className={styles.section}>
            <div className={styles.sectionHeading}>
              <div>
                <h3>Liquidación del viaje</h3>
                <p>
                  Estado:{' '}
                  {summary
                    ? SETTLEMENT_STATUS_LABELS[
                        summary.operation.driverSettlementStatus
                      ]
                    : 'Cargando…'}
                </p>
              </div>
              <strong className={styles.settlementAmount}>
                {summary ? formatCurrency(summary.totals.saldoNetoVehiculo) : '—'}
              </strong>
            </div>
            {!isSettled && (
              <div className={styles.settlementControls}>
                <label>
                  Acción
                  <select
                    value={settlementStatus}
                    onChange={(event) =>
                      setSettlementStatus(
                        event.target.value as 'LIQUIDADO' | 'PAGADO',
                      )
                    }
                  >
                    <option value="LIQUIDADO">Liquidar viaje</option>
                    <option value="PAGADO">Registrar pago final</option>
                  </select>
                </label>
                {settlementStatus === 'PAGADO' && (
                  <label>
                    Comprobante de pago (imagen o PDF)
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      required
                      onChange={(event) =>
                        setPaymentReceipt(event.target.files?.[0] ?? null)
                      }
                    />
                  </label>
                )}
                <Button
                  type="button"
                  disabled={
                    settleMutation.isPending ||
                    (settlementStatus === 'PAGADO' && !paymentReceipt)
                  }
                  onClick={() => settleMutation.mutate()}
                >
                  {settleMutation.isPending
                    ? 'Procesando…'
                    : 'Liquidar viaje / Registrar pago'}
                </Button>
              </div>
            )}
            {summary?.operation.driverSettlementReceiptUrl && (
              <a
                className={styles.receiptLink}
                href={summary.operation.driverSettlementReceiptUrl}
                target="_blank"
                rel="noreferrer"
              >
                <ReceiptText size={15} /> Ver comprobante de pago
              </a>
            )}
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHeading}>
              <div>
                <h3>Datos para Syscom</h3>
                <p>
                  Facturación actual:{' '}
                  {effectiveBillingStatus.replace(/_/g, ' ')}
                </p>
              </div>
            </div>
            <div className={styles.copyGrid}>
              {syscomValues.map((item) => (
                <button
                  type="button"
                  key={item.label}
                  className={styles.copyItem}
                  disabled={!item.value}
                  onClick={() =>
                    void copyToClipboard(item.label, item.value)
                  }
                >
                  <span>{item.label}</span>
                  <strong>{item.value || 'Sin dato'}</strong>
                  <Copy size={14} />
                </button>
              ))}
            </div>
            <div className={styles.billingForm}>
              <label>
                Estado de facturación
                <select
                  value={billingStatus}
                  onChange={(event) =>
                    setBillingStatus(
                      event.target.value as Exclude<
                        ClientBillingStatus,
                        'PENDIENTE_FACTURAR'
                      >,
                    )
                  }
                >
                  {BILLING_STATUSES.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Número de remesa Syscom
                <input
                  value={remesaNumber}
                  onChange={(event) => setRemesaNumber(event.target.value)}
                  maxLength={100}
                />
              </label>
              <label>
                Número de factura Syscom
                <input
                  value={invoiceNumber}
                  onChange={(event) => setInvoiceNumber(event.target.value)}
                  maxLength={100}
                />
              </label>
              <Button
                type="button"
                disabled={billingMutation.isPending}
                onClick={() => billingMutation.mutate()}
              >
                Guardar datos de facturación
              </Button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <article className={styles.kpi}>
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}
