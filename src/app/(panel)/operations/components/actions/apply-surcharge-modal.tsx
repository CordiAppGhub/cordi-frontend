'use client';

import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { SuperForm } from '@/components/organisms/form/form';
import { FormField, FormFieldValue } from '@/components/organisms/form/types/form.types';
import { SuperModal } from '@/components/organisms/modal/modal';
import { tariffService } from '@/services/tariff.service';
import { showToast } from '@/utils/alerts';
import { getUserFriendlyErrorMessage } from '@/utils/api-error';
import { useTariffs } from '@/app/(panel)/tariff/hooks/useTariff';
import { operationService } from '@/services/operation.service';
import { OperationPatioChargeSelector } from './operation-patio-charge-selector';


interface ApplySurchargeModalProps {
  operationId: number | null;
  isOpen: boolean;
  onClose: () => void;
}

export const ApplySurchargeModal: React.FC<ApplySurchargeModalProps> = ({ 
  operationId, 
  isOpen, 
  onClose 
}) => {
  const { surcharges } = useTariffs();
  const queryClient = useQueryClient();
  const operationQuery = useQuery({
    queryKey: ['trafico-detail', operationId],
    queryFn: () => operationService.getOperationById(operationId!),
    enabled: isOpen && operationId !== null,
  });
  const availableNovedades = operationQuery.data?.historialNovedades;
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isPatioCharge, setIsPatioCharge] = useState(false);
  const [patioLocationId, setPatioLocationId] = useState<number | null>(null);

  const closeModal = () => {
    setIsPatioCharge(false);
    setPatioLocationId(null);
    onClose();
  };

  const formFields: FormField[] = useMemo(() => {
    const getSelectedUnit = (formData: Record<string, FormFieldValue>) =>
      surcharges.find((item) => item.code === formData.surchargeCode)
        ?.billingUnit ?? 'FIXED';
    const surchargeOptions = (surcharges || []).map(s => ({
      value: s.code,
      label: s.name,
    }));

    return [
      { name: 'surchargeCode', label: 'Concepto (Novedad / Recargo)', type: 'select', options: surchargeOptions },
      {
        name: 'novedadId',
        label: 'Novedad relacionada (Opcional)',
        type: 'select',
        options: [
          { value: '', label: 'Sin asociar a una novedad' },
          ...(availableNovedades ?? []).map((novedad) => ({
            value: novedad.id,
            label: `#${novedad.id} · ${novedad.category ?? 'Novedad'} · ${novedad.description.slice(0, 55)}`,
          })),
        ],
        disabled: operationQuery.isLoading || !availableNovedades?.length,
      },
      {
        name: 'quantity',
        label: 'Cantidad',
        type: 'number',
        placeholder: '1',
        visible: (formData) => getSelectedUnit(formData) === 'FIXED',
      },
      {
        name: 'unitPrice',
        label: (formData) => {
          const unit = getSelectedUnit(formData);
          return unit === 'HOURS'
            ? 'Cobro al cliente por hora ($)'
            : unit === 'DAYS'
              ? 'Cobro al cliente por día ($)'
              : 'Cobro al cliente por unidad ($)';
        },
        type: 'number',
        placeholder: 'Ej: 150000',
        helperText: (formData) =>
          getSelectedUnit(formData) === 'FIXED'
            ? 'El valor se multiplica por la cantidad indicada.'
            : 'El reloj comenzará al aplicar el recargo y se liquidará al detenerlo o cerrar la operación.',
      },
      {
        name: 'costPrice',
        label: (formData) => {
          const unit = getSelectedUnit(formData);
          const interval =
            unit === 'HOURS' ? 'por hora' : unit === 'DAYS' ? 'por día' : 'por unidad';
          return operationQuery.data?.isContainerized === true
            ? `Costo (patio/proveedor) ${interval} ($)`
            : `Costo del proveedor ${interval} ($)`;
        },
        type: 'number',
        placeholder: 'Ej: 80000 (0 si no aplica)',
      },
      { name: 'observations', label: 'Observaciones (Opcional)', type: 'text', placeholder: 'Motivo del cobro extra' },
    ];
  }, [
    surcharges,
    availableNovedades,
    operationQuery.isLoading,
    operationQuery.data?.isContainerized,
  ]);

  const handleSubmit = async (formData: Record<string, FormFieldValue>) => {
    setErrors({});
    if (!formData.surchargeCode) {
      setErrors({ surchargeCode: 'Debe seleccionar un concepto del catálogo' });
      return;
    }
    const unitPrice = Number(formData.unitPrice);
    if (formData.unitPrice === '' || formData.unitPrice == null || Number.isNaN(unitPrice) || unitPrice <= 0) {
      setErrors({ unitPrice: 'Ingresa un valor a cobrar mayor que cero' });
      return;
    }

    if (!operationId) return;
    if (isPatioCharge && patioLocationId === null) {
      showToast.error('Selecciona el patio asociado al cobro.');
      return;
    }

    setIsSubmitting(true);
    try {
      const selectedSurcharge = surcharges.find(
        (item) => item.code === formData.surchargeCode,
      );
      const isTimed = selectedSurcharge?.billingUnit !== 'FIXED';
      await tariffService.applySurchargeToOperation({
        operationId,
        ...(formData.novedadId
          ? { novedadId: Number(formData.novedadId) }
          : {}),
        surchargeCode: String(formData.surchargeCode),
        quantity: isTimed ? 1 : Number(formData.quantity) || 1,
        unitPrice,
        costPrice: Number(formData.costPrice) || 0,
        observations: formData.observations ? String(formData.observations) : undefined,
        isPatioCharge,
        ...(isTimed ? { startedAt: new Date().toISOString() } : {}),
        ...(isPatioCharge && patioLocationId !== null
          ? { patioLocationId }
          : {}),
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['trafico-detail', operationId] }),
        queryClient.invalidateQueries({ queryKey: ['trafico'] }),
        queryClient.invalidateQueries({ queryKey: ['trafico-client-operations'] }),
        queryClient.invalidateQueries({ queryKey: ['profiles'] }),
        queryClient.invalidateQueries({ queryKey: ['profile'] }),
      ]);
      showToast.success('Concepto aplicado exitosamente a la operación.');
      closeModal();
    } catch (error) {
      showToast.error(getUserFriendlyErrorMessage(error, 'Error al aplicar el concepto.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SuperModal
      isOpen={isOpen}
      onClose={closeModal}
      title={operationId ? `💰 Añadir Costo Extra a Operación #${operationId}` : '💰 Añadir Costo Extra'}
      width="500px"
    >
      <p>
        El cobro y el costo se ingresan manualmente. Al aplicarlo, el valor se
        incluye en la liquidación de la operación.
      </p>
      {operationQuery.isError && (
        <p role="alert">
          No se pudieron cargar las novedades de esta operación. Puedes aplicar
          el cobro sin asociarlo a una novedad.
        </p>
      )}
      <OperationPatioChargeSelector
        operation={operationQuery.data}
        isPatioCharge={isPatioCharge}
        patioLocationId={patioLocationId}
        disabled={isSubmitting}
        onPatioChargeChange={setIsPatioCharge}
        onPatioLocationChange={setPatioLocationId}
      />
      <SuperForm
        fields={formFields}
        onSubmit={handleSubmit}
        onCancel={closeModal}
        errors={errors}
        isLoading={isSubmitting}
        submitText="Aplicar Cobro"
        cancelText="Cancelar"
      />
    </SuperModal>
  );
};