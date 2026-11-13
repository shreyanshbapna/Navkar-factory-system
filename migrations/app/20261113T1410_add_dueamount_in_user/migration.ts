#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/088c5bd577ebf3eb3a143dd9bfebdf8639b95efadd5acd0f1cea85e2ac002c28/contract';
import startContract from '../../snapshots/088c5bd577ebf3eb3a143dd9bfebdf8639b95efadd5acd0f1cea85e2ac002c28/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/552498786822adc9ea6a74ec1a6b1427cb853649464ceb066487c013fdee7e1b/contract';
import endContract from '../../snapshots/552498786822adc9ea6a74ec1a6b1427cb853649464ceb066487c013fdee7e1b/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'User',
        column: col('dueAmount', 'int4', {
          notNull: true,
          default: lit(0),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
