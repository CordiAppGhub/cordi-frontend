import { api } from './api.service';

export type FinancialMovementType =
  | 'ANTICIPO_TRANSFERENCIA'
  | 'VALE_COMBUSTIBLE'
  | 'PEAJES'
  | 'VIATICOS'
  | 'DESCUENTO'
  | 'OTRO_GASTO';
export type FinancialMovementStatus = 'PENDIENTE' | 'APROBADO' | 'ANULADO';
export type SettlementStatus =
  | 'SIN_LIQUIDAR'
  | 'LISTO_PARA_LIQUIDAR'
  | 'LIQUIDADO'
  | 'PAGADO';
export type ClientBillingStatus =
  | 'PENDIENTE_FACTURAR'
  | 'PREFACTURADO'
  | 'FACTURADO'
  | 'COBRADO';

export interface FinancialMovement {
  id: number;
  type: FinancialMovementType;
  status: FinancialMovementStatus;
  amount: number;
  description: string;
  referenceNumber: string | null;
  receiptUrl: string | null;
  affectsDriverSettlement: boolean;
  movementDate: string;
  approvedAt: string | null;
  createdBy: { id: number; name: string | null };
  approvedBy: { id: number; name: string | null } | null;
}

export interface OperationFinancialSummary {
  operation: {
    id: number;
    status: string;
    clientId: number | null;
    client: { id: number; nit: string; razonSocial: string } | null;
    vehicleId: number | null;
    vehicle: {
      id: number;
      plate: string;
      ownershipType: 'PROPIO' | 'TERCERO';
      affiliation: string;
    } | null;
    trailer: { id: string; plate: string } | null;
    driver: { id: number; name: string | null; cedula: string | null } | null;
    fleteBaseCliente: number;
    fleteBaseVehiculo: number;
    driverSettlementStatus: SettlementStatus;
    driverSettlementAmount: number | null;
    driverSettlementReceiptUrl: string | null;
    clientBillingStatus: ClientBillingStatus;
    syscomInvoiceNumber: string | null;
    syscomRemesaNumber: string | null;
  };
  totals: {
    totalRecargosCliente: number;
    totalRecargosVehiculo: number;
    totalIngresosCliente: number;
    totalFleteVehiculo: number;
    totalAnticiposDescontables: number;
    totalGastosOperativos: number;
    saldoNetoVehiculo: number;
    utilidadBrutaOperacion: number;
    margenPorcentaje: number;
  };
  readyToInvoice: boolean;
  movements: FinancialMovement[];
}

export interface FinanceOperationSummary extends OperationFinancialSummary {}

export interface FinanceSummary {
  totals: {
    totalFacturableClientes: number;
    totalAnticiposEntregados: number;
    saldoPendienteFlota: number;
    utilidadOperativaNeta: number;
  };
  byVehicle: Array<{
    vehicleId: number | null;
    driverId: number | null;
    plate: string;
    driverName: string;
    operations: number;
    fleteBase: number;
    anticiposDescontados: number;
    saldoNeto: number;
  }>;
  operations: FinanceOperationSummary[];
}

export interface FinanceSummaryFilters {
  dateFrom?: string;
  dateTo?: string;
  clientId?: number;
  vehicleId?: number;
  plate?: string;
  settlementStatus?: SettlementStatus;
  billingStatus?: ClientBillingStatus;
}

export interface CreateFinancialMovementInput {
  type: FinancialMovementType;
  amount: number;
  description: string;
  referenceNumber?: string;
  affectsDriverSettlement: boolean;
  approveImmediately?: boolean;
  allowOverdraft?: boolean;
  receipt?: File | null;
}

function toFormData(values: Record<string, string | number | boolean | File | null | undefined>) {
  const formData = new FormData();
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === null || value === '') continue;
    formData.append(key, value instanceof File ? value : String(value));
  }
  return formData;
}

export const financeService = {
  async getOperationSummary(operationId: number): Promise<OperationFinancialSummary> {
    const response = await api.get<OperationFinancialSummary>(
      `/operations/${operationId}/financial-summary`,
    );
    return response.data;
  },

  async getMovements(operationId: number): Promise<FinancialMovement[]> {
    const response = await api.get<FinancialMovement[]>(
      `/operations/${operationId}/financial-movements`,
    );
    return response.data;
  },

  async createMovement(
    operationId: number,
    input: CreateFinancialMovementInput,
  ): Promise<FinancialMovement> {
    const { receipt, ...fields } = input;
    const response = await api.post<FinancialMovement>(
      `/operations/${operationId}/financial-movements`,
      toFormData({ ...fields, receipt }),
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return response.data;
  },

  async approveMovement(
    movementId: number,
    allowOverdraft: boolean,
  ): Promise<FinancialMovement> {
    const response = await api.patch<FinancialMovement>(
      `/financial-movements/${movementId}/approve`,
      { allowOverdraft },
    );
    return response.data;
  },

  async voidMovement(
    movementId: number,
    reason?: string,
  ): Promise<FinancialMovement> {
    const response = await api.patch<FinancialMovement>(
      `/financial-movements/${movementId}/void`,
      { reason },
    );
    return response.data;
  },

  async settleDriver(
    operationId: number,
    status: 'LIQUIDADO' | 'PAGADO',
    receipt?: File | null,
  ) {
    const response = await api.patch(
      `/operations/${operationId}/settle-driver`,
      toFormData({ status, receipt }),
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return response.data;
  },

  async updateBillingStatus(
    operationId: number,
    input: {
      status: Exclude<ClientBillingStatus, 'PENDIENTE_FACTURAR'>;
      syscomInvoiceNumber?: string;
      syscomRemesaNumber?: string;
    },
  ) {
    const response = await api.patch(
      `/operations/${operationId}/billing-status`,
      input,
    );
    return response.data;
  },

  async getSummary(filters: FinanceSummaryFilters): Promise<FinanceSummary> {
    const response = await api.get<FinanceSummary>('/finance/summary', {
      params: filters,
    });
    return response.data;
  },
};
