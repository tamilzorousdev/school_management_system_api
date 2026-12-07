import { GROUP_EVENTS, GroupEvent } from '../chat.logic';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { ListQueryDto, PaginationDto, toBoolean } from '@app/common';
import { FileDto } from '../../files/dto/file.dto';
import { RefDto } from '../../students/dto/student-response.dto';
import { CHAT_MESSAGE_KINDS, CHAT_PARTIES, ChatMessageKind, ChatParty } from '../entities/chat.entity';

const trimToNull = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() || null : value);
const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class TeacherThreadInputDto {
  @ApiProperty({ example: 12, description: 'Student the conversation is about. Must be in one of my sections.' })
  @Min(1)
  @IsInt({ message: 'Choose the student' })
  student_id: number;

  @ApiPropertyOptional({ example: 31, description: 'Parent user. Leave out to use the primary parent with the app.' })
  @IsOptional()
  @Min(1)
  @IsInt()
  parent_user_id?: number;
}

export class ParentThreadInputDto {
  @ApiProperty({ example: 9, description: 'A teacher of the child, from GET /mobile/parent/children/{id}/teachers' })
  @Min(1)
  @IsInt({ message: 'Choose the teacher' })
  teacher_user_id: number;
}

export class SendMessageDto {
  @ApiPropertyOptional({
    example: 'Kavin was unwell yesterday, so the homework is late.',
    nullable: true,
    maxLength: 2000,
  })
  @IsOptional()
  @Transform(trimToNull)
  @ValidateIf((_dto, value) => value !== null)
  @MaxLength(2000)
  @IsString()
  body?: string | null;

  @ApiPropertyOptional({ example: null, nullable: true, type: Number, description: 'Uploaded file (POST /files)' })
  @IsOptional()
  @ValidateIf((_dto, value) => value !== null)
  @Min(1)
  @IsInt()
  file_id?: number | null;

  @ApiPropertyOptional({
    example: 42,
    description:
      'Length in seconds of a voice message or video, measured by the app. Required for a video (at most 120 s); voice has no limit.',
  })
  @IsOptional()
  @Min(1)
  @Max(86400)
  @IsInt()
  duration_seconds?: number;
}

export class EditMessageDto {
  @ApiProperty({ example: 'Updated message text', maxLength: 2000 })
  @Transform(trim)
  @MaxLength(2000)
  @IsString()
  @IsNotEmpty({ message: 'Write a message' })
  body: string;
}

export const DELETE_SCOPES = ['me', 'everyone'] as const;
export type DeleteScope = (typeof DELETE_SCOPES)[number];

export class DeleteMessageDto {
  @ApiProperty({
    enum: DELETE_SCOPES,
    example: 'everyone',
    description:
      'me: gone from my chat only. everyone: your own message, within 24 hours of sending; both sides see "This message was deleted" and it can be undone for 10 seconds.',
  })
  @IsIn(DELETE_SCOPES)
  for: DeleteScope;
}

export class FlagMessageDto {
  @ApiProperty({ example: 'Rude language', maxLength: 255 })
  @Transform(trim)
  @MaxLength(255)
  @IsString()
  @IsNotEmpty({ message: 'Say why you are reporting this message' })
  reason: string;
}

export class HideMessageDto {
  @ApiProperty({ example: 'Not appropriate for school communication', maxLength: 255 })
  @Transform(trim)
  @MaxLength(255)
  @IsString()
  @IsNotEmpty({ message: 'Give a reason for hiding it' })
  reason: string;
}

export class MessagesQueryDto {
  @ApiPropertyOptional({ example: 120, description: 'Load messages older than this id (scroll up)' })
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @IsInt()
  before_id?: number;

  @ApiPropertyOptional({ example: 30, default: 30, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @Max(100)
  @Min(1)
  @IsInt()
  limit?: number;
}

export class ThreadsQueryDto extends PaginationDto {
  @ApiPropertyOptional({ example: 12, description: 'Parent app: only this child' })
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @IsInt()
  student_id?: number;
}

export class AuditThreadsQueryDto extends ListQueryDto {
  @ApiPropertyOptional({ example: true, description: 'Only conversations with flagged messages' })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  flagged?: boolean;

  @ApiPropertyOptional({ example: 9 })
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @IsInt()
  teacher_user_id?: number;

  @ApiPropertyOptional({ example: 12 })
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @IsInt()
  student_id?: number;

  @ApiPropertyOptional({
    example: 3,
    description:
      'An earlier academic year: its conversations are archived (hidden from the apps) and kept for 2 years after that year ends. Leave out for the current year.',
  })
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @IsInt()
  academic_year_id?: number;
}

export class FlaggedQueryDto extends PaginationDto {
  @ApiPropertyOptional({ example: false, description: 'true: include flags already handled' })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  include_resolved?: boolean;
}

export class ChatPersonDto {
  @ApiProperty({ example: 9 })
  id: number;

  @ApiProperty({ example: 'Priya Venkatesh' })
  name: string;

  @ApiProperty({ enum: CHAT_PARTIES })
  role: ChatParty;

  @ApiProperty({ example: 'mother', nullable: true, type: String })
  label: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  photo_url?: string | null;
}

export class OfficeHoursDto {
  @ApiProperty({ example: '08:00' })
  start: string;

  @ApiProperty({ example: '17:00' })
  end: string;

  @ApiProperty({ example: true, description: 'Monday to Saturday, not on holidays' })
  open_now: boolean;

  @ApiProperty({ nullable: true, type: Date, description: 'When the teacher will be told about messages sent now' })
  next_open_at: Date | null;
}

export class CreateGroupChatDto {
  @ApiProperty({ example: 'Grade 6 Parents & Teachers', maxLength: 120 })
  @Transform(trim)
  @MaxLength(120)
  @IsString()
  @IsNotEmpty({ message: 'Enter a group name' })
  name: string;

  @ApiProperty({
    example: [3, 4, 12],
    type: [Number],
    description: 'Teachers and parents of this school to add; at least one besides you',
  })
  @Type(() => Number)
  @IsInt({ each: true })
  @ArrayMinSize(1, { message: 'Pick at least one person' })
  @IsArray()
  member_user_ids: number[];
}

export class AddGroupMembersDto {
  @ApiProperty({ example: [15, 18], type: [Number] })
  @Type(() => Number)
  @IsInt({ each: true })
  user_ids: number[];
}

export class ChatMemberDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 42 })
  user_id: number;

  @ApiProperty({ example: 'Priya Venkatesh' })
  name: string;

  @ApiProperty({ example: 'member' })
  role: string;

  @ApiProperty({ example: false })
  is_creator: boolean;

  @ApiProperty()
  joined_at: Date;
}

export class DirectoryChildDto {
  @ApiProperty({ example: 57 })
  id: number;

  @ApiProperty({ example: 'Nila Narayanan' })
  name: string;

  @ApiProperty({ example: '7 - A' })
  class_section: string;
}

export class DirectoryClassDto {
  @ApiProperty({ example: '7 - A' })
  class_section: string;

  @ApiProperty({ example: true, description: 'Class teacher of this section; otherwise teaches a subject there' })
  class_teacher: boolean;
}

export class ChatDirectoryUserDto {
  @ApiProperty({ example: 42 })
  id: number;

  @ApiProperty({ example: 'Priya Venkatesh' })
  name: string;

  @ApiProperty({ example: 'teacher' })
  role: string;

  @ApiPropertyOptional({ example: 'Teacher' })
  label?: string;

  @ApiProperty({ type: [DirectoryChildDto], description: 'Parents: their children this year with class and section' })
  children: DirectoryChildDto[];

  @ApiProperty({ type: [DirectoryClassDto], description: 'Teachers: classes they lead or teach this year' })
  classes: DirectoryClassDto[];

  @ApiProperty({
    nullable: true,
    type: String,
    example: 'Class teacher 7 - A · Teaches 3 - A · Parent of Nila Narayanan (7 - A)',
    description: 'One line to show under the name',
  })
  detail: string | null;
}

export class ChatThreadDto {
  @ApiProperty({ example: 3 })
  id: number;

  @ApiProperty({ example: false })
  is_group: boolean;

  @ApiPropertyOptional({ example: 'Grade 6 Parents & Teachers', nullable: true })
  title: string | null;

  @ApiPropertyOptional({ example: true, description: 'Groups: false after you left or were removed' })
  is_member?: boolean;

  @ApiPropertyOptional({ example: true, description: 'Groups: hide the message box when false' })
  can_send?: boolean;

  @ApiPropertyOptional({ example: false, description: 'Groups: you can remove members' })
  is_admin?: boolean;

  @ApiPropertyOptional({ nullable: true, type: Date, description: 'Groups: when you left or were removed' })
  left_at?: Date | null;

  @ApiPropertyOptional({ enum: ['left', 'removed'], nullable: true })
  left_reason?: 'left' | 'removed' | null;

  @ApiPropertyOptional({ example: 8, description: 'Current members' })
  member_count?: number;

  @ApiPropertyOptional({ type: [ChatMemberDto] })
  members?: ChatMemberDto[];

  @ApiPropertyOptional({ type: ChatPersonDto, nullable: true })
  teacher: ChatPersonDto | null;

  @ApiPropertyOptional({ type: ChatPersonDto, nullable: true })
  parent: ChatPersonDto | null;

  @ApiPropertyOptional({ type: ChatPersonDto, nullable: true, description: 'The other person, from the caller’s side' })
  other: ChatPersonDto | null;

  @ApiPropertyOptional({ type: RefDto, nullable: true })
  student: RefDto | null;

  @ApiPropertyOptional({ example: '6 - A', nullable: true, type: String })
  class_section: string | null;

  @ApiProperty({ nullable: true, type: Date })
  last_message_at: Date | null;

  @ApiProperty({ nullable: true, type: String })
  last_message_preview: string | null;

  @ApiProperty({ example: 2, description: 'Unread messages for the caller (both sides for the office)' })
  unread: number;

  @ApiProperty({ example: 14 })
  message_count: number;

  @ApiProperty({ example: 0, description: 'Flagged messages the office has not handled' })
  open_flags: number;

  @ApiPropertyOptional({ type: OfficeHoursDto })
  office_hours?: OfficeHoursDto;

  @ApiProperty({ type: RefDto })
  academic_year: RefDto;

  @ApiProperty({
    example: false,
    description: 'true for an earlier academic year: hidden from the apps, read-only for the office',
  })
  archived: boolean;
}

export class ChatMessageDto {
  @ApiProperty({ example: 120 })
  id: number;

  @ApiProperty({ example: 3 })
  thread_id: number;

  @ApiProperty({ type: RefDto })
  sender: RefDto;

  @ApiProperty({ enum: CHAT_PARTIES })
  sender_party: ChatParty;

  @ApiProperty({
    nullable: true,
    type: String,
    description: 'null when the school hid the message. For kind system it is the line to show, already worded for you',
  })
  body: string | null;

  @ApiProperty({
    enum: GROUP_EVENTS,
    nullable: true,
    description: 'Group notices (kind system): show body centred, not as a bubble',
  })
  event: GroupEvent | null;

  @ApiProperty({ type: RefDto, nullable: true, description: 'Who was added, removed or made admin' })
  event_user: RefDto | null;

  @ApiProperty({ type: FileDto, nullable: true })
  file: FileDto | null;

  @ApiProperty()
  sent_at: Date;

  @ApiProperty({ nullable: true, type: Date, description: 'Read receipt: when the other person opened it' })
  read_at: Date | null;

  @ApiProperty({ example: false, description: 'Sent outside office hours; the teacher is told when they start' })
  held_for_office_hours: boolean;

  @ApiProperty({ example: false })
  flagged: boolean;

  @ApiProperty({ example: false })
  hidden: boolean;

  @ApiProperty({ enum: CHAT_MESSAGE_KINDS, example: 'voice', description: 'text, image, file, voice, video or system' })
  kind: ChatMessageKind;

  @ApiProperty({ example: 42, nullable: true, type: Number, description: 'Voice or video length in seconds' })
  duration_seconds: number | null;

  @ApiProperty({ example: false })
  edited: boolean;

  @ApiProperty({ nullable: true, type: Date })
  edited_at: Date | null;

  @ApiProperty({ example: true, description: 'Your own message, not deleted, sent less than 24 hours ago' })
  can_edit: boolean;

  @ApiProperty({
    example: false,
    description: 'Deleted for everyone: show "This message was deleted"; body and file are null',
  })
  deleted: boolean;

  @ApiProperty({ nullable: true, type: Date })
  deleted_at: Date | null;

  @ApiProperty({ example: true, description: 'Your own message, not deleted, sent less than 24 hours ago' })
  can_delete_for_everyone: boolean;

  @ApiProperty({
    nullable: true,
    type: Date,
    description: 'You deleted it for everyone: show Undo until this time (10 seconds)',
  })
  undo_until: Date | null;
}

export class DeleteMessageResultDto {
  @ApiProperty({ example: 120 })
  message_id: number;

  @ApiProperty({ enum: DELETE_SCOPES })
  deleted_for: DeleteScope;

  @ApiProperty({ nullable: true, type: Date, description: 'Undo is possible until this time (everyone only)' })
  undo_until: Date | null;

  @ApiProperty({ type: ChatMessageDto, nullable: true, description: 'The message as it now shows (everyone only)' })
  message: ChatMessageDto | null;
}

export class ClearChatResultDto {
  @ApiProperty({ example: 3 })
  thread_id: number;

  @ApiProperty({ description: 'Messages up to this time are gone from my chat; the other person still has them' })
  cleared_at: Date;
}

export class EarlierVersionDto {
  @ApiProperty({ nullable: true, type: String, example: 'Can we meet on Monday?' })
  body: string | null;

  @ApiProperty({ description: 'When this text was replaced by an edit' })
  replaced_at: Date;

  @ApiProperty({ type: RefDto })
  edited_by: RefDto;
}

export class AuditMessageDto extends ChatMessageDto {
  @ApiProperty({ nullable: true, type: String, description: 'Original text, also when hidden' })
  original_body: string | null;

  @ApiProperty({ nullable: true, type: String })
  flag_reason: string | null;

  @ApiProperty({ type: RefDto, nullable: true })
  flagged_by: RefDto | null;

  @ApiProperty({ nullable: true, type: Date })
  flagged_at: Date | null;

  @ApiProperty({ nullable: true, type: Date })
  flag_resolved_at: Date | null;

  @ApiProperty({ type: RefDto, nullable: true })
  hidden_by: RefDto | null;

  @ApiProperty({ nullable: true, type: String })
  hidden_reason: string | null;

  @ApiProperty({ type: RefDto, nullable: true, description: 'Who deleted it for everyone (the sender)' })
  deleted_by: RefDto | null;

  @ApiProperty({ type: [RefDto], description: 'People who deleted it for themselves' })
  deleted_for_me_by: RefDto[];

  @ApiProperty({ type: [EarlierVersionDto], description: 'Text before each edit, oldest first' })
  earlier_versions: EarlierVersionDto[];
}

export class MessagesPageDto {
  @ApiProperty({ type: ChatMessageDto, isArray: true, description: 'Newest first' })
  items: ChatMessageDto[];

  @ApiProperty({ example: true, description: 'Older messages exist: call again with before_id' })
  has_more: boolean;
}

export class ChatAuditEntryDto {
  @ApiProperty({ type: RefDto })
  actor: RefDto;

  @ApiProperty({ example: 'viewed_thread' })
  action: string;

  @ApiProperty({ nullable: true, type: Number })
  message_id: number | null;

  @ApiProperty({ nullable: true, type: String })
  note: string | null;

  @ApiProperty()
  at: Date;
}

export class AuditThreadDetailDto extends ChatThreadDto {
  @ApiProperty({ type: AuditMessageDto, isArray: true, description: 'Whole conversation, oldest first' })
  messages: AuditMessageDto[];

  @ApiProperty({ type: ChatAuditEntryDto, isArray: true, description: 'Who from the office opened or changed it' })
  audit: ChatAuditEntryDto[];
}

export class FlaggedMessageDto extends AuditMessageDto {
  @ApiProperty({ type: ChatThreadDto })
  thread: ChatThreadDto;
}

export class ChatInsightsDto {
  @ApiProperty({ example: 42 })
  threads: number;

  @ApiProperty({ example: 9, description: 'Conversations with a message today' })
  active_today: number;

  @ApiProperty({ example: 37 })
  messages_today: number;

  @ApiProperty({ example: 1, description: 'Flagged messages not handled yet' })
  open_flags: number;

  @ApiProperty({ example: 2 })
  hidden: number;

  @ApiProperty({ example: 4, description: 'Parent messages waiting for office hours' })
  held: number;
}

export class ReadReceiptDto {
  @ApiProperty({ example: 4, description: 'Messages marked read now' })
  marked: number;

  @ApiProperty()
  read_at: Date;
}
