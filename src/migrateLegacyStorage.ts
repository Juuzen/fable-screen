import { migrateLegacyLocalStorage } from '@/infra/storage/legacyMigration'

// Side-effect module, imported first by main.tsx: the stores read localStorage as soon as
// their modules load, so the old keys must have moved before that.
try {
  migrateLegacyLocalStorage()
} catch (error: unknown) {
  console.error('Could not move saved settings to their new names', error)
}
