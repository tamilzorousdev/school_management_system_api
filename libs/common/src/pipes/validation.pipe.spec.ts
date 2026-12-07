import 'reflect-metadata';
import { ArgumentMetadata } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsNumber, IsOptional, IsString } from 'class-validator';
import { AppException } from '../exceptions/app.exception';
import { createValidationPipe } from './validation.pipe';

class BodySampleDto {
  @IsBoolean()
  flag!: boolean;

  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @IsNumber()
  pass_marks?: number;
}

class QuerySampleDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  page?: number;
}

const bodyMeta: ArgumentMetadata = { type: 'body', metatype: BodySampleDto, data: undefined };
const queryMeta: ArgumentMetadata = { type: 'query', metatype: QuerySampleDto, data: undefined };

describe('AppValidationPipe', () => {
  const pipe = createValidationPipe();

  it('rejects non-boolean values in JSON bodies instead of coercing them to true', async () => {
    for (const bad of ['false', 'maybe', 'yes', '0', 5, {}]) {
      await expect(pipe.transform({ flag: bad }, bodyMeta)).rejects.toThrow(AppException);
    }
    const ok = (await pipe.transform({ flag: false }, bodyMeta)) as BodySampleDto;
    expect(ok.flag).toBe(false);
  });

  it('rejects non-string values and empty numeric strings in JSON bodies', async () => {
    for (const note of [123, true, { a: 1 }]) {
      await expect(pipe.transform({ flag: true, note }, bodyMeta)).rejects.toThrow(AppException);
    }
    await expect(pipe.transform({ flag: true, pass_marks: '' }, bodyMeta)).rejects.toThrow(AppException);
  });

  it('keeps implicit conversion enabled for query parameters', async () => {
    const parsed = (await pipe.transform({ page: '3' }, queryMeta)) as QuerySampleDto;
    expect(parsed.page).toBe(3);
  });
});
