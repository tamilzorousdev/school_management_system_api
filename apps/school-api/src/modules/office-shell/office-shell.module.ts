import { Module } from '@nestjs/common';
import { FeesModule } from '../fees/fees.module';
import { InventoryModule } from '../inventory/inventory.module';
import { LibraryModule } from '../library/library.module';
import { AccountantShellService } from './accountant-shell.service';
import { MobileAccountantController } from './mobile-accountant.controller';
import { MobileLibrarianController } from './mobile-librarian.controller';
import { MobileStoreController } from './mobile-store.controller';
import { StoreScanService } from './store-scan.service';

@Module({
  imports: [FeesModule, LibraryModule, InventoryModule],
  controllers: [MobileAccountantController, MobileLibrarianController, MobileStoreController],
  providers: [AccountantShellService, StoreScanService],
})
export class OfficeShellModule {}
