import { z } from 'zod';
import { R4_CodeableConcept, R4_Period, R4_Reference } from './types.js';
import { BaseResource } from './base';
import { validDate } from '../../date';

const R4_MedicationAdministrationPerformer = z.object({
  function: R4_CodeableConcept.optional(),
  actor: R4_Reference,
  onBehalfOf: R4_Reference.optional(),
});

export const R4_MedicationAdministration = z.object({
  resourceType: z.literal('MedicationAdministration'),
  id: z.string().optional(),
  subject: R4_Reference.optional(),
  performer: z.array(R4_MedicationAdministrationPerformer).optional(),
  medicationConcept: R4_CodeableConcept.optional(),
  effectiveDateTime: z.string().optional(),
  effectivePeriod: R4_Period.optional(),
});

export type R4MedicationAdministration = z.infer<
  typeof R4_MedicationAdministration
>;

export class R4MedicationAdministrationResource extends BaseResource<R4MedicationAdministration> {
  protected readonly schema = R4_MedicationAdministration;

  encode(med: R4MedicationAdministration): string {
    const performer = med.performer?.[0]?.actor?.display ?? 'unknown person';
    const medication = med.medicationConcept?.coding?.[0]?.display ?? 'unknown';
    const eff =
      validDate(med.effectiveDateTime ?? med.effectivePeriod?.start) ??
      'unknown date';

    return `${performer} administered ${medication} on ${eff}`;
  }
}
