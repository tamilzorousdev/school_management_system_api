import { Body, Controller, Delete, Get, HttpStatus, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiEnvelope, ApiErrors, AuthUser, CurrentUser, RequireRoles, ResponseMessage } from '@app/common';
import { ROLES } from '../access/access.catalog';
import { DRIVER_MODULE_TAGS } from '../mobile/driver-modules.catalog';
import { DriverProfileService } from './driver-profile.service';
import { CrewRenewalInputDto } from '../crew/dto/crew.dto';
import { StaffDocumentDto } from '../staff/dto/staff-response.dto';
import { DriverProfileDto, UpdateDriverProfileDto } from './dto/driver-profile.dto';

@ApiTags(DRIVER_MODULE_TAGS.MODULE_5)
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN)
@RequireRoles(ROLES.DRIVER, ROLES.ATTENDANT)
@Controller('mobile/driver/profile')
export class MobileDriverProfileController {
  constructor(private readonly profile: DriverProfileService) {}

  @Get()
  @ApiOperation({
    summary: 'My profile: details, licence and badge, duty clearance checks, documents and my bus',
    description:
      'me has my details and the checks (licence, badge, medical, police; attendants only medical and police) with expiry, days left and document status. duty_message is one line to show when I am not cleared. vehicle is my bus with its details, seats, documents, road-worthiness and routes (null when I am not on a bus). 404 CREW_NOT_FOUND when the office has not added me yet.',
  })
  @ApiEnvelope(DriverProfileDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  get(@CurrentUser() user: AuthUser) {
    return this.profile.get(user);
  }

  @Patch()
  @ResponseMessage('Profile updated')
  @ApiOperation({
    summary: 'Update my email, language, address, emergency contact and photo',
    description:
      'Send only the fields to change; null clears a field. Name, mobile (the login), licence, badge, medical and police details are kept by the transport office. Upload the photo first with POST /files (purpose profile_photo).',
  })
  @ApiEnvelope(DriverProfileDto, { message: 'Profile updated' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND)
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateDriverProfileDto) {
    return this.profile.update(user, dto);
  }

  @Get('documents')
  @ApiOperation({
    summary: 'My licence, badge, medical and police copies (newest first), with status and the expiry on each copy',
  })
  @ApiEnvelope(StaffDocumentDto, { isArray: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  documents(@CurrentUser() user: AuthUser) {
    return this.profile.documents(user);
  }

  @Post('documents')
  @ResponseMessage('Sent to the transport office for verification')
  @ApiOperation({
    summary: 'Upload a renewed licence, badge, medical or police copy',
    description:
      'Upload the file first with POST /files (purpose staff_document), then send its id with the new expiry date. The copy waits as pending; the verified copy keeps counting for duty until the office verifies the new one, which then sets the new expiry date. 400 VALIDATION_FAILED when the document is not needed for my role or the expiry is not after today. 409 RENEWAL_PENDING when a copy of the same document is already waiting.',
  })
  @ApiEnvelope(StaffDocumentDto, {
    status: HttpStatus.CREATED,
    message: 'Sent to the transport office for verification',
  })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  uploadDocument(@CurrentUser() user: AuthUser, @Body() dto: CrewRenewalInputDto) {
    return this.profile.uploadDocument(user, dto);
  }

  @Delete('documents/:id')
  @ResponseMessage('Upload removed')
  @ApiOperation({ summary: 'Remove my upload while it is still pending (409 DOCUMENT_ALREADY_CHECKED after review)' })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  removeDocument(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.profile.removeDocument(user, id);
  }
}
