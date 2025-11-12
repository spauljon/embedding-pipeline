import { z } from 'zod';
import { R4_CodeableConcept, R4_Reference } from './types';
import { BaseResource } from './base';
import { validDate } from '../../date';

export const R4_MedicationRequest = z.object({
  resourceType: z.literal('MedicationRequest'),
  id: z.string().optional(),
  subject: R4_Reference.optional(),
  requester: R4_Reference.optional(),
  medicationConcept: R4_CodeableConcept.optional(),
  status: z
    .enum([
      'active',
      'on-hold',
      'cancelled',
      'completed',
      'entered-in-error',
      'stopped',
      'draft',
      'unknown',
    ])
    .optional(),
  authoredOn: z.string().optional(),
});

export type R4MedicationRequest = z.infer<typeof R4_MedicationRequest>;

export class R4MedicationRequestResource extends BaseResource<R4MedicationRequest> {
  protected readonly schema = R4_MedicationRequest;

  encode(request: R4MedicationRequest): string {
    const requestor = request.requester?.display ?? 'unknown person';
    const medication =
      request.medicationConcept?.coding?.[0]?.display ?? 'unknown medication';
    const eff = validDate(request.authoredOn) ?? 'unknown date';

    return `${requestor} requested ${medication} on ${eff}`;
  }
}
