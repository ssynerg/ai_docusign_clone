
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { CloudProvider } from "@prisma/client";
import * as fs from 'fs';
import * as path from 'path';
import { promisify } from 'util';

const writeFile = promisify(fs.writeFile);
const readFile = promisify(fs.readFile);
const unlink = promisify(fs.unlink);
const mkdir = promisify(fs.mkdir);

// Storage configuration
const STORAGE_MODE = process.env.STORAGE_MODE || 'hybrid'; // 'local', 's3', 'hybrid'
const LOCAL_STORAGE_PATH = process.env.LOCAL_STORAGE_PATH || path.join(process.cwd(), 'uploads');
const ENABLE_S3_BACKUP = process.env.ENABLE_S3_BACKUP !== 'false'; // Default true for hybrid

// S3 configuration
const s3Enabled = STORAGE_MODE === 's3' || (STORAGE_MODE === 'hybrid' && ENABLE_S3_BACKUP);
let s3Client: S3Client | null = null;
let bucketName: string = '';
let folderPrefix: string = '';

if (s3Enabled && process.env.AWS_BUCKET_NAME) {
  s3Client = new S3Client({
    region: process.env.AWS_REGION,
    ...(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY ? {
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
      }
    } : {})
  });
  bucketName = process.env.AWS_BUCKET_NAME;
  folderPrefix = process.env.AWS_FOLDER_PREFIX || '';
}

// Ensure local storage directory exists
async function ensureLocalStorageDir() {
  try {
    await mkdir(LOCAL_STORAGE_PATH, { recursive: true });
    await mkdir(path.join(LOCAL_STORAGE_PATH, 'documents'), { recursive: true });
    await mkdir(path.join(LOCAL_STORAGE_PATH, 'templates'), { recursive: true });
  } catch (error) {
    console.error('Error creating storage directories:', error);
  }
}

ensureLocalStorageDir();

/**
 * Upload a file with hybrid storage support
 * - Always saves locally
 * - Optionally backs up to S3
 */
export async function uploadFile(buffer: Buffer, fileName: string, fileType: 'documents' | 'templates' = 'documents'): Promise<string> {
  const timestamp = Date.now();
  const sanitizedFileName = fileName.replace(/[^a-zA-Z0-9.-]/g, '_');
  const localFileName = `${timestamp}-${sanitizedFileName}`;
  const localFilePath = path.join(LOCAL_STORAGE_PATH, fileType, localFileName);
  const storageKey = `${fileType}/${localFileName}`;

  try {
    // Always save locally first
    await writeFile(localFilePath, buffer);
    console.log(`File saved locally: ${localFilePath}`);

    // If hybrid mode and S3 is enabled, backup to S3
    if (STORAGE_MODE === 'hybrid' && s3Client && ENABLE_S3_BACKUP) {
      try {
        const s3Key = `${folderPrefix}${storageKey}`;
        const command = new PutObjectCommand({
          Bucket: bucketName,
          Key: s3Key,
          Body: buffer,
          ContentType: getContentType(fileName)
        });
        await s3Client.send(command);
        console.log(`File backed up to S3: ${s3Key}`);
      } catch (s3Error) {
        console.error('S3 backup failed, but local file saved:', s3Error);
        // Don't fail the upload if S3 backup fails
      }
    }

    // Return the local storage key
    return storageKey;

  } catch (error) {
    console.error('File upload error:', error);
    throw new Error('Failed to upload file');
  }
}

/**
 * Get file download URL or path
 * - For local storage, returns the local file path
 * - For S3-only, returns signed URL
 * - For hybrid, returns local path (with S3 fallback)
 */
export async function getFileDownloadUrl(storagePath: string): Promise<string> {
  // For local or hybrid mode, serve from local first
  if (STORAGE_MODE === 'local' || STORAGE_MODE === 'hybrid') {
    const localFilePath = path.join(LOCAL_STORAGE_PATH, storagePath);
    
    // Check if file exists locally
    if (fs.existsSync(localFilePath)) {
      // Return a relative path that can be served by the API
      return `/api/files/${storagePath}`;
    }

    // If hybrid mode and file not found locally, try S3
    if (STORAGE_MODE === 'hybrid' && s3Client) {
      console.log('File not found locally, fetching from S3:', storagePath);
      return await getS3SignedUrl(storagePath);
    }

    throw new Error('File not found in local storage');
  }

  // S3-only mode
  if (STORAGE_MODE === 's3' && s3Client) {
    return await getS3SignedUrl(storagePath);
  }

  throw new Error('Storage not properly configured');
}

/**
 * Get file buffer (for direct file serving)
 */
export async function getFileBuffer(storagePath: string, provider: CloudProvider): Promise<Buffer> {
  // Try local storage first
  switch (provider) {
    case CloudProvider.LOCAL:
      // Local storage handling (default)
      const localFilePath = path.join(process.env.LOCAL_STORAGE_PATH ?? "", storagePath);
      console.log('Fetching file from local storage:', localFilePath);
      if (fs.existsSync(localFilePath)) {
        return await readFile(localFilePath);
      }
      throw new Error('File not found in local storage');
    case CloudProvider.AWS:
      // WARNING: Untested path - ensure S3Client is configured
      return await getFileFromS3(storagePath);
    case CloudProvider.AZURE:
    case CloudProvider.GOOGLE:
    default:
      throw Error("❌ Currently unsupported cloud provider for file retrieval");
  }

  throw new Error('Storage not properly configured');
}

/**
 * Delete a file from storage
 */
export async function deleteFile(storagePath: string): Promise<void> {
  // Delete from local storage
  if (STORAGE_MODE === 'local' || STORAGE_MODE === 'hybrid') {
    const localFilePath = path.join(LOCAL_STORAGE_PATH, storagePath);
    
    try {
      if (fs.existsSync(localFilePath)) {
        await unlink(localFilePath);
        console.log(`File deleted locally: ${localFilePath}`);
      }
    } catch (error) {
      console.error('Error deleting local file:', error);
    }
  }

  // Delete from S3 if in hybrid or S3 mode
  if ((STORAGE_MODE === 'hybrid' || STORAGE_MODE === 's3') && s3Client) {
    try {
      const s3Key = `${folderPrefix}${storagePath}`;
      const command = new DeleteObjectCommand({
        Bucket: bucketName,
        Key: s3Key
      });
      await s3Client.send(command);
      console.log(`File deleted from S3: ${s3Key}`);
    } catch (error) {
      console.error('Error deleting S3 file:', error);
    }
  }
}

// Helper functions
async function getS3SignedUrl(storagePath: string): Promise<string> {
  if (!s3Client) throw new Error('S3 not configured');
  
  const s3Key = `${folderPrefix}${storagePath}`;
  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: s3Key
  });

  return await getSignedUrl(s3Client, command, { expiresIn: 3600 });
}

async function getFileFromS3(storagePath: string): Promise<Buffer> {
  if (!s3Client) throw new Error('S3 not configured');
  
  const s3Key = `${folderPrefix}${storagePath}`;
  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: s3Key
  });

  const response = await s3Client.send(command);
  const stream = response.Body as any;
  
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  
  return Buffer.concat(chunks);
}

function getContentType(fileName: string): string {
  const ext = fileName.split('.').pop()?.toLowerCase();
  const contentTypes: Record<string, string> = {
    'pdf': 'application/pdf',
    'doc': 'application/msword',
    'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'txt': 'text/plain',
    'png': 'image/png',
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg'
  };
  
  return contentTypes[ext || ''] || 'application/octet-stream';
}

export function getStorageInfo() {
  return {
    mode: STORAGE_MODE,
    localPath: LOCAL_STORAGE_PATH,
    s3Enabled: s3Enabled,
    s3Bucket: bucketName || 'not configured',
    backupEnabled: ENABLE_S3_BACKUP
  };
}
// Add this near the bottom of lib/storage.ts
export async function getFileFromStorage(filePath: string) {
  // Hybrid storage logic
  // Adjust based on your existing storage system (local/S3/hybrid)
  if (process.env.STORAGE_MODE === "s3") {
    const { getS3File } = await import("./s3");
    return await getS3File(filePath);
  } else {
    // Default local
    const fs = await import("fs/promises");
    const fullPath = `${process.env.LOCAL_STORAGE_PATH}/${filePath}`;
    return await fs.readFile(fullPath);
  }
}
// keep near the bottom of lib/storage.ts
export async function getFile(filePath: string): Promise<Buffer> {
  return await getFileFromStorage(filePath);
}
