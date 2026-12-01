export interface Evidence {
  id: number;
  invalidated?: boolean;
  url: string | null;
  type: string;
  photosUrl?: string[];
  anomalyPhotosUrl?: string[];
  deliveryDocsUrl?: string[];
  tirillaEirUrl?: string | null;
  ocrResult?: {
    kind: "plate" | "trailer" | "container";
    codigo: string | null;
    legible: boolean;
    esperado: string | null;
    coincide: boolean | null;
  } | null;
  createdAt?: string;
  etapa?: string;
  estadoRevision: "PENDIENTE" | "APROBADO" | "DEVUELTO";
  notaAnalista?: string;
  formato?: string;
  assets?: Array<{
    url: string;
    mimeType?: string | null;
    fileName?: string | null;
    order?: number;
  }>;
}

export interface NovedadHistorial {
  id: number;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  description: string;
  category?: string | null;
  status?: string;
  createdAt?: string;
  metadata?: {
    conceptId?: string;
    conceptName?: string;
    comodatoOcr?: {
      legible: boolean;
      destino: string | null;
      fechaCita: string | null;
      numeroContenedor: string | null;
      referencia: string | null;
    };
  } | null;
}

export interface Vehicle {
  id: number;
  plate: string;
  type?: string;
  status?: string;
  affiliation?: string;
  ownershipType?: "PROPIO" | "TERCERO";
  axles?: number | null;
  cargoCapacity?: number | null;
}

export interface Trailer {
  id: string;
  plate: string;
  trailerType?: TrailerType;
  axles?: 1 | 2 | 3 | null;
  capacity?: number | null;
  status?: string;
  currentLocation?: {
    id: number;
    name: string;
    address?: string | null;
  } | null;
}

export interface LogisticNode {
  id: number;
  name: string;
  address?: string | null;
  isPort?: boolean;
  isDepot?: boolean;
  isOwnYard?: boolean;
  client?: ClientNode | null;
}

export interface UserDriver {
  id: number;
  name: string | null;
  chatId: string;
  cedula?: string | null;
  telefono?: string | null;
}

export interface ClientNode {
  id: number;
  razonSocial: string;
  nit?: string;
}

export interface SubOperation {
  id: number;
  type: string;
  status: string;
  createdAt: string;
  fechaCierreFisico?: string | null;
  origen?: LogisticNode | null;
  destino?: LogisticNode | null;
  nuevoDestinoId?: number | null;
  nuevoDestino?: LogisticNode | null;
  fechaCitaDestino?: string | null;
  fechaCitaDesvio?: string | null;
  driver?: UserDriver | null;
}

export interface OperationSurcharge {
  id: number;
  operationId: number;
  surchargeCode: string;
  appliedPrice: number;
  costPrice?: number;
  quantity: number;
  totalPrice: number;
  billingUnit?: "FIXED" | "HOURS" | "DAYS";
  startedAt?: string | Date | null;
  endedAt?: string | Date | null;
  isTimerActive?: boolean;
  isPatioCharge?: boolean;
  observations?: string;
  createdAt?: string | Date;
  novedadId?: number | null;
  novedad?: {
    id: number;
    category?: string | null;
    description: string;
  } | null;
  patioLocationId?: number | null;
  patioLocation?: { id: number; name: string } | null;

  surcharge?: {
    code: string;
    name: string;
    description?: string;
    applicableTo?: string;
    billingUnit?: "FIXED" | "HOURS" | "DAYS";
    basePrice: number;
  };
}

export interface Operation {
  id: number;
  type: string;
  relatedOperationId?: number | null;
  isContainerized: boolean;
  tipoCarga?: "CONTENERIZADA" | "SUELTA";
  vehicleCapacityId?: number | null;
  vehicleType?: { id: number; code: string; name: string } | null;
  requiredTrailerType?: TrailerType | null;
  cargoVehicleType?: {
    id: number;
    code: string;
    name: string;
    tractorAxles: number | null;
    trailerAxles: number | null;
    requiresTrailer: boolean;
    maxLegalPbvKg: number;
    maxTolerancePbvKg: number;
    approxTareKg: number;
    maxPayloadKg: number | null;
  } | null;
  // 🚀 ACTUALIZADO: Añadido 'PROGRAMADO' que faltaba
  status:
    | "CREADO"
    | "PENDIENTE_PROGRAMACION"
    | "PROGRAMADA"
    | "PROGRAMADO"
    | "PENDIENTE_CARGUE"
    | "LISTA_PARA_CARGUE"
    | "ASIGNADO"
    | "PENDIENTE"
    | "EN_CURSO"
    | "CIERRE_FISICO"
    | "FINALIZADO"
    | "PAUSADA"
    | "CANCELADO"
    | "DESVIO_REPORTADO";

  isActive: boolean;
  amparosExportacion?: Array<{ id: number }>;
  events?: Array<{
    id: number;
    eventType?: string;
  }>;
  isAnticipada?: boolean;
  isImportToFloor?: boolean;
  comodatoDate?: string | null;
  requiresInspection?: boolean;
  inspectionStatus?: "APROBADO" | "RECHAZADO_MAL_ESTADO" | null;
  shippingLineId?: number | null;
  shippingLine?: {
    id: number;
    name: string;
    nit: string;
  } | null;
  depositoDevolucionId?: number | null;
  depositoDevolucion?: LogisticNode | null;
  routeScope?: "URBANO" | "NACIONAL" | null;
  stops?: Array<{
    id?: number;
    clientId: number;
    clientLocationId?: number | null;
    locationId: number | null;
    isCustomAddress?: boolean;
    address?: string | null;
    contactName?: string | null;
    contactPhone?: string | null;
    observations?: string | null;
    stopType: "CARGUE" | "DESCARGUE";
    stopOrder: number;
    cargoDescription?: string | null;
    weightKg?: number | null;
    status?: string;
    appointmentAt?: string | null;
    actualArrivalAt?: string | null;
    actualDepartureAt?: string | null;
    completedAt?: string | null;
    client?: { id: number; razonSocial: string };
    clientLocation?: {
      id: number;
      name: string;
      isDepot?: boolean;
      address?: string | null;
      cityId?: number | null;
      department?: string | null;
      indications?: string | null;
      latitude?: number | null;
      longitude?: number | null;
    } | null;
    location?: {
      id: number;
      name: string;
      address?: string | null;
      isPort?: boolean;
      isDepot?: boolean;
      isOwnYard?: boolean;
    } | null;
  }>;
  deviations?: Array<{
    id: number;
    reason: string;
    comodatoUrl: string;
    observations?: string | null;
    createdAt: string;
    newLocation: LogisticNode;
  }>;

  // CONTENEDOR Y CARGA
  containerNumber: string | null;
  containerType?: string | null;
  // 🚀 ACTUALIZADO: Alineado con Prisma
  peso?: number | null;
  cargoDescription?: string | null;
  weight?: number | null;
  dimensions?: string | null;
  packageType?: string | null;
  packageCount?: number | null;
  volumeM3?: number | null;
  sealNumber?: string | null; // Sello/Precinto
  pinRetiro?: string | null; // PIN del puerto

  numeroPedido?: string | null;
  arin?: string | null;
  documentoTransporte?: string | null; // Usado para manifiesto o DO
  radicado?: string | null;
  cumplido?: string | null;
  novedades?: string | null;
  observaciones?: string | null;

  estadoViaje?: string | null;
  containerStatus?:
    | "PENDIENTE"
    | "PENDIENTE_CARGUE"
    | "RESERVADO_ANTICIPADO"
    | "VACIO"
    | "EN_PISO"
    | "PENDIENTE_DEVOLUCION"
    | "EN_INSPECCION"
    | "FALLA_REPORTADA"
    | "CARGANDO_AL_TRAILER"
    | "CARGADO_AL_TRAILER"
    | "EN_CARGUE"
    | "CARGADO"
    | "EN_DESCARGUE"
    | "DESCARGADO"
    | "DESMONTANDO_DEL_TRAILER"
    | "DESMONTADO_DEL_TRAILER"
    | "ENTREGADO"
    | "DEVUELTO_VACIO";
  containerStatusUpdatedAt?: string | null;
  containerIssueDescription?: string | null;
  loadingStartedAt?: string | null;
  loadingCompletedAt?: string | null;
  unloadingStartedAt?: string | null;
  unloadingCompletedAt?: string | null;

  // FECHAS BASE
  scheduledAt?: string | null;
  createdAt?: string | Date;

  // 🚀 IDs DE LOS ACTORES
  driverId?: number | null;
  vehicleId?: number | null;
  trailerId?: string | null;
  analystId?: number | null;

  // OBJETOS RELACIONADOS
  driver?: UserDriver | null;
  analyst?: { id: number; name: string | null } | null;
  vehicle?: Vehicle | null;
  trailer?: Trailer | null;
  evidences?: Evidence[];
  placaIA?: string | null;

  // NODOS LOGÍSTICOS
  origen?: LogisticNode | null;
  cargue?: LogisticNode | null;
  descargue?: LogisticNode | null;
  destino?: LogisticNode | null;
  nuevoDestinoId?: number | null;
  nuevoDestino?: LogisticNode | null;

  historialNovedades?: NovedadHistorial[];
  driverExtraReports?: Array<{
    id: number;
    status?: "PENDING" | "APPROVED" | "REJECTED";
    conceptCode?: string | null;
    concept?: {
      code: string;
      name: string;
      applicableTo?: string | null;
      billingUnit?: "FIXED" | "HOURS" | "DAYS";
    } | null;
    description?: string;
    evidenceUrl?: string | null;
    createdAt?: string;
    startedAt?: string;
    endedAt?: string | null;
    elapsedUnits?: number | null;
    elapsedMinutes?: number | null;
    driver?: { id: number; name: string | null; cedula?: string | null };
    novedad?: { metadata: NovedadHistorial["metadata"] };
  }>;
  issues?: Array<{ id: number }>;

  // CLIENTE
  clientId?: number | null;
  client?: ClientNode | null;

  parentId?: number | null;
  children?: SubOperation[];
  childOperations?: Array<{
    id: number;
    type: string;
    status?: string;
    fechaCierreFisico?: string | null;
  }>;

  // CITAS Y TIEMPOS OPERATIVOS
  fechaCitaOrigen?: string | null;
  fechaCitaDestino?: string | null;
  fechaCitaDesvio?: string | null;
  fechaRetiro?: string | null;
  fechaLimiteFisico?: string | null;
  diasLibresDocumental?: number | null;
  fechaLimiteDocumental?: string | null;
  diasLibresDevolucion?: number | null;
  fechaLimiteDevolucion?: string | null;
  fechaAsignacion?: string | null;
  fechaCierreFisico?: string | null;
  fechaCierreDocumental?: string | null;
  horaInicio?: string | null;
  horaLlegada?: string | null;
  horaAtencion?: string | null;
  horaCargue?: string | null;
  horaDescargue?: string | null;
  horaSalida?: string | null;
  horaFinal?: string | null;

  // LIQUIDACIÓN Y FINANZAS
  // 🚀 ACTUALIZADO: Alineado con Prisma
  fleteACobrar?: number | null;
  fleteACobrarManual?: number | null; // Flete manual/excepción
  fleteAPagar?: number | null;
  agreedFreight?: number | null;
  retencionFlotaPorcentaje?: number | null;
  driverSettlementStatus?:
    | "SIN_LIQUIDAR"
    | "LISTO_PARA_LIQUIDAR"
    | "LIQUIDADO"
    | "PAGADO";
  driverSettlementAmount?: number | string | null;
  driverSettlementPaidAt?: string | null;
  driverSettlementReceiptUrl?: string | null;
  clientBillingStatus?:
    | "PENDIENTE_FACTURAR"
    | "PREFACTURADO"
    | "FACTURADO"
    | "COBRADO";
  syscomInvoiceNumber?: string | null;
  syscomRemesaNumber?: string | null;
  patioId?: number | null;
  patioCosto?: number | null;
  patioCobro?: number | null;
  patio?: LogisticNode | null;
  rentabilidadBruta?: number | null;
  totalRecargos?: number;
  totalCobrosExtras?: number;
  totalFacturacion?: number;
  surcharges?: OperationSurcharge[];
}

export interface OperationsClientGroup {
  id: string | number;
  clientId: number | null;
  clientName: string;
  analystName: string;
  totalOperaciones: number;
  totalFacturacion?: number;
  operations: Operation[];
  operationsMeta?: {
    total: number;
    page: number;
    limit: number;
    lastPage: number;
  };
}
import type { TrailerType } from "@/types/vehicles";

