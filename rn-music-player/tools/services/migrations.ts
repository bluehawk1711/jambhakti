import { SQLiteDatabase } from "expo-sqlite";

export async function migrateDatabase(db: SQLiteDatabase) {
  const columns = await db.getAllAsync("PRAGMA table_info(songs)");
  const columnNames = columns.map((col: any) => col.name);

  const migrations: Array<{ column: string; sql: string }> = [
    {
      column: "apiId",
      sql: "ALTER TABLE songs ADD COLUMN apiId INTEGER DEFAULT NULL",
    },
    {
      column: "streamUrl",
      sql: "ALTER TABLE songs ADD COLUMN streamUrl TEXT DEFAULT NULL",
    },
    {
      column: "thumbnailUrl",
      sql: "ALTER TABLE songs ADD COLUMN thumbnailUrl TEXT DEFAULT NULL",
    },
    {
      column: "categoryName",
      sql: "ALTER TABLE songs ADD COLUMN categoryName TEXT DEFAULT NULL",
    },
    {
      column: "categoryId",
      sql: "ALTER TABLE songs ADD COLUMN categoryId INTEGER DEFAULT NULL",
    },
    {
      column: "totalRate",
      sql: "ALTER TABLE songs ADD COLUMN totalRate INTEGER DEFAULT 0",
    },
    {
      column: "rateAvg",
      sql: "ALTER TABLE songs ADD COLUMN rateAvg REAL DEFAULT 0",
    },
    {
      column: "totalViews",
      sql: "ALTER TABLE songs ADD COLUMN totalViews INTEGER DEFAULT 0",
    },
    {
      column: "totalDownloads",
      sql: "ALTER TABLE songs ADD COLUMN totalDownloads INTEGER DEFAULT 0",
    },
    {
      column: "description",
      sql: "ALTER TABLE songs ADD COLUMN description TEXT DEFAULT NULL",
    },
    {
      column: "mp3Type",
      sql: "ALTER TABLE songs ADD COLUMN mp3Type TEXT DEFAULT 'local'",
    },
    {
      column: "isOnline",
      sql: "ALTER TABLE songs ADD COLUMN isOnline INTEGER DEFAULT 0",
    },
  ];

  for (const migration of migrations) {
    if (!columnNames.includes(migration.column)) {
      try {
        await db.execAsync(migration.sql);
        console.log(`Migration: Added column ${migration.column}`);
      } catch (error) {
        console.error(`Migration failed for ${migration.column}:`, error);
      }
    }
  }
}
