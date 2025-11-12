import { ZodType } from 'zod';
import { EmbeddableResourceTypes } from './coding';

export abstract class BaseResource<TResource extends EmbeddableResourceTypes> {
  protected abstract schema: ZodType<TResource>;

  parse(resource: Object): TResource {
    return this.schema.parse(resource);
  }

  abstract encode(resource: TResource): string;
}
