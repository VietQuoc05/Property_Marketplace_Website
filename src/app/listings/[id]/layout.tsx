import type { Metadata } from 'next';
import { headers } from 'next/headers';
import React from 'react';

function formatShortPrice(amount: number): string {
  if (!amount || isNaN(amount)) return '';
  if (amount >= 1_000_000_000) {
    const val = amount / 1_000_000_000;
    const str = Number.isInteger(val)
      ? val.toString()
      : parseFloat(val.toFixed(2)).toString().replace('.', ',');
    return `${str} tỉ`;
  }
  if (amount >= 1_000_000) {
    const val = amount / 1_000_000;
    const str = Number.isInteger(val)
      ? val.toString()
      : parseFloat(val.toFixed(2)).toString().replace('.', ',');
    return `${str} triệu`;
  }
  return `${amount.toLocaleString('vi-VN')} ₫`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const apiUrl =
    process.env.NEXT_PUBLIC_API_URL || 'https://rent-finder-api-8g9r.onrender.com';

  const headersList = await headers();
  const host =
    headersList.get('x-forwarded-host') ||
    headersList.get('host') ||
    'property-marketplace-website.vercel.app';
  const proto =
    headersList.get('x-forwarded-proto') ||
    (host.includes('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https');
  const siteOrigin = `${proto}://${host}`;
  const canonicalUrl = `${siteOrigin}/listings/${encodeURIComponent(id)}`;

  try {
    const res = await fetch(`${apiUrl}/listings/${encodeURIComponent(id)}`, {
      next: { revalidate: 60 },
    });

    if (res.ok) {
      const listing = await res.json();
      if (listing && listing.id && listing.title) {
        const title: string = listing.title;

        const isRent = listing.saleType === 'RENT';
        const priceNum = isRent
          ? Number(listing.monthlyRent || 0)
          : Number(listing.salePrice || 0);
        const pricePart = priceNum > 0
          ? `${formatShortPrice(priceNum)}${isRent ? '/tháng' : ''}`
          : '';
        const areaPart = listing.size ? `${listing.size} m²` : '';
        const locationPart = [
          listing.ward?.name,
          listing.district?.name,
          listing.city?.name,
        ]
          .filter(Boolean)
          .join(', ');

        const summaryParts = [pricePart, areaPart, locationPart].filter(Boolean);
        const rawDesc = listing.description ? String(listing.description).trim() : '';
        const description =
          summaryParts.length > 0 && rawDesc
            ? `${summaryParts.join(' • ')} — ${rawDesc}`
            : summaryParts.length > 0
            ? summaryParts.join(' • ')
            : rawDesc || 'Xem chi tiết bất động sản trên Homers';

        const versionParam = listing.updatedAt
          ? `?v=${new Date(listing.updatedAt).getTime()}`
          : '';
        const ogImageUrl = `${siteOrigin}/api/og/listings/${encodeURIComponent(listing.id)}${versionParam}`;

        return {
          title,
          description,
          alternates: {
            canonical: canonicalUrl,
          },
          openGraph: {
            title,
            description,
            url: canonicalUrl,
            siteName: 'Homers',
            locale: 'vi_VN',
            type: 'website',
            images: [
              {
                url: ogImageUrl,
                secureUrl: ogImageUrl.startsWith('https://') ? ogImageUrl : undefined,
                type: 'image/jpeg',
                width: 1200,
                height: 630,
                alt: title,
              },
            ],
          },
          twitter: {
            card: 'summary_large_image',
            title,
            description,
            images: [ogImageUrl],
          },
        };
      }
    }
  } catch {
    // Fallback to default metadata if backend is unreachable
  }

  return {
    title: 'Nền tảng mua bán, cho thuê bất động sản toàn quốc uy tín - Homers',
    description: 'Tìm không gian sống lý tưởng của bạn tại Việt Nam',
  };
}

export default function ListingDetailLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
