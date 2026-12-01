import { Injectable } from '@nestjs/common';
import { AppException, AuthUser } from '@app/common';
import { MovementDto, ReceiptDto, StockItemDto } from '../inventory/dto/operations.dto';
import { StockService } from '../inventory/stock.service';
import { ScanIssueDto, ScanReceiveDto, StoreHomeDto } from './dto/store-shell.dto';
import { pickByCode } from './store-scan.logic';

const LOW_ITEMS = 5;
const CANDIDATES = 20;

@Injectable()
export class StoreScanService {
  constructor(private readonly stock: StockService) {}

  async home(schoolId: number): Promise<StoreHomeDto> {
    const [summary, low_items] = await Promise.all([
      this.stock.insights(schoolId),
      this.stock.lowItems(schoolId, LOW_ITEMS),
    ]);
    return { summary, low_items };
  }

  async lookup(schoolId: number, code: string): Promise<StockItemDto> {
    const page = await this.stock.items(schoolId, { page: 1, limit: CANDIDATES, order: 'asc', search: code.trim() });
    const item = pickByCode(page.items, code);
    if (!item) throw AppException.notFound(`No stock item has the code ${code}`, 'ITEM_NOT_FOUND');
    return item;
  }

  private async itemIds(schoolId: number, codes: string[]): Promise<Map<string, number>> {
    const ids = new Map<string, number>();
    for (const code of codes) ids.set(code, (await this.lookup(schoolId, code)).id);
    return ids;
  }

  async receive(schoolId: number, dto: ScanReceiveDto, actor: AuthUser): Promise<ReceiptDto> {
    const ids = await this.itemIds(schoolId, [...new Set(dto.lines.map((line) => line.code))]);
    return this.stock.receive(
      schoolId,
      {
        store_id: dto.store_id,
        vendor_id: dto.vendor_id,
        invoice_no: dto.invoice_no,
        received_on: dto.received_on,
        lines: dto.lines.map((line) => ({
          item_id: ids.get(line.code) as number,
          quantity: line.quantity,
          rate: line.rate,
        })),
      },
      actor,
    );
  }

  async issue(schoolId: number, dto: ScanIssueDto, actor: AuthUser): Promise<MovementDto[]> {
    const ids = await this.itemIds(schoolId, [...new Set(dto.lines.map((line) => line.code))]);
    return this.stock.directIssue(
      schoolId,
      {
        store_id: dto.store_id,
        department_id: dto.department_id,
        user_id: dto.user_id,
        section_id: dto.section_id,
        purpose: dto.purpose,
        lines: dto.lines.map((line) => ({ item_id: ids.get(line.code) as number, quantity: line.quantity })),
      },
      actor,
    );
  }
}
