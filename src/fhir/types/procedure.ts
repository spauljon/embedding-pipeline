import { z } from 'zod';
import { R4_CodeableConcept, R4_Period, R4_Reference } from './types';
import { BaseResource } from './base';
import { validDate } from '../../date';

const ProcedurePerformer = z.object({
  function: R4_CodeableConcept.optional(),
  actor: R4_Reference.optional(), // Practitioner | PractitionerRole | Organization | Patient |
  onBehalfOf: R4_Reference.optional(), // Organization
});

export const R4_Procedure = z.object({
  resourceType: z.literal('Procedure'),
  id: z.string().optional(),
  status: z.string().optional(),
  subject: R4_Reference.optional(),
  encounter: R4_Reference.optional(),
  code: R4_CodeableConcept.optional(),
  reasonCode: R4_CodeableConcept.optional(),
  bodySite: z.array(R4_CodeableConcept).optional(),
  performedDateTime: z.string().optional(),
  performedPeriod: R4_Period.optional(),
  performer: z.array(ProcedurePerformer).optional(),
});

export type R4Procedure = z.infer<typeof R4_Procedure>;

export class R4ProcedureResource extends BaseResource<R4Procedure> {
  protected schema = R4_Procedure;

  encode(procedure: R4Procedure): string {
    const name =
      procedure.code?.coding?.[0]?.display ??
      procedure.code?.text ??
      'Procedure';

    let procedureDate =
      validDate(
        procedure.performedDateTime ?? procedure.performedPeriod?.start
      )?.toLocaleDateString() ?? 'unknown date';

    const reason =
      procedure.reasonCode?.coding?.[0]?.display ??
      procedure.reasonCode?.text ??
      '';

    const reasonText = reason ? ` for ${reason}` : '';

    // Get body site if available
    const bodySite =
      procedure.bodySite?.[0]?.coding?.[0]?.display ??
      procedure.bodySite?.[0]?.text ??
      '';

    const bodySiteText = bodySite ? ` on ${bodySite}` : '';

    return `${name}${bodySiteText} performed on ${procedureDate}${reasonText}, status: ${procedure.status}`;
  }
}
