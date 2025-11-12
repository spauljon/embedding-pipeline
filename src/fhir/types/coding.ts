import { R4Patient, R4PatientResource } from './patient';
import { R4Observation, R4ObservationResource } from './observation';
import { R4Encounter, R4EncounterResource } from './encounter';
import { R4Condition, R4ConditionResource } from './condition';
import { R4Procedure, R4ProcedureResource } from './procedure';
import {
  R4MedicationRequest,
  R4MedicationRequestResource,
} from './medicationRequest';
import {
  R4MedicationAdministration,
  R4MedicationAdministrationResource,
} from './medicationAdministration';
import { R4Practitioner, R4PractitionerResource } from './practitioner';
import { R4Organization, R4OrganizationResource } from './organization';
import { R4Location, R4LocationResource } from './location';
import { BaseResource } from './base';
import { LoggerFactory } from '../../log';

export type EmbeddableResourceTypes =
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

const encoders: Record<string, BaseResource<EmbeddableResourceTypes>> = {
  Condition: new R4ConditionResource(),
  Encounter: new R4EncounterResource(),
  Location: new R4LocationResource(),
  MedicationAdministration: new R4MedicationAdministrationResource(),
  MedicationRequest: new R4MedicationRequestResource(),
  Observation: new R4ObservationResource(),
  Organization: new R4OrganizationResource(),
  Patient: new R4PatientResource(),
  Practitioner: new R4PractitionerResource(),
  Procedure: new R4ProcedureResource(),
};

const logger = LoggerFactory.create();

export const encodeResource = (resourceJson?: string): string | undefined => {
  try {
    if (resourceJson) {
      const obj = JSON.parse(resourceJson);
      const coder = encoders[obj.resourceType];
      const resource = coder?.parse(obj);

      if (resource) {
        return coder.encode(resource);
      }
    }
  } catch (e) {
    logger.error(`error parsing resource json: ${e}`);
  }

  return undefined;
};
