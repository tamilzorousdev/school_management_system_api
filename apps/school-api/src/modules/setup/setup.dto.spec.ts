import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { HolidayInputDto } from './dto/setup.dto';

describe('HolidayInputDto validation', () => {
  it('rejects numeric-only holiday names', async () => {
    const dto = plainToInstance(HolidayInputDto, {
      name: '12345',
      date: '2026-12-20',
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toContain('name');
  });

  it('accepts holiday names with letters including numbered celebrations and Tamil script', async () => {
    for (const name of ['Republic Day 26', 'தீபாவளி விடுமுறை']) {
      const dto = plainToInstance(HolidayInputDto, {
        name,
        date: '2026-11-08',
      });
      expect(await validate(dto)).toHaveLength(0);
    }
  });
});
