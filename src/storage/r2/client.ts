import { GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

function configuration() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET;
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    throw new Error("R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET are required for R2 storage.");
  }
  if (!/^[a-f0-9]{32}$/i.test(accountId)) throw new Error("R2_ACCOUNT_ID is invalid.");
  return { accountId, accessKeyId, secretAccessKey, bucket };
}

export async function putR2Object(key: string, bytes: Uint8Array): Promise<void> {
  const config = configuration();
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
  });
  try {
    await client.send(new PutObjectCommand({ Bucket: config.bucket, Key: key, Body: bytes }));
  } finally {
    client.destroy();
  }
}

export async function getR2Object(key: string): Promise<Uint8Array> {
  const config = configuration();
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
  });
  try {
    const result = await client.send(new GetObjectCommand({ Bucket: config.bucket, Key: key }));
    if (!result.Body) throw new Error("R2 object was not found.");
    return result.Body.transformToByteArray();
  } finally {
    client.destroy();
  }
}

export async function listR2Objects(prefix: string): Promise<string[]> {
  const config = configuration();
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
  });
  const keys: string[] = [];
  let continuationToken: string | undefined;
  try {
    do {
      const result = await client.send(new ListObjectsV2Command({
        Bucket: config.bucket,
        Prefix: prefix,
        ContinuationToken: continuationToken,
      }));
      for (const object of result.Contents ?? []) if (object.Key) keys.push(object.Key);
      continuationToken = result.IsTruncated ? result.NextContinuationToken : undefined;
    } while (continuationToken);
    return keys.sort();
  } finally {
    client.destroy();
  }
}
