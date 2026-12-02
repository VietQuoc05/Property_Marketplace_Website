import sharp from 'sharp';

export const runtime = 'nodejs';

const DEFAULT_FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?q=80&w=1200&auto=format&fit=crop';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const apiUrl =
    process.env.NEXT_PUBLIC_API_URL || 'https://rent-finder-api-8g9r.onrender.com';

  let targetImageUrl = DEFAULT_FALLBACK_IMAGE;

  try {
    const res = await fetch(`${apiUrl}/listings/${encodeURIComponent(id)}`, {
      next: { revalidate: 300 },
    });

    if (res.ok) {
      const data = await res.json();
      const firstImg = data?.images?.[0];
      const rawUrl =
        typeof firstImg === 'string'
          ? firstImg
          : firstImg?.imageUrl || firstImg?.url || '';

      if (rawUrl) {
        targetImageUrl = rawUrl.startsWith('http') ? rawUrl : `${apiUrl}${rawUrl}`;
      }
    }
  } catch {
    // Fallback to default image if API is temporarily unreachable
  }

  try {
    let imgRes = await fetch(targetImageUrl, {
      next: { revalidate: 3600 },
    });

    if (!imgRes.ok && targetImageUrl !== DEFAULT_FALLBACK_IMAGE) {
      imgRes = await fetch(DEFAULT_FALLBACK_IMAGE);
    }

    if (!imgRes.ok) {
      return new Response('Image not found', { status: 404 });
    }

    const inputBuffer = Buffer.from(await imgRes.arrayBuffer());

    const jpegBuffer = await sharp(inputBuffer)
      .rotate()
      .resize(1200, 630, {
        fit: 'cover',
        position: 'center',
      })
      .jpeg({ quality: 88, mozjpeg: true })
      .toBuffer();

    return new Response(new Uint8Array(jpegBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'image/jpeg',
        'Content-Length': String(jpegBuffer.byteLength),
        'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800',
      },
    });
  } catch {
    return Response.redirect(DEFAULT_FALLBACK_IMAGE, 302);
  }
}
