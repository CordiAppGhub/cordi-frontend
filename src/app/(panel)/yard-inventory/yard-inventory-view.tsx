"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, RefreshCw, Truck } from "lucide-react";
import { Button } from "@/components/atoms/button/button";
import { operationService } from "@/services/operation.service";
import { vehiclesService } from "@/services/vehicles.service";
import type { YardInventoryEntry } from "@/types/yard-types";
import type { Vehicle } from "@/types/vehicles";
import { showToast } from "@/utils/alerts";
import styles from "./yard-inventory-view.module.css";

const formatDate = (value: string | null) =>
  value
    ? new Date(value).toLocaleString("es-CO", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "Sin fecha registrada";

const isAdvanceExportEntry = (entry: YardInventoryEntry) =>
  entry.purpose === "ADVANCE_EXPORT_EMPTY" ||
  (entry.purpose === null && entry.reservedForOperation !== null);

const getStayDays = (entry: YardInventoryEntry, now: number) => {
  const activeSurcharge = entry.entryOperation?.surcharges.find(
    (surcharge) => surcharge.isTimerActive && surcharge.startedAt,
  );
  const startedAt = activeSurcharge?.startedAt ?? entry.entryDate;
  return Math.max(
    1,
    Math.ceil((now - new Date(startedAt).getTime()) / 86_400_000),
  );
};

const getAccumulatedCost = (entry: YardInventoryEntry, now: number) => {
  const surcharge = entry.entryOperation?.surcharges.find(
    (item) => item.billingUnit === "DAYS",
  );
  if (!surcharge) return null;
  if (!surcharge.isTimerActive) return surcharge.totalPrice;
  return getStayDays(entry, now) * surcharge.appliedPrice;
};

function YardCard({
  entry,
  vehicles,
  now,
  dispatching,
  onDispatch,
}: {
  entry: YardInventoryEntry;
  vehicles: Vehicle[];
  now: number;
  dispatching: boolean;
  onDispatch: (entry: YardInventoryEntry, vehicleId: number) => void;
}) {
  const [vehicleId, setVehicleId] = useState("");
  const isImportReturn = !isAdvanceExportEntry(entry);
  const days = getStayDays(entry, now);
  const cost = getAccumulatedCost(entry, now);
  const appointment = entry.comodatoDate ?? entry.entryOperation?.comodatoDate;
  const isAppointmentPending =
    isImportReturn &&
    appointment !== null &&
    appointment !== undefined &&
    new Date(appointment).getTime() > now;
  const availableVehicles = vehicles.filter(
    (vehicle) =>
      vehicle.status === "AVAILABLE" &&
      vehicle.driverId !== null &&
      vehicle.driverId !== undefined,
  );

  return (
    <article className={styles.card}>
      <header className={styles.cardHeader}>
        <div>
          <span
            className={`${styles.purposeBadge} ${
              isImportReturn ? styles.importBadge : styles.exportBadge
            }`}
          >
            {isImportReturn ? "Vacío por devolver · IMPO" : "Vacío anticipado · EXPO"}
          </span>
          <h3>{entry.containerNumber}</h3>
        </div>
        <span className={styles.statusBadge}>En patio</span>
      </header>

      <dl className={styles.details}>
        <div>
          <dt>Cliente</dt>
          <dd>{entry.client?.razonSocial ?? "No asignado"}</dd>
        </div>
        <div>
          <dt>Ubicación</dt>
          <dd>{entry.location.name}</dd>
        </div>
        <div>
          <dt>Ingreso</dt>
          <dd>{formatDate(entry.entryDate)}</dd>
        </div>
        {appointment && (
          <div>
            <dt>Cita comodato</dt>
            <dd>{formatDate(appointment)}</dd>
          </div>
        )}
        {isImportReturn && (
          <div>
            <dt>Estadía</dt>
            <dd>
              <strong>{days} {days === 1 ? "día" : "días"}</strong>
              {cost !== null && (
                <span className={styles.cost}>
                  · ${cost.toLocaleString("es-CO")} acumulados
                </span>
              )}
            </dd>
          </div>
        )}
        <div>
          <dt>Pedido</dt>
          <dd>
            {entry.reservedForOperation?.numeroPedido ??
              entry.entryOperation?.numeroPedido ??
              "Sin pedido asociado"}
          </dd>
        </div>
      </dl>

      {entry.emptyContainerPhotoUrls.length > 0 && (
        <div className={styles.gallery} aria-label="Fotos de inspección del vacío">
          {entry.emptyContainerPhotoUrls.map((url, index) => (
            <a
              href={url}
              key={`${entry.id}-${url}`}
              target="_blank"
              rel="noreferrer"
              aria-label={`Abrir evidencia ${index + 1}`}
            >
              <img src={url} alt={`Evidencia del contenedor ${index + 1}`} />
            </a>
          ))}
        </div>
      )}

      <div className={styles.dispatch}>
        <label htmlFor={`dispatch-vehicle-${entry.id}`}>Vehículo y conductor</label>
        <select
          id={`dispatch-vehicle-${entry.id}`}
          value={vehicleId}
          onChange={(event) => setVehicleId(event.currentTarget.value)}
          disabled={dispatching}
        >
          <option value="">Selecciona un vehículo disponible</option>
          {availableVehicles.map((vehicle) => (
            <option key={vehicle.id} value={vehicle.id}>
              {vehicle.plate} · {vehicle.driver?.name ?? "Conductor asignado"}
            </option>
          ))}
        </select>
        <Button
          type="button"
          variant="primary"
          disabled={!vehicleId || dispatching || isAppointmentPending}
          onClick={() => onDispatch(entry, Number(vehicleId))}
        >
          <Truck size={16} />
          {dispatching ? "Despachando..." : "Despachar segundo tramo"}
        </Button>
        {isAppointmentPending && (
          <p className={styles.note} role="status">
            <CalendarClock size={15} />
            Disponible desde la fecha de cita del comodato.
          </p>
        )}
        {availableVehicles.length === 0 && (
          <p className={styles.note} role="status">
            No hay vehículos disponibles con conductor activo.
          </p>
        )}
      </div>
    </article>
  );
}

export function YardInventoryView() {
  const queryClient = useQueryClient();
  const [now, setNow] = useState(() => Date.now());
  const [dispatchingId, setDispatchingId] = useState<number | null>(null);
  const inventoryQuery = useQuery({
    queryKey: ["operations", "yard-inventory"],
    queryFn: operationService.getYardInventory,
    refetchInterval: 30_000,
  });
  const vehiclesQuery = useQuery({
    queryKey: ["vehicles"],
    queryFn: vehiclesService.getAll,
    staleTime: 30_000,
  });
  const dispatchMutation = useMutation({
    mutationFn: ({
      entry,
      vehicleId,
    }: {
      entry: YardInventoryEntry;
      vehicleId: number;
    }) => operationService.dispatchYardContainer(entry.id, vehicleId),
    onSuccess: async () => {
      showToast.success("El contenedor fue despachado correctamente.");
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["operations", "yard-inventory"],
        }),
        queryClient.invalidateQueries({ queryKey: ["operations"] }),
        queryClient.invalidateQueries({ queryKey: ["vehicles"] }),
      ]);
    },
    onError: (error: unknown) =>
      showToast.error(error, "No se pudo despachar el contenedor."),
    onSettled: () => setDispatchingId(null),
  });

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(intervalId);
  }, []);

  const entries = inventoryQuery.data ?? [];
  const exportEntries = useMemo(
    () => entries.filter(isAdvanceExportEntry),
    [entries],
  );
  const importEntries = useMemo(
    () => entries.filter((entry) => entry.purpose === "IMPORT_RETURN_EMPTY"),
    [entries],
  );
  const vehicles = vehiclesQuery.data ?? [];
  const handleDispatch = (
    entry: YardInventoryEntry,
    vehicleId: number,
  ) => {
    setDispatchingId(entry.id);
    dispatchMutation.mutate({ entry, vehicleId });
  };

  if (inventoryQuery.isLoading || vehiclesQuery.isLoading) {
    return <main className={styles.page}><p>Cargando inventario de patio…</p></main>;
  }
  if (inventoryQuery.isError || vehiclesQuery.isError) {
    return (
      <main className={styles.page}>
        <p role="alert">No fue posible cargar el inventario o la flota disponible.</p>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            void inventoryQuery.refetch();
            void vehiclesQuery.refetch();
          }}
        >
          <RefreshCw size={16} /> Reintentar
        </Button>
      </main>
    );
  }

  const renderGroup = (
    title: string,
    entriesForPurpose: YardInventoryEntry[],
    emptyMessage: string,
  ) => (
    <section className={styles.section} aria-label={title}>
      <header className={styles.sectionHeader}>
        <h2>{title}</h2>
        <span>{entriesForPurpose.length}</span>
      </header>
      {entriesForPurpose.length === 0 ? (
        <p className={styles.empty}>{emptyMessage}</p>
      ) : (
        <div className={styles.grid}>
          {entriesForPurpose.map((entry) => (
            <YardCard
              key={entry.id}
              entry={entry}
              vehicles={vehicles}
              now={now}
              dispatching={dispatchingId === entry.id}
              onDispatch={handleDispatch}
            />
          ))}
        </div>
      )}
    </section>
  );

  return (
    <main className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>TORRE DE CONTROL</p>
          <h1>Inventario de Patio CORDITRANS</h1>
          <p>Vacíos en patio, estadías IMPO y despacho de segundo tramo.</p>
        </div>
        <Button
          type="button"
          variant="secondary"
          onClick={() => void inventoryQuery.refetch()}
          disabled={inventoryQuery.isFetching}
        >
          <RefreshCw size={16} />
          Actualizar
        </Button>
      </header>
      {renderGroup(
        "Vacíos anticipados · Exportación",
        exportEntries,
        "No hay vacíos anticipados de exportación en patio.",
      )}
      {renderGroup(
        "Vacíos por devolver · Importación",
        importEntries,
        "No hay contenedores de importación en piso.",
      )}
    </main>
  );
}
