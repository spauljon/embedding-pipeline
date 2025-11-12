import { z } from 'zod';
import {
  R4_CodeableConcept,
  R4_Coding,
  R4_Period,
  R4_Reference,
} from './types';
import { BaseResource } from './base';
import { validDate } from '../../date';

export const R4_Encounter = z.object({
  resourceType: z.literal('Encounter'),
  id: z.string().optional(),
  status: z.string().optional(),
  subject: R4_Reference.optional(),
  period: R4_Period.optional(),
  class: R4_Coding.optional(),
  type: z.array(R4_CodeableConcept).optional(),
  reasonCode: z.array(R4_CodeableConcept).optional(),
  reasonReference: z.array(R4_Reference).optional(),
});

export type R4Encounter = z.infer<typeof R4_Encounter>;

export class R4EncounterResource extends BaseResource<R4Encounter> {
  protected readonly schema = R4_Encounter;

  encode(encounter: R4Encounter): string {
    const encounterType =
      encounter.type?.[0]?.coding?.[0]?.display ??
      encounter.type?.[0]?.text ??
      encounter.class?.display ??
      encounter.class?.code ??
      'encounter';

    const date =
      validDate(encounter.period?.start)?.toLocaleDateString() ??
      'unknown date';

    const reason =
      encounter.reasonCode?.[0]?.coding?.[0]?.display ??
      encounter.reasonCode?.[0]?.text;

    const reasonText = reason ? ` for ${reason}` : '';

    return `Patient had encounter ${encounterType} on ${date}${reasonText}, status: ${encounter.status!}`;
  }
}
