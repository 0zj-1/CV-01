import { randomUUID } from 'node:crypto';
import { env } from 'cloudflare:workers';
import { guard } from '../../../../lib/auth';
import { mediaType, MAX_UPLOAD } from '../../../../lib/media';

export async function PUT(request: Request) {
  const denied = await guard(request);
  if (denied) return denied;
  if (!env.MEDIA) return Response.json({ error: '雲端素材儲存尚未啟用' }, { status: 503 });

  try {
    const declaredSize = Number(request.headers.get('content-length') || 0);
    if (!request.body || !Number.isSafeInteger(declaredSize) || declaredSize <= 0) {
      return Response.json({ error: '請選擇非空白檔案' }, { status: 400 });
    }
    if (declaredSize > MAX_UPLOAD) return Response.json({ error: '檔案上限為 100 MB' }, { status: 413 });

    // Inspect only the signature, then stream the original bytes directly to R2.
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    const bytes = new Uint8Array(16);
    let filled = 0;
    while (filled < Math.min(bytes.length, declaredSize)) {
      const { value, done } = await reader.read();
      if (done) throw Error('Incomplete upload');
      chunks.push(value);
      const part = value.subarray(0, bytes.length - filled);
      bytes.set(part, filled);
      filled += part.length;
    }
    reader.releaseLock();
    const type = mediaType(bytes);
    if (!type) return Response.json({ error: '只接受 JPG、PNG、GIF、WebP、MP4 或 PDF' }, { status: 415 });

    const name = `${randomUUID()}.${type.extension}`;
    const stream = new FixedLengthStream(declaredSize);
    const write = async () => {
      const writer = stream.writable.getWriter();
      for (const chunk of chunks) await writer.write(chunk);
      writer.releaseLock();
      await request.body!.pipeTo(stream.writable);
    };
    await Promise.all([
      env.MEDIA.put(name, stream.readable, { httpMetadata: { contentType: type.mime } }),
      write(),
    ]);
    return Response.json({ url: `/uploads/${name}`, type: type.mime });
  } catch {
    return Response.json({ error: '上傳失敗，請檢查檔案格式後重試' }, { status: 400 });
  }
}
