import { z } from 'zod';
import { R4_CodeableConcept } from './types';
import { BaseResource } from './base';

export const R4_Location = z.object({
  resourceType: z.literal('Location'),
  id: z.string().optional(),
  name: z.string().optional(),
  type: z.array(R4_CodeableConcept).optional(),
});

export type R4Location = z.infer<typeof R4_Location>;

export class R4LocationResource extends BaseResource<R4Location> {
  protected readonly schema = R4_Location;

  encode(location: R4Location): string {
    const name = location.name ?? 'Unnamed location';
    const type =
      location.type?.[0].coding?.[0]?.display ?? location.type?.[0]?.text;

    return `Location name is ${name}, type: ${type}`;
  }
}
