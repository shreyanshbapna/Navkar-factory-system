#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/088c5bd577ebf3eb3a143dd9bfebdf8639b95efadd5acd0f1cea85e2ac002c28/contract';
import endContract from '../../snapshots/088c5bd577ebf3eb3a143dd9bfebdf8639b95efadd5acd0f1cea85e2ac002c28/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/6d655a4399988c5767a1552fa5355e316d2fb5dcef6128f0e55f20432b2ea1f8/contract';
import startContract from '../../snapshots/6d655a4399988c5767a1552fa5355e316d2fb5dcef6128f0e55f20432b2ea1f8/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropColumn({ schema: 'public', table: 'Product', column: 'price' }),
      this.dropTable({ schema: 'public', table: 'Stock' }),
      this.addColumn({
        schema: 'public',
        table: 'Product',
        column: col('quantity', 'int4', {
          notNull: true,
          default: lit(0),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
