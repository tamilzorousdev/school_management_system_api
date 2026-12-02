import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventRsvp, EventStaffRsvp, EventTarget, SchoolEvent } from './entities/school-event.entity';
import { EventsController, MobileParentEventsController, MobileTeacherEventsController } from './events.controller';
import { EventsService } from './events.service';

@Module({
  imports: [TypeOrmModule.forFeature([SchoolEvent, EventTarget, EventRsvp, EventStaffRsvp])],
  controllers: [EventsController, MobileParentEventsController, MobileTeacherEventsController],
  providers: [EventsService],
  exports: [EventsService],
})
export class EventsModule {}
