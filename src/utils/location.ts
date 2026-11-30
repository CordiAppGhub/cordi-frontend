import type { Operation } from "@/types/operation-types";

export const formatLocationLabel = (
  loc: { 
    name: string; 
    address?: string | null; 
    client?: { razonSocial?: string } | null 
  }
): string => {
  let label = loc.name;

  if (loc.client && loc.client.razonSocial) {
    label += ` (${loc.client.razonSocial})`;
  }

  if (loc.address && loc.address.trim() !== '') {
    label += ` - ${loc.address}`;
  }

  return label;
};

type OperationLocation = NonNullable<Operation["origen"]>;
type OperationStop = NonNullable<Operation["stops"]>[number];

function getStopLocation(stop: OperationStop): OperationLocation | null {
  if (stop.location) {
    return {
      ...stop.location,
      client: stop.client ?? null,
    };
  }
  if (stop.clientLocation) {
    return {
      ...stop.clientLocation,
      client: stop.client ?? null,
    };
  }
  return null;
}

function formatOperationLocation(
  location: OperationLocation | null | undefined,
  clientName?: string | null,
): string | null {
  if (!location) return clientName?.trim() || null;
  const name = location.name.trim();
  if (!name) return clientName?.trim() || null;

  const label = formatLocationLabel({
    name,
    address: location.address,
  });
  const relatedClient = clientName?.trim() || location.client?.razonSocial;
  return relatedClient ? `${relatedClient} · ${label}` : label;
}

function readableTripState(state: string | null | undefined): string {
  const words = state?.trim().replace(/_/g, " ").toLocaleLowerCase("es-CO");
  if (!words) return "Ubicación no especificada";
  return words.charAt(0).toLocaleUpperCase("es-CO") + words.slice(1);
}

export function formatDriverTripLocation(row: Operation): string {
  const state = row.estadoViaje;
  const stops = [...(row.stops ?? [])].sort(
    (first, second) => first.stopOrder - second.stopOrder,
  );
  const labelStop = (
    stop: OperationStop | undefined,
    includeOperationClient = false,
  ): string | null => {
    if (!stop) return null;
    return (
      formatOperationLocation(
        getStopLocation(stop),
        stop.client?.razonSocial ??
          (includeOperationClient ? row.client?.razonSocial : null),
      ) ??
      stop.client?.razonSocial?.trim() ??
      null
    );
  };
  const originLabel =
    formatOperationLocation(row.cargue ?? row.origen) ??
    labelStop(stops.find((stop) => stop.stopType === "CARGUE"));
  const destinationStop = stops.find(
    (stop) => stop.stopType === "DESCARGUE",
  );
  const destinationLabel =
    formatOperationLocation(
      row.descargue ?? row.destino ?? row.nuevoDestino,
      row.client?.razonSocial,
    ) ?? labelStop(destinationStop, true);

  const stopLocations = stops.map((stop) => ({
    stop,
    location: getStopLocation(stop),
  }));
  const locationCandidates = [
    ...stopLocations.map(({ location }) => location),
    row.origen,
    row.cargue,
    row.descargue,
    row.destino,
    row.nuevoDestino,
    row.patio,
    row.depositoDevolucion,
  ];
  const portLocation = locationCandidates.find(
    (location) => location?.isPort === true,
  );
  const portLabel =
    formatOperationLocation(portLocation) ??
    formatOperationLocation(
      row.type === "EXPORTACION" ? row.destino : row.origen,
    ) ??
    labelStop(destinationStop);
  const patioStop = stopLocations.find(
    ({ location }) =>
      location?.isDepot === true || location?.isOwnYard === true,
  )?.stop;
  const importReturnStop =
    row.type === "IMPORTACION"
      ? stops.find((stop) => stop.stopOrder >= 2)
      : undefined;
  const patioLabel =
    formatOperationLocation(row.patio ?? row.depositoDevolucion) ??
    labelStop(patioStop) ??
    labelStop(importReturnStop);

  const atOrHeading = (heading: boolean, label: string | null): string | null =>
    label
      ? `${heading ? "Rumbo a" : "En"} ${label}`
      : null;

  switch (state) {
    case "RUMBO_AL_PUERTO":
      return atOrHeading(true, portLabel) ?? readableTripState(state);
    case "EN_PUERTO":
    case "EN_PUERTO_CARGADO":
    case "EN_INSPECCION":
      return atOrHeading(false, portLabel) ?? readableTripState(state);
    case "EN_RUTA_ORIGEN":
      return atOrHeading(
        true,
        row.type === "RETIRO_VACIO" ? (patioLabel ?? originLabel) : originLabel,
      ) ?? readableTripState(state);
    case "LLEGADA_ORIGEN":
    case "EN_CARGUE":
      return atOrHeading(
        false,
        row.type === "RETIRO_VACIO"
          ? (patioLabel ?? originLabel)
          : originLabel,
      ) ?? readableTripState(state);
    case "RUMBO_AL_CLIENTE":
      return (
        atOrHeading(
          true,
          destinationLabel ??
            (row.client?.razonSocial
              ? `${row.client.razonSocial} · destino`
              : null),
        ) ?? readableTripState(state)
      );
    case "EN_CLIENTE":
      return (
        atOrHeading(
          false,
          destinationLabel ??
            (row.client?.razonSocial
              ? `${row.client.razonSocial} · destino`
              : null),
        ) ?? readableTripState(state)
      );
    case "EN_RUTA_DESTINO":
    case "LLEGADA_DESTINO":
      if (
        (row.type === "IMPORTACION" || row.type === "DEVOLUCION_VACIO") &&
        patioLabel
      ) {
        return (
          atOrHeading(state === "EN_RUTA_DESTINO", patioLabel) ??
          readableTripState(state)
        );
      }
      return (
        atOrHeading(state === "EN_RUTA_DESTINO", destinationLabel) ??
        readableTripState(state)
      );
    case "EN_DESCARGUE":
      return atOrHeading(false, destinationLabel) ?? readableTripState(state);
    default:
      return readableTripState(state);
  }
}

const traceabilityLabels: Record<string, string> = {
  CREADO: "Creada",
  PENDIENTE_PROGRAMACION: "Pendiente de programación",
  PROGRAMADA: "Programada",
  PROGRAMADO: "Programado",
  ASIGNADO: "Asignado",
  PENDIENTE: "Pendiente",
  PENDIENTE_CARGUE: "Pendiente de cargue",
  LISTA_PARA_CARGUE: "Lista para cargue",
  EN_CURSO: "En curso",
  CIERRE_FISICO: "Cierre físico",
  FINALIZADO: "Finalizada",
  PAUSADA: "Pausada",
  CANCELADO: "Cancelada",
  DESVIO_REPORTADO: "Desvío reportado",
  NOVEDAD: "Novedad",
  RESERVADO_ANTICIPADO: "Reservado anticipadamente",
  VACIO: "Vacío",
  EN_PISO: "Bajado a piso",
  PENDIENTE_DEVOLUCION: "Pendiente de devolución",
  EN_INSPECCION: "En inspección",
  FALLA_REPORTADA: "Falla reportada",
  CARGANDO_AL_TRAILER: "Cargando al tráiler",
  CARGADO_AL_TRAILER: "Cargado al tráiler",
  EN_CARGUE: "En cargue",
  CARGADO: "Cargado",
  EN_DESCARGUE: "En descargue",
  DESCARGADO: "Descargado",
  DESMONTANDO_DEL_TRAILER: "Desmontando del tráiler",
  DESMONTADO_DEL_TRAILER: "Desmontado del tráiler",
  ENTREGADO: "Entregado",
  DEVUELTO_VACIO: "Devuelto vacío",
  IN_YARD: "En patio",
  DISPATCHED: "Despachado",
  MAINTENANCE: "En mantenimiento",
  AVAILABLE_IN_YARD: "Disponible en patio",
  RESERVED_FOR_BOOKING: "Reservado para asignación",
  SELLADO: "Sellado",
  INSPECCIONADO: "Inspeccionado",
  DEVUELTO: "Devuelto",
  EN_PUERTO: "En puerto",
  EN_PUERTO_CARGADO: "En puerto con carga",
  LLEGADA_ORIGEN: "Llegada al origen",
  LLEGADA_DESTINO: "Llegada al destino",
  EN_RUTA_ORIGEN: "En ruta al origen",
  EN_RUTA_DESTINO: "En ruta al destino",
  RUMBO_AL_CLIENTE: "Rumbo al cliente",
  RUMBO_AL_PUERTO: "Rumbo al puerto",
  CONTENEDOR_LIBRE: "Contenedor liberado",
  VERIFICADO_EN_SITIO: "Verificado en sitio",
  PROGRAMACION: "Programación",
  ACTUALIZACION_OPERACION: "Actualización de operación",
  ESTADO_ACTUALIZADO: "Estado actualizado",
  REASIGNACION_CONDUCTOR: "Reasignación de conductor",
  REASIGNACION_VEHICULO: "Reasignación de vehículo",
  REASIGNACION_ANALISTA: "Reasignación de analista",
  EVIDENCIA_SUBIDA: "Evidencia subida",
  COSTO_AGREGADO: "Costo agregado",
  CIERRE_OPERACION: "Cierre de operación",
  UBICACION_TRAILER_REPORTADA: "Ubicación del tráiler reportada",
  MECANICA: "Mecánica",
  VIA: "Vía",
  CLIENTE: "Cliente",
  SEGURIDAD: "Seguridad",
  PLACA_NO_COINCIDE: "La placa no coincide",
  SALIDA_PUERTO: "Salida de puerto",
  ARIN_SALIDA: "Salida de puerto",
  INGRESO_PUERTO: "Ingreso a puerto",
  ARIN_INGRESO: "Ingreso a puerto",
  ENTREGA_CLIENTE: "Entrega en cliente",
  DELIVERY_DOC: "Soporte de entrega y descargue",
  TIRILLA_EIR: "Tirilla de devolución (EIR)",
  COMODATO: "Comodato",
  FOTO_CARGUE: "Foto de cargue",
  LOADING_PHOTO_EVIDENCE: "Foto de cargue",
  EVIDENCIA_CARGA_SUELTA: "Evidencia de carga suelta",
  FOTOS_LLEGADA_CARGA_SUELTA: "Fotos de llegada de la carga al cliente",
  FOTOS_DESCARGUE_CARGA_SUELTA: "Fotos de descargue de la carga",
  EVIDENCIA_DESCARGUE_CONTENEDOR: "Evidencia de descargue del contenedor",
  CONTENEDOR_PUERTA: "Foto de las puertas del contenedor",
  CONTENEDOR_COSTADO_DERECHO: "Foto del costado derecho del contenedor",
  CONTENEDOR_COSTADO_IZQUIERDO: "Foto del costado izquierdo del contenedor",
  CONTENEDOR_FRENTE: "Foto del frente del contenedor",
  SELLOS_CONTENEDOR: "Fotos de los sellos del contenedor",
  ANOMALY_PHOTO: "Fotos de anomalías",
  NUMERO_CONTENEDOR: "Número de contenedor",
  "NÚMERO DE CONTENEDOR": "Número de contenedor",
  "SOPORTE DE CIERRE": "Soporte de cierre",
};

const evidenceLocationByType: Record<
  string,
  "port" | "patio" | "origin" | "client"
> = {
  SALIDA_PUERTO: "port",
  ARIN_SALIDA: "port",
  INGRESO_PUERTO: "port",
  ARIN_INGRESO: "port",
  COMODATO: "patio",
  TIRILLA_EIR: "patio",
  FOTO_CARGUE: "origin",
  LOADING_PHOTO_EVIDENCE: "origin",
  EVIDENCIA_CARGA_SUELTA: "origin",
  CONTENEDOR_PUERTA: "origin",
  CONTENEDOR_COSTADO_DERECHO: "origin",
  CONTENEDOR_COSTADO_IZQUIERDO: "origin",
  CONTENEDOR_FRENTE: "origin",
  ENTREGA_CLIENTE: "client",
  DELIVERY_DOC: "client",
  FOTOS_LLEGADA_CARGA_SUELTA: "client",
  FOTOS_DESCARGUE_CARGA_SUELTA: "client",
  EVIDENCIA_DESCARGUE_CONTENEDOR: "client",
};

type TraceabilityLocationKind = "port" | "patio" | "origin" | "client";

function getTraceabilityLocation(
  operation: Operation,
  kind: TraceabilityLocationKind,
): string | null {
  const stops = [...(operation.stops ?? [])].sort(
    (first, second) => first.stopOrder - second.stopOrder,
  );
  const stopLocation = (
    stop: OperationStop | undefined,
  ): OperationLocation | null => (stop ? getStopLocation(stop) : null);

  if (kind === "port") {
    const portLocation = [
      ...stops.map(stopLocation),
      operation.origen,
      operation.destino,
      operation.cargue,
      operation.descargue,
    ].find((location) => location?.isPort === true);
    const fallback =
      operation.type === "EXPORTACION"
        ? operation.destino ?? operation.origen
        : operation.origen ?? operation.destino;
    return formatOperationLocation(portLocation ?? fallback);
  }

  if (kind === "patio") {
    const patioStop = stops.find((stop) => {
      const location = stopLocation(stop);
      return location?.isDepot === true || location?.isOwnYard === true;
    });
    const fallbackStop =
      operation.type === "IMPORTACION"
        ? stops.find((stop) => stop.stopOrder >= 2)
        : undefined;
    return (
      formatOperationLocation(
        operation.patio ?? operation.depositoDevolucion,
      ) ??
      formatOperationLocation(stopLocation(patioStop)) ??
      formatOperationLocation(stopLocation(fallbackStop))
    );
  }

  if (kind === "origin") {
    return (
      formatOperationLocation(operation.cargue ?? operation.origen) ??
      formatOperationLocation(
        stopLocation(stops.find((stop) => stop.stopType === "CARGUE")),
      )
    );
  }

  return (
    formatOperationLocation(
      operation.descargue ?? operation.destino ?? operation.nuevoDestino,
      operation.client?.razonSocial,
    ) ??
    formatOperationLocation(
      stopLocation(stops.find((stop) => stop.stopType === "DESCARGUE")),
      operation.client?.razonSocial,
    ) ??
    operation.client?.razonSocial ??
    null
  );
}

function formatTraceabilityToken(token: string): string {
  const normalized = token.toLocaleUpperCase("es-CO");
  const knownLabel = traceabilityLabels[normalized];
  if (knownLabel) return knownLabel;

  if (!normalized.includes("_")) return token;
  const words = normalized
    .replace(/[_-]+/g, " ")
    .toLocaleLowerCase("es-CO");
  return words.charAt(0).toLocaleUpperCase("es-CO") + words.slice(1);
}

export function formatTraceabilityDescription(
  description: string,
  operation: Operation,
): string {
  const tokenPattern = /\b[A-ZÁÉÍÓÚÜÑ0-9]+(?:_[A-ZÁÉÍÓÚÜÑ0-9]+)*\b/g;
  const humanizedDescription = description.replace(tokenPattern, (token) =>
    formatTraceabilityToken(token),
  );
  const supportMatch = /Soporte subido:\s*([^.!?\n]+)/i.exec(description);
  const upperDescription = description.toLocaleUpperCase("es-CO");
  const evidenceType =
    supportMatch?.[1].trim().toLocaleUpperCase("es-CO") ??
    Object.keys(evidenceLocationByType).find((type) =>
      upperDescription.includes(type),
    );
  if (!evidenceType) return humanizedDescription;

  const locationKind = evidenceLocationByType[evidenceType];
  if (!locationKind) return humanizedDescription;

  const location = getTraceabilityLocation(operation, locationKind);
  if (!location || humanizedDescription.includes(location)) {
    return humanizedDescription;
  }
  return `${humanizedDescription} · ${location}`;
}