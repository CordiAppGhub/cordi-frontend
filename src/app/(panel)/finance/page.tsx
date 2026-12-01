'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Printer, Search } from 'lucide-react';
import { Button } from '@/components/atoms/button/button';
import { financeService } from '@/services/finance.service';
import type {
  ClientBillingStatus,
  FinanceOperationSummary,
  FinanceSummary,
  FinanceSummaryFilters,
  SettlementStatus,
} from '@/services/finance.service';
import { useAuthStore } from '@/store/use-auth.store';
import { showToast } from '@/utils/alerts';
import styles from './finance.module.css';

type BillingStatusInput = Exclude<
  ClientBillingStatus,
  'PENDIENTE_FACTURAR'
>;
type PrintableSettlement = FinanceSummary['byVehicle'][number];

const BILLING_STATUSES: Array<{ value: BillingStatusInput; label: string }> = [
  { value: 'PREFACTURADO', label: 'Prefacturado' },
  { value: 'FACTURADO', label: 'Facturado' },
  { value: 'COBRADO', label: 'Cobrado' },
];

const formatCurrency = (value: number) =>
  `$ ${value.toLocaleString('es-CO', { maximumFractionDigits: 0 })}`;

const SETTLEMENT_LABELS: Record<SettlementStatus, string> = {
  SIN_LIQUIDAR: 'Sin liquidar',
  LISTO_PARA_LIQUIDAR: 'Listo para liquidar',
  LIQUIDADO: 'Liquidado',
  PAGADO: 'Pagado',
};

const BILLING_LABELS: Record<ClientBillingStatus, string> = {
  PENDIENTE_FACTURAR: 'Pendiente por facturar',
  PREFACTURADO: 'Prefacturado',
  FACTURADO: 'Facturado',
  COBRADO: 'Cobrado',
};

export default function FinancePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, isLoading: isAuthLoading } = useAuthStore();
  const isAdmin = user?.role === 'ADMIN';
  const [activeTab, setActiveTab] = useState<'settlements' | 'billing'>(
    'settlements',
  );
  const [filterInputs, setFilterInputs] = useState({
    dateFrom: '',
    dateTo: '',
    clientId: '',
    vehicleId: '',
    plate: '',
    settlementStatus: '',
    billingStatus: '',
  });
  const [filters, setFilters] = useState<FinanceSummaryFilters>({});
  const [printSettlement, setPrintSettlement] =
    useState<PrintableSettlement | null>(null);

  useEffect(() => {
    if (!isAuthLoading && !isAdmin) router.replace('/dashboard');
  }, [isAdmin, isAuthLoading, router]);

  useEffect(() => {
    if (!printSettlement) return;
    window.print();
    setPrintSettlement(null);
  }, [printSettlement]);

  const summaryQuery = useQuery({
    queryKey: ['finance-summary', filters],
    queryFn: () => financeService.getSummary(filters),
    enabled: isAdmin,
  });

  const billingMutation = useMutation({
    mutationFn: ({
      operationId,
      status,
      syscomInvoiceNumber,
      syscomRemesaNumber,
    }: {
      operationId: number;
      status: BillingStatusInput;
      syscomInvoiceNumber: string;
      syscomRemesaNumber: string;
    }) =>
      financeService.updateBillingStatus(operationId, {
        status,
        syscomInvoiceNumber,
        syscomRemesaNumber,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['finance-summary'] });
      showToast.success('Prefacturación actualizada.');
    },
    onError: (error: unknown) =>
      showToast.error(error, 'No se pudo actualizar la prefacturación.'),
  });

  if (isAuthLoading || !isAdmin) {
    return (
      <main className={styles.page}>
        <p className={styles.loading}>Verificando permisos de finanzas…</p>
      </main>
    );
  }

  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFilters({
      ...(filterInputs.dateFrom && { dateFrom: filterInputs.dateFrom }),
      ...(filterInputs.dateTo && { dateTo: filterInputs.dateTo }),
      ...(filterInputs.clientId && {
        clientId: Number(filterInputs.clientId),
      }),
      ...(filterInputs.vehicleId && {
        vehicleId: Number(filterInputs.vehicleId),
      }),
      ...(filterInputs.plate && { plate: filterInputs.plate.trim() }),
      ...(filterInputs.settlementStatus && {
        settlementStatus: filterInputs.settlementStatus as SettlementStatus,
      }),
      ...(filterInputs.billingStatus && {
        billingStatus: filterInputs.billingStatus as ClientBillingStatus,
      }),
    });
  };

  const summary = summaryQuery.data;
  const invoices = (summary?.operations ?? []).filter(
    (item) =>
      item.readyToInvoice &&
      item.operation.clientBillingStatus !== 'COBRADO',
  );

  const saveBilling = (
    event: FormEvent<HTMLFormElement>,
    operation: FinanceOperationSummary,
  ) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    billingMutation.mutate({
      operationId: operation.operation.id,
      status: String(formData.get('status')) as BillingStatusInput,
      syscomInvoiceNumber: String(formData.get('invoice') ?? '').trim(),
      syscomRemesaNumber: String(formData.get('remesa') ?? '').trim(),
    });
  };

  return (
    <main className={styles.page}>
      <div className={`${styles.screenOnly} ${styles.header}`}>
        <div>
          <p className={styles.eyebrow}>Torre de Control · Administración</p>
          <h1>Finanzas y Liquidaciones</h1>
          <p>Anticipos, saldos de flota y prefacturación de operaciones.</p>
        </div>
      </div>

      <form className={`${styles.filterForm} ${styles.screenOnly}`} onSubmit={applyFilters}>
        <label>
          Desde
          <input
            type="date"
            value={filterInputs.dateFrom}
            onChange={(event) =>
              setFilterInputs((state) => ({
                ...state,
                dateFrom: event.target.value,
              }))
            }
          />
        </label>
        <label>
          Hasta
          <input
            type="date"
            value={filterInputs.dateTo}
            onChange={(event) =>
              setFilterInputs((state) => ({
                ...state,
                dateTo: event.target.value,
              }))
            }
          />
        </label>
        <label>
          ID cliente
          <input
            type="number"
            min="1"
            value={filterInputs.clientId}
            onChange={(event) =>
              setFilterInputs((state) => ({
                ...state,
                clientId: event.target.value,
              }))
            }
          />
        </label>
        <label>
          ID vehículo
          <input
            type="number"
            min="1"
            value={filterInputs.vehicleId}
            onChange={(event) =>
              setFilterInputs((state) => ({
                ...state,
                vehicleId: event.target.value,
              }))
            }
          />
        </label>
        <label>
          Placa
          <input
            type="text"
            maxLength={20}
            value={filterInputs.plate}
            onChange={(event) =>
              setFilterInputs((state) => ({
                ...state,
                plate: event.target.value,
              }))
            }
          />
        </label>
        <label>
          Liquidación
          <select
            value={filterInputs.settlementStatus}
            onChange={(event) =>
              setFilterInputs((state) => ({
                ...state,
                settlementStatus: event.target.value,
              }))
            }
          >
            <option value="">Todos</option>
            {Object.entries(SETTLEMENT_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Facturación
          <select
            value={filterInputs.billingStatus}
            onChange={(event) =>
              setFilterInputs((state) => ({
                ...state,
                billingStatus: event.target.value,
              }))
            }
          >
            <option value="">Todos</option>
            {Object.entries(BILLING_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit">
          <Search size={16} /> Aplicar filtros
        </Button>
      </form>

      {summaryQuery.isError && (
        <p className={`${styles.error} ${styles.screenOnly}`} role="alert">
          No se pudo cargar el consolidado financiero. Vuelve a aplicar los filtros.
        </p>
      )}

      <section
        className={`${styles.kpis} ${styles.screenOnly}`}
        aria-label="Indicadores del período"
      >
        <Kpi
          label="Total facturable a clientes"
          value={summary ? formatCurrency(summary.totals.totalFacturableClientes) : '—'}
        />
        <Kpi
          label="Anticipos entregados"
          value={summary ? formatCurrency(summary.totals.totalAnticiposEntregados) : '—'}
        />
        <Kpi
          label="Saldo pendiente flota / terceros"
          value={summary ? formatCurrency(summary.totals.saldoPendienteFlota) : '—'}
        />
        <Kpi
          label="Utilidad operativa neta"
          value={summary ? formatCurrency(summary.totals.utilidadOperativaNeta) : '—'}
        />
      </section>

      <nav className={`${styles.tabs} ${styles.screenOnly}`} aria-label="Vistas financieras">
        <button
          type="button"
          className={activeTab === 'settlements' ? styles.activeTab : ''}
          onClick={() => setActiveTab('settlements')}
        >
          Liquidación de flota
        </button>
        <button
          type="button"
          className={activeTab === 'billing' ? styles.activeTab : ''}
          onClick={() => setActiveTab('billing')}
        >
          Prefacturación a clientes
        </button>
      </nav>

      {summaryQuery.isLoading ? (
        <p className={`${styles.loading} ${styles.screenOnly}`}>
          Cargando consolidado…
        </p>
      ) : activeTab === 'settlements' ? (
        <section className={`${styles.card} ${styles.screenOnly}`}>
          <div className={styles.cardHeading}>
            <div>
              <h2>Liquidación de vehículos y conductores</h2>
              <p>Resumen agrupado por cabezote y conductor.</p>
            </div>
          </div>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Vehículo / conductor</th>
                  <th>Operaciones</th>
                  <th>Flete base</th>
                  <th>Anticipos descontados</th>
                  <th>Saldo neto</th>
                  <th>Comprobante</th>
                </tr>
              </thead>
              <tbody>
                {(summary?.byVehicle ?? []).map((item) => (
                  <tr
                    key={`${item.vehicleId ?? 'unassigned'}:${item.driverId ?? 'unassigned'}`}
                  >
                    <td>
                      <strong>{item.plate}</strong>
                      <small>{item.driverName}</small>
                    </td>
                    <td>{item.operations}</td>
                    <td>{formatCurrency(item.fleteBase)}</td>
                    <td>{formatCurrency(item.anticiposDescontados)}</td>
                    <td>{formatCurrency(item.saldoNeto)}</td>
                    <td>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setPrintSettlement(item)}
                      >
                        <Printer size={15} /> Imprimir
                      </Button>
                    </td>
                  </tr>
                ))}
                {(summary?.byVehicle.length ?? 0) === 0 && (
                  <tr>
                    <td colSpan={6} className={styles.empty}>
                      No hay operaciones para el período seleccionado.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className={`${styles.card} ${styles.screenOnly}`}>
          <div className={styles.cardHeading}>
            <div>
              <h2>Prefacturación a clientes</h2>
              <p>
                Solo se incluyen operaciones cerradas sin recargos de tiempo abiertos.
              </p>
            </div>
          </div>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Operación / cliente</th>
                  <th>Flete + recargos</th>
                  <th>Estado</th>
                  <th>Remesa / factura Syscom</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((item) => (
                  <tr key={item.operation.id}>
                    <td>
                      <strong>#{item.operation.id}</strong>
                      <small>{item.operation.client?.razonSocial ?? 'Sin cliente'}</small>
                      <small>
                        {item.operation.vehicle?.plate ?? 'Sin vehículo'}
                        {item.operation.trailer?.plate
                          ? ` · ${item.operation.trailer.plate}`
                          : ''}
                      </small>
                    </td>
                    <td>
                      <strong>{formatCurrency(item.totals.totalIngresosCliente)}</strong>
                      <small>
                        Flete {formatCurrency(item.operation.fleteBaseCliente)} ·
                        recargos {formatCurrency(item.totals.totalRecargosCliente)}
                      </small>
                    </td>
                    <td>{BILLING_LABELS[item.operation.clientBillingStatus]}</td>
                    <td colSpan={2}>
                      <form
                        className={styles.invoiceForm}
                        onSubmit={(event) => saveBilling(event, item)}
                      >
                        <select
                          name="status"
                          defaultValue={
                            item.operation.clientBillingStatus === 'PENDIENTE_FACTURAR'
                              ? 'PREFACTURADO'
                              : item.operation.clientBillingStatus
                          }
                        >
                          {BILLING_STATUSES.map((status) => (
                            <option key={status.value} value={status.value}>
                              {status.label}
                            </option>
                          ))}
                        </select>
                        <input
                          name="remesa"
                          aria-label="Número de remesa Syscom"
                          placeholder="Remesa"
                          defaultValue={item.operation.syscomRemesaNumber ?? ''}
                        />
                        <input
                          name="invoice"
                          aria-label="Número de factura Syscom"
                          placeholder="Factura"
                          defaultValue={item.operation.syscomInvoiceNumber ?? ''}
                        />
                        <Button
                          type="submit"
                          variant="secondary"
                          disabled={billingMutation.isPending}
                        >
                          Guardar
                        </Button>
                      </form>
                    </td>
                  </tr>
                ))}
                {invoices.length === 0 && (
                  <tr>
                    <td colSpan={5} className={styles.empty}>
                      No hay operaciones cerradas listas para facturar.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {printSettlement && (
        <section className={styles.printSheet} aria-label="Comprobante de liquidación">
          <p>Corditrans · Comprobante de liquidación</p>
          <h1>{printSettlement.plate}</h1>
          <p>Conductor: {printSettlement.driverName}</p>
          <p>Operaciones liquidadas: {printSettlement.operations}</p>
          <dl>
            <div>
              <dt>Flete base</dt>
              <dd>{formatCurrency(printSettlement.fleteBase)}</dd>
            </div>
            <div>
              <dt>Anticipos descontados</dt>
              <dd>{formatCurrency(printSettlement.anticiposDescontados)}</dd>
            </div>
            <div>
              <dt>Saldo neto a pagar</dt>
              <dd>{formatCurrency(printSettlement.saldoNeto)}</dd>
            </div>
          </dl>
          <p>Fecha de impresión: {new Date().toLocaleDateString('es-CO')}</p>
        </section>
      )}
    </main>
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
