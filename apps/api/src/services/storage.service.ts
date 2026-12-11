import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';

export function detectAllowedMagicType(buffer: Buffer): { ext: string; mime: string } | null {
  if (buffer.length < 4) return null;
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
    return { ext: 'pdf', mime: 'application/pdf' };
  }
  return null;
}

export class EvidenceStorage {
  private baseDir: string;

  constructor(baseDir = env.UPLOAD_DIR) {
    this.baseDir = path.resolve(process.cwd(), baseDir);
    fs.mkdirSync(this.baseDir, { recursive: true });
  }

  saveValidated(buffer: Buffer, originalFilename: string) {
    const maxBytes = env.MAX_UPLOAD_MB * 1024 * 1024;
    if (buffer.length > maxBytes) {
      throw new AppError(400, 'FILE_TOO_LARGE', `File exceeds ${env.MAX_UPLOAD_MB} MB limit.`);
    }
    const detected = detectAllowedMagicType(buffer);
    if (!detected) {
      throw new AppError(
        400,
        'UNSUPPORTED_FILE_SIGNATURE',
        'Only genuine PNG, JPEG, or PDF screenshots/receipts are allowed.'
      );
    }
    const fileKey = `${crypto.randomUUID()}.${detected.ext}`;
    fs.writeFileSync(path.join(this.baseDir, fileKey), buffer);
    const sha256Hash = crypto.createHash('sha256').update(buffer).digest('hex');

    return {
      fileKey,
      originalFilename: path.basename(originalFilename).slice(0, 200),
      mimeType: detected.mime,
      sizeBytes: buffer.length,
      sha256Hash,
    };
  }
}

export const evidenceStorage = new EvidenceStorage();
