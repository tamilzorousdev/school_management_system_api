import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { isDateString, IsOptional, registerDecorator, ValidateIf, ValidationOptions } from 'class-validator';

const DATE_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 1) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCFullYear(year);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function IsCalendarDate(message: string): PropertyDecorator {
  return (target: object, propertyName: string | symbol) => {
    registerDecorator({
      name: 'isCalendarDate',
      target: target.constructor,
      propertyName: String(propertyName),
      options: { message },
      validator: {
        validate: (value: unknown) => isCalendarDate(value),
      },
    });
  };
}

export function IsCalendarDateTime(validationOptions?: ValidationOptions): PropertyDecorator {
  return (target: object, propertyName: string | symbol) => {
    registerDecorator({
      name: 'isCalendarDateTime',
      target: target.constructor,
      propertyName: String(propertyName),
      options: { message: '$property must be a valid ISO 8601 date string', ...validationOptions },
      validator: {
        validate: (value: unknown) =>
          typeof value === 'string' && isDateString(value) && isCalendarDate(value.slice(0, 10)),
      },
    });
  };
}

export function IsDateOnly(example = '2026-06-01', optional = false) {
  const property = optional
    ? ApiPropertyOptional({ example, format: 'date' })
    : ApiProperty({ example, format: 'date' });
  return applyDecorators(
    property,
    ...(optional ? [IsOptional()] : []),
    IsCalendarDate('$property must be a date in YYYY-MM-DD format'),
  );
}

const emptyDateToNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? null : value;

export function IsNullableDate(example = '2026-06-01') {
  return applyDecorators(
    ApiPropertyOptional({ example, format: 'date', nullable: true, type: String }),
    IsOptional(),
    Transform(emptyDateToNull),
    ValidateIf((_object, value) => value !== null),
    IsCalendarDate('$property must be a date in YYYY-MM-DD format'),
  );
}

export function isNotFutureDate(value: unknown, timeZone = process.env.APP_TIMEZONE ?? 'Asia/Kolkata'): boolean {
  return isCalendarDate(value) && value <= todayIn(timeZone);
}

export function IsNotFutureDate(message = '$property cannot be in the future'): PropertyDecorator {
  return (target: object, propertyName: string | symbol) => {
    registerDecorator({
      name: 'isNotFutureDate',
      target: target.constructor,
      propertyName: String(propertyName),
      options: { message },
      validator: {
        // Let @IsCalendarDate report missing/malformed dates without adding a duplicate future-date error.
        validate: (value: unknown) =>
          !isCalendarDate(value) || value <= todayIn(process.env.APP_TIMEZONE ?? 'Asia/Kolkata'),
      },
    });
  };
}

export function todayIn(timeZone: string, now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function monthStartIn(timeZone: string, now = new Date()): string {
  return `${todayIn(timeZone, now).slice(0, 8)}01`;
}

export function yearsBetween(from: string, to: string): number {
  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  let years = ty - fy;
  if (tm < fm || (tm === fm && td < fd)) years -= 1;
  return Math.max(0, years);
}
