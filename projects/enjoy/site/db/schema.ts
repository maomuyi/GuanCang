import {integer, sqliteTable, text} from "drizzle-orm/sqlite-core"

export const mapMonths = sqliteTable("map_months", {
  month: text("month").primaryKey(),
  loads: integer("loads").notNull(),
  carried: integer("carried").notNull().default(0),
  web: integer("web").notNull().default(0),
  mac: integer("mac").notNull().default(0),
  ios: integer("ios").notNull().default(0)
})
