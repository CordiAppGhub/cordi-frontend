export type YardLocation = 'TLA' | 'Patio Nuevo Corditrans';
export type YardOperationType = 'Vacío Exportación' | 'Vacío Importación';
export type YardStatus = 'En Patio' | 'Programado para Cargue' | 'Programado para Devolución' | 'Despachado' | 'Devuelto' | 'Cerrado';
export type SLAStatus = 'verde' | 'amarillo' | 'rojo';

export interface YardContainer {
  id: number;
  containerNumber: string;
  type: YardOperationType;
  yard: YardLocation;
  entryDate: string;
  client: string;
  shippingCompany: string; 
  analyst: string;
  status: YardStatus;
  daysInYard: number; 
  slaStatus: SLAStatus; 
}

export interface YardInventoryEntry {
  id: number;
  containerNumber: string;
  type: string;
  status: string;
  purpose: "ADVANCE_EXPORT_EMPTY" | "IMPORT_RETURN_EMPTY" | null;
  entryDate: string;
  exitDate: string | null;
  comodatoDate: string | null;
  emptyContainerPhotoUrls: string[];
  client: { id: number; razonSocial: string } | null;
  location: { id: number; name: string; address: string | null };
  analyst: { id: number; name: string | null };
  entryOperation: {
    id: number;
    type: string;
    numeroPedido: string | null;
    comodatoDate: string | null;
    depositoDevolucionId: number | null;
    surcharges: Array<{
      id: number;
      billingUnit: "FIXED" | "HOURS" | "DAYS";
      appliedPrice: number;
      costPrice: number;
      quantity: number;
      totalPrice: number;
      startedAt: string | null;
      endedAt: string | null;
      isTimerActive: boolean;
    }>;
  } | null;
  reservedForOperation: {
    id: number;
    type: string;
    numeroPedido: string | null;
    status: string;
  } | null;
}