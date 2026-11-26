#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/552498786822adc9ea6a74ec1a6b1427cb853649464ceb066487c013fdee7e1b/contract';
import startContract from '../../snapshots/552498786822adc9ea6a74ec1a6b1427cb853649464ceb066487c013fdee7e1b/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/8ab0df58db5c0da37e1a86ddbd3d7a236b4414802939074056befd5637d638c3/contract';
import endContract from '../../snapshots/8ab0df58db5c0da37e1a86ddbd3d7a236b4414802939074056befd5637d638c3/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.setNotNull({ schema: 'public', table: 'Payment', column: 'method' }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Payment',
        constraint: 'Payment_method_check_908eee12',
        expression: sql`"method" IN ('CASH', 'UPI', 'CARD', 'CHEQUE')`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
