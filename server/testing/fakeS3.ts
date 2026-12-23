import { createHash } from "node:crypto";
import { createServer, type Server } from "node:http";

/** A tiny S3 for tests: ListBuckets, ListObjectsV2 (one page) and GetObject over path-style URLs, from an in-memory map the test changes between runs. Counts GetObject calls. */
export function fakeS3(objects: Map<string, Buffer>) {
  const gets: string[] = [];
  const etag = (body: Buffer) => `"${createHash("md5").update(body).digest("hex")}"`;
  const xml = (body: string) => `<?xml version="1.0" encoding="UTF-8"?>${body}`;
  const server: Server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    const [bucket, ...rest] = url.pathname.slice(1).split("/").map(decodeURIComponent);
    const buckets = Array.from(new Set(Array.from(objects.keys()).map(id => id.split("/")[0])));
    if (!bucket) { response.setHeader("content-type", "application/xml"); response.end(xml(`<ListAllMyBucketsResult><Buckets>${buckets.map(name => `<Bucket><Name>${name}</Name><CreationDate>2026-01-01T00:00:00.000Z</CreationDate></Bucket>`).join("")}</Buckets></ListAllMyBucketsResult>`)); return; }
    if (!rest.length || (rest.length === 1 && rest[0] === "")) {
      const items = Array.from(objects.entries()).filter(([id]) => id.startsWith(`${bucket}/`));
      response.setHeader("content-type", "application/xml");
      response.end(xml(`<ListBucketResult><Name>${bucket}</Name><KeyCount>${items.length}</KeyCount><IsTruncated>false</IsTruncated>${items.map(([id, body]) => `<Contents><Key>${id.slice(bucket.length + 1)}</Key><Size>${body.length}</Size><ETag>${etag(body)}</ETag><LastModified>2026-01-01T00:00:00.000Z</LastModified></Contents>`).join("")}</ListBucketResult>`));
      return;
    }
    const id = `${bucket}/${rest.join("/")}`;
    const body = objects.get(id);
    if (!body) { response.statusCode = 404; response.end(); return; }
    gets.push(id);
    response.setHeader("content-length", String(body.length)); response.setHeader("etag", etag(body));
    response.end(body);
  });
  return { gets, start: () => new Promise<string>(resolve => server.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${(server.address() as { port: number }).port}`))), stop: () => new Promise<void>(resolve => server.close(() => resolve())) };
}
