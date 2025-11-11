import { ZodType } from 'zod';
import { R4Patient } from './patient';
import { R4Observation } from './observation';
import { R4Encounter } from './encounter';
import { R4Condition } from './condition';
import { R4Procedure } from './procedure';
import { R4MedicationRequest } from './medicationRequest';
import { R4MedicationAdministration } from './medicationAdministration';
import { R4Practitioner } from './practitioner';
import { R4Organization } from './organization';
import { R4Location } from './location';

type EmbeddableResourceTypes =
  | R4Patient
  | R4Observation
  | R4Encounter
  | R4Condition
  | R4Procedure
  | R4MedicationRequest
  | R4MedicationAdministration
  | R4Practitioner
  | R4Organization
  | R4Location;

export abstract class BaseResource<TResource extends EmbeddableResourceTypes> {
  protected readonly schema: ZodType<TResource>;

  protected constructor(schema: ZodType<TResource>) {
    this.schema = schema;
  }

  protected parse(json: string): TResource {
    return this.schema.parse(json);
  }

  abstract encode(resource: TResource): string;
}
