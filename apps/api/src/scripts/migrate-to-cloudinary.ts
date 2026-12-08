import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import {
  isCloudinaryConfigured,
  findLocalAttachmentFile,
  uploadToCloudinary,
} from "../tasks/tasks.storage.js";

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("DATABASE_URL is not set.");
    process.exitCode = 1;
    return;
  }

  if (!isCloudinaryConfigured()) {
    console.error(
      "Cloudinary credentials are not configured or still contain placeholder values.",
    );
    console.error(
      "Please set CLOUDINARY_URL in apps/api/.env (or CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET).",
    );
    process.exitCode = 1;
    return;
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });

  try {
    const attachments = await prisma.taskAttachment.findMany({
      where: {
        NOT: [
          { storagePath: { startsWith: "cloudinary:" } },
          { storagePath: { startsWith: "http://" } },
          { storagePath: { startsWith: "https://" } },
        ],
      },
    });

    console.log(`Found ${attachments.length} local attachment(s) to migrate to Cloudinary.`);

    let successCount = 0;
    let missingCount = 0;

    for (const item of attachments) {
      console.log(`Migrating "${item.fileName}" (${item.storagePath})...`);
      const localPath = findLocalAttachmentFile(item.storagePath);
      if (!localPath) {
        console.warn(`  ⚠️ Could not find local file for "${item.fileName}" (storage path: ${item.storagePath})`);
        missingCount++;
        continue;
      }

      try {
        const uploaded = await uploadToCloudinary(localPath, item.fileName);
        await prisma.taskAttachment.update({
          where: { id: item.id },
          data: { storagePath: uploaded.storagePath },
        });
        console.log(`  ✅ Migrated to ${uploaded.storagePath}`);
        successCount++;
      } catch (err) {
        console.error(`  ❌ Failed to upload "${item.fileName}" to Cloudinary:`, err);
      }
    }

    console.log(`\nMigration completed: ${successCount} migrated, ${missingCount} missing on disk.`);
  } catch (error) {
    console.error("Migration failed:", error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

void main();
