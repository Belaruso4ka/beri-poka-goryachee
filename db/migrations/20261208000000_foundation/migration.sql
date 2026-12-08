-- Этап 2 «Сервер: фундамент». Миграция написана вручную: в User и Ad появляются обязательные поля
-- без значения по умолчанию (name, updatedAt), а сгенерированная Prisma миграция не смогла бы
-- перенести существующие строки. Здесь данные переносятся:
--   User.name  ← часть email до «@» (или «Пользователь <id>», если она короче 2 символов);
--   Ad.status  ← 'moderation' становится 'active' (значения moderation больше нет);
--   Ad.updatedAt ← createdAt.
-- Структура таблиц совпадает с тем, что Prisma строит из db/schema.prisma (стиль RedefineTables).
-- Объявления сначала копируются во вспомогательную таблицу без внешних ключей: если миграция идёт
-- внутри транзакции, PRAGMA foreign_keys=OFF не действует, и DROP TABLE "User" каскадно удалил бы
-- все объявления (ON DELETE CASCADE). Проверено на копии БД в обоих режимах.

-- CreateIndex
CREATE UNIQUE INDEX "Category_name_key" ON "Category"("name");

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "_Ad_copy" AS
SELECT
    "id",
    "title",
    "description",
    "price",
    "city",
    CASE WHEN "status" IN ('active', 'reserved', 'sold') THEN "status" ELSE 'active' END AS "status",
    "searchText",
    "createdAt",
    "categoryId",
    "ownerId"
FROM "Ad";
CREATE TABLE "new_User" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT,
    "role" TEXT NOT NULL DEFAULT 'user',
    "isBlocked" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_User" ("id", "email", "passwordHash", "name", "role", "createdAt")
SELECT
    "id",
    "email",
    "passwordHash",
    CASE
        WHEN instr("email", '@') > 2 THEN substr("email", 1, min(instr("email", '@') - 1, 50))
        ELSE 'Пользователь ' || "id"
    END,
    "role",
    "createdAt"
FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE TABLE "new_Ad" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "price" INTEGER NOT NULL,
    "city" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "moderationStatus" TEXT NOT NULL DEFAULT 'published',
    "blockReason" TEXT,
    "blockedAt" DATETIME,
    "searchText" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "categoryId" INTEGER NOT NULL,
    "ownerId" INTEGER NOT NULL,
    CONSTRAINT "Ad_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Ad_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Ad" ("id", "title", "description", "price", "city", "status", "searchText", "createdAt", "updatedAt", "categoryId", "ownerId")
SELECT "id", "title", "description", "price", "city", "status", "searchText", "createdAt", "createdAt", "categoryId", "ownerId"
FROM "_Ad_copy";
DROP TABLE "Ad";
ALTER TABLE "new_Ad" RENAME TO "Ad";
DROP TABLE "_Ad_copy";
CREATE INDEX "Ad_moderationStatus_status_createdAt_idx" ON "Ad"("moderationStatus", "status", "createdAt");
CREATE INDEX "Ad_categoryId_idx" ON "Ad"("categoryId");
CREATE INDEX "Ad_ownerId_idx" ON "Ad"("ownerId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
