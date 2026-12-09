import { AuthUser } from '@app/common';
import { DataSource, Repository } from 'typeorm';
import { AppConfig } from '../../config/configuration';
import { NotificationsService } from '../notifications/notifications.service';
import { EventRsvp, EventStaffRsvp, EventTarget, SchoolEvent } from './entities/school-event.entity';
import { EventsService } from './events.service';

describe('parent RSVP scope', () => {
  const parent = { id: 70, roles: ['PARENT'], permissions: [] } as unknown as AuthUser;
  const findOneBy = jest.fn();
  const query = jest.fn();
  const insert = jest.fn();
  const service = new EventsService(
    { findOneBy } as unknown as Repository<SchoolEvent>,
    {} as Repository<EventTarget>,
    { createQueryBuilder: () => ({ insert }) } as unknown as Repository<EventRsvp>,
    {} as Repository<EventStaffRsvp>,
    {} as NotificationsService,
    { query } as unknown as DataSource,
    { timeZone: 'Asia/Kolkata' } as AppConfig,
  );
  const rsvp = () => service.rsvp(parent, 9, { student_id: 5, response: 'yes' } as never);

  beforeEach(() => {
    jest.clearAllMocks();
    query.mockResolvedValue([{ student_id: 5, school_id: 1, first_name: 'Asha', last_name: null }]);
  });

  it('answers not found for an event of another school', async () => {
    findOneBy.mockResolvedValue({ id: 9, school_id: 5, status: 'published' });
    await expect(rsvp()).rejects.toMatchObject({ response: expect.objectContaining({ code: 'EVENT_NOT_FOUND' }) });
    expect(insert).not.toHaveBeenCalled();
  });

  it('answers not found for an event that is not published', async () => {
    findOneBy.mockResolvedValue({ id: 9, school_id: 1, status: 'draft' });
    await expect(rsvp()).rejects.toMatchObject({ response: expect.objectContaining({ code: 'EVENT_NOT_FOUND' }) });
    expect(query).not.toHaveBeenCalled();
  });

  it('still refuses a child who is not linked to the parent', async () => {
    findOneBy.mockResolvedValue({ id: 9, school_id: 1, status: 'published' });
    query.mockResolvedValue([]);
    await expect(rsvp()).rejects.toMatchObject({ response: expect.objectContaining({ code: 'CHILD_NOT_FOUND' }) });
  });
});
