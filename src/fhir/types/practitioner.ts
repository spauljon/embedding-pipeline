import { z } from 'zod';
import { R4_HumanName } from './patient';
import { BaseResource } from './base';
import { validDate } from '../../date';
import { R4_dateTime } from './types';

export const R4_Practitioner = z.object({
  resourceType: z.literal('Practitioner'),
  id: z.string().optional(),
  name: z.array(R4_HumanName).optional(),
  birthDate: R4_dateTime.optional(),
});

export type R4Practitioner = z.infer<typeof R4_Practitioner>;

export class R4PractitionerResource extends BaseResource<R4Practitioner> {
  protected schema = R4_Practitioner;

  encode(practitioner: R4Practitioner): string {
    const name = practitioner.name?.[0];
    const family = name?.family ?? 'unknown family';
    const given = name?.given?.[0] ?? 'unknown given';
    const nameText = family && given ? `${family} ${given}` : undefined;
    const bday = validDate(practitioner.birthDate);
    const bdayText = bday ? ` and birthday ${bday}` : '';

    return `Practitioner ${practitioner.id} has name ${nameText ?? 'unknown'}${bdayText}`;
  }
}
