import { ArgumentMetadata, PipeTransform, ValidationError, ValidationPipe } from '@nestjs/common';
import { AppException, FieldError } from '../exceptions/app.exception';

export function flattenValidationErrors(errors: ValidationError[], parent = ''): FieldError[] {
  return errors.flatMap((error) => {
    const field = parent ? `${parent}.${error.property}` : error.property;
    const own = Object.values(error.constraints ?? {}).map((message) => ({ field, message }));
    return [...own, ...flattenValidationErrors(error.children ?? [], field)];
  });
}

function buildValidationPipe(enableImplicitConversion: boolean): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    transformOptions: { enableImplicitConversion },
    exceptionFactory: (errors) => AppException.validation(flattenValidationErrors(errors)),
  });
}

class AppValidationPipe implements PipeTransform {
  private readonly bodyPipe = buildValidationPipe(false);
  private readonly queryPipe = buildValidationPipe(true);

  transform(value: unknown, metadata: ArgumentMetadata): Promise<unknown> {
    return (metadata.type === 'body' ? this.bodyPipe : this.queryPipe).transform(value, metadata);
  }
}

export function createValidationPipe(): PipeTransform {
  return new AppValidationPipe();
}
