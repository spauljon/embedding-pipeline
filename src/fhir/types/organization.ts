import { z } from 'zod';
import { R4_CodeableConcept } from './types';
import { BaseResource } from './base';
import { isDefined } from '../../system';

export const R4_Organization = z.object({
  resourceType: z.literal('Organization'),
  id: z.string().optional(),
  type: z.array(R4_CodeableConcept).optional(),
  name: z.string().optional(),
});

export type R4Organization = z.infer<typeof R4_Organization>;

export class R4OrganizationResource extends BaseResource<R4Organization> {
  protected readonly schema = R4_Organization;

  encode(organization: R4Organization): string {
    const orgType = isDefined(organization.type)
      ? `${organization.type?.[0]?.coding?.[0]?.display} `
      : '';
    return `Belongs to ${orgType}organization ${organization.name ?? ''}`;
  }
}
