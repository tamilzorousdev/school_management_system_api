import { Body, Controller, Get, HttpStatus, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiEnvelope,
  ApiErrors,
  AuthUser,
  CurrentUser,
  RequirePermissions,
  RequireRoles,
  ResponseMessage,
} from '@app/common';
import { SchoolId } from '../../shared/school-context';
import { PERMISSIONS, ROLES } from '../access/access.catalog';
import { StoreDto } from '../inventory/dto/master.dto';
import {
  MovementDto,
  ReceiptDto,
  RequisitionDto,
  RequisitionQueryDto,
  StockItemDto,
  StockItemQueryDto,
} from '../inventory/dto/operations.dto';
import { InventoryMastersService } from '../inventory/inventory-masters.service';
import { StockService } from '../inventory/stock.service';
import { OFFICE_SHELL_MODULE_TAGS } from '../mobile/office-shell-modules.catalog';
import { ScanIssueDto, ScanReceiveDto, StockCodeQueryDto, StoreHomeDto } from './dto/store-shell.dto';
import { StoreScanService } from './store-scan.service';

@ApiTags(OFFICE_SHELL_MODULE_TAGS.STORE)
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN)
@RequireRoles(ROLES.STORE_KEEPER)
@Controller('mobile/store')
export class MobileStoreController {
  constructor(
    private readonly scan: StoreScanService,
    private readonly stock: StockService,
    private readonly masters: InventoryMastersService,
  ) {}

  @Get('home')
  @RequirePermissions(PERMISSIONS.INVENTORY_VIEW)
  @ApiOperation({
    summary: 'Store home: items, low stock, out of stock, requisitions waiting and to issue, and the lowest items',
  })
  @ApiEnvelope(StoreHomeDto)
  home(@SchoolId() schoolId: number) {
    return this.scan.home(schoolId);
  }

  @Get('stores')
  @RequirePermissions(PERMISSIONS.INVENTORY_VIEW)
  @ApiOperation({ summary: 'Stores to receive into or issue from' })
  @ApiEnvelope(StoreDto, { isArray: true })
  stores(@SchoolId() schoolId: number) {
    return this.masters.stores(schoolId);
  }

  @Get('items')
  @RequirePermissions(PERMISSIONS.INVENTORY_VIEW)
  @ApiOperation({
    summary: 'Stock items with balance',
    description: 'search: name, code. low=true lists items at or below the reorder level.',
  })
  @ApiEnvelope(StockItemDto, { paginated: true })
  items(@SchoolId() schoolId: number, @Query() query: StockItemQueryDto) {
    return this.stock.items(schoolId, query);
  }

  @Get('items/lookup')
  @RequirePermissions(PERMISSIONS.INVENTORY_VIEW)
  @ApiOperation({
    summary: 'Scan an item: the stock item whose code matches (the item code is the barcode)',
    description: 'ITEM_NOT_FOUND when no item has this code.',
  })
  @ApiEnvelope(StockItemDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  lookup(@SchoolId() schoolId: number, @Query() query: StockCodeQueryDto) {
    return this.scan.lookup(schoolId, query.code);
  }

  @Get('requisitions')
  @RequirePermissions(PERMISSIONS.INVENTORY_VIEW)
  @ApiOperation({
    summary: 'Requisitions; filter status=pending or approved for the home cards',
    description: 'search: number, purpose.',
  })
  @ApiEnvelope(RequisitionDto, { paginated: true })
  requisitions(@SchoolId() schoolId: number, @Query() query: RequisitionQueryDto) {
    return this.stock.requisitions(schoolId, query);
  }

  @Post('receipts')
  @RequirePermissions(PERMISSIONS.INVENTORY_STOCK)
  @ResponseMessage('Stock received')
  @ApiOperation({
    summary: 'Receive stock by scan: one line per scanned item code with quantity and rate',
    description:
      'Same goods receipt as the admin web; the average cost is updated. ITEM_NOT_FOUND names an unknown code.',
  })
  @ApiEnvelope(ReceiptDto, { status: HttpStatus.CREATED, message: 'Stock received' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND)
  receive(@SchoolId() schoolId: number, @Body() dto: ScanReceiveDto, @CurrentUser() actor: AuthUser) {
    return this.scan.receive(schoolId, dto, actor);
  }

  @Post('issues')
  @RequirePermissions(PERMISSIONS.INVENTORY_STOCK)
  @ResponseMessage('Stock issued')
  @ApiOperation({
    summary: 'Issue stock by scan to a department, staff member or class: one line per scanned item code',
    description: 'Same direct issue as the admin web. Not enough stock is refused with the admin error code.',
  })
  @ApiEnvelope(MovementDto, { isArray: true, status: HttpStatus.CREATED, message: 'Stock issued' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  issue(@SchoolId() schoolId: number, @Body() dto: ScanIssueDto, @CurrentUser() actor: AuthUser) {
    return this.scan.issue(schoolId, dto, actor);
  }
}
