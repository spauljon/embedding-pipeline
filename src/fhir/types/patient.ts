import { z } from 'zod';
import { R4_dateTime } from './types';
import { BaseResource } from './base';
import { validDate } from '../../date';

export const R4_HumanName = z.object({
  use: z
    .enum([
      'usual',
      'official',
      'temp',
      'nickname',
      'anonymous',
      'old',
      'maiden',
    ])
    .optional(),
  text: z.string().optional(),
  family: z.string().optional(),
  given: z.array(z.string()).optional(),
});

export type R4HumanName = z.infer<typeof R4_HumanName>;

export const R4_Patient = z.object({
  resourceType: z.literal('Patient'),
  id: z.string(),
  name: z.array(R4_HumanName).optional(),
  gender: z.enum(['male', 'female', 'other', 'unknown']).optional(),
  birthDate: R4_dateTime.optional(),
});

export type R4Patient = z.infer<typeof R4_Patient>;

export class R4PatientResource extends BaseResource<R4Patient> {
  protected schema = R4_Patient;

  encode(patient: R4Patient): string {
    const name = patient.name?.[0];
    const family = name?.family ?? 'unknown family';
    const given = name?.given?.[0] ?? 'unknown given';
    const nameText = family && given ? `${family} ${given}` : undefined;
    const bday = validDate(patient.birthDate);
    const bdayText = bday ? ` and birthday ${bday}` : '';

    return `Patient ${patient.id} has name ${nameText ?? 'unknown'}${bdayText}`;
  }
}