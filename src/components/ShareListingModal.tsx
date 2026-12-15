'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

export interface ShareListingModalProps {
  isOpen: boolean;
  onClose: () => void;
  listingId: string;
  title: string;
  imageUrl?: string | null;
}

const DEFAULT_FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?q=80&w=800&auto=format&fit=crop';

const SHARE_PLATFORMS = [
  {
    id: 'facebook',
    label: 'Facebook',
    bgClass: 'bg-[#1877F2] text-white',
    icon: (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
        <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
      </svg>
    ),
  },
  {
    id: 'messenger',
    label: 'Messenger',
    bgClass: 'bg-gradient-to-tr from-[#006AFF] via-[#9B37FF] to-[#FF5C87] text-white',
    icon: (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2C6.36 2 2 6.13 2 11.7c0 2.91 1.19 5.44 3.14 7.17.16.13.26.35.27.57l.05 1.78c.04.57.61.94 1.13.71l1.98-.87c.17-.08.36-.1.55-.06.91.25 1.87.38 2.88.38 5.64 0 10-4.13 10-9.68C22 6.13 17.64 2 12 2zm5.95 7.56l-2.93 4.65c-.47.74-1.48.92-2.17.4l-2.34-1.75a.6.6 0 0 0-.72 0l-3.16 2.4c-.42.32-.97-.18-.69-.63l2.93-4.65c.47-.74 1.48-.92 2.17-.4l2.34 1.75a.6.6 0 0 0 .72 0l3.16-2.4c.42-.32.97.18.69.63z" />
      </svg>
    ),
  },
  {
    id: 'zalo',
    label: 'Zalo',
    bgClass: 'bg-[#0068FF] text-white',
    icon: (
      <span className="font-extrabold text-[11px] tracking-tight leading-none select-none">
        Zalo
      </span>
    ),
  },
];

export const ShareListingModal: React.FC<ShareListingModalProps> = ({
  isOpen,
  onClose,
  listingId,
  title,
  imageUrl,
}) => {
  const [mounted, setMounted] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setCopied(false);
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !mounted) return null;

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/listings/${listingId}`
      : `/listings/${listingId}`;

  const getPublicShareUrl = () => {
    if (typeof window === 'undefined') {
      return `https://property-marketplace-website.vercel.app/listings/${listingId}`;
    }
    const { hostname, origin } = window.location;
    // Facebook crawler cannot reach localhost, fallback to deployed domain when testing locally
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, '');
      const baseOrigin = configuredSiteUrl || 'https://property-marketplace-website.vercel.app';
      return `${baseOrigin}/listings/${listingId}`;
    }
    return `${origin}/listings/${listingId}`;
  };

  const handlePlatformShare = (platformId: string) => {
    const targetUrl = getPublicShareUrl();

    if (platformId === 'facebook') {
      const fbSharerUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(targetUrl)}`;
      window.open(fbSharerUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    if (platformId === 'messenger') {
      const isMobile =
        typeof navigator !== 'undefined' &&
        /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

      if (isMobile) {
        window.location.href = `fb-messenger://share/?link=${encodeURIComponent(targetUrl)}`;
        return;
      }

      const messengerShareUrl = `https://www.facebook.com/share_as_message/?link=${encodeURIComponent(targetUrl)}`;
      const width = 660;
      const height = 760;
      const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
      const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));

      window.open(
        messengerShareUrl,
        'MessengerShare',
        `width=${width},height=${height},left=${left},top=${top},toolbar=0,status=0,menubar=0,scrollbars=1,resizable=1`
      );
      return;
    }

    if (platformId === 'zalo') {
      const payloadBytes = new TextEncoder().encode(JSON.stringify({ url: targetUrl }));
      const base64Payload = window.btoa(String.fromCharCode(...payloadBytes));
      const zaloWebShareUrl = `https://sp.zalo.me/share?d=${encodeURIComponent(base64Payload)}`;

      const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
      if (/Android/i.test(ua)) {
        window.location.href = `intent://zaloapp.com/#Intent;action=android.intent.action.SEND;type=text/plain;S.android.intent.extra.SUBJECT=;S.android.intent.extra.TEXT=${encodeURIComponent(targetUrl)};B.hidePostFeed=false;B.backToSource=true;S.browser_fallback_url=${encodeURIComponent(zaloWebShareUrl)};end`;
        return;
      }

      if (/iPhone|iPad|iPod/i.test(ua)) {
        window.location.href = `zaloshareext://shareext?url=${encodeURIComponent(targetUrl)}&type=8&version=1`;
        return;
      }

      const width = 660;
      const height = 760;
      const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
      const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));

      window.open(
        zaloWebShareUrl,
        'ZaloShare',
        `width=${width},height=${height},left=${left},top=${top},toolbar=0,status=0,menubar=0,scrollbars=1,resizable=1`
      );
    }
  };

  const displayImage = imageUrl || DEFAULT_FALLBACK_IMAGE;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = shareUrl;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return createPortal(
    <div
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Chia sẻ tin đăng"
        className="w-full max-w-md bg-surface-card border border-border-subtle rounded-3xl shadow-2xl p-5 sm:p-6 flex flex-col gap-4.5 animate-in zoom-in-95 duration-150"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-headline-sm text-lg font-bold text-ink-primary">
            Chia sẻ tin đăng
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="w-8.5 h-8.5 rounded-full bg-surface-container hover:bg-surface-container-high text-ink-secondary hover:text-ink-primary flex items-center justify-center transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined !text-[19px]">close</span>
          </button>
        </div>

        {/* Listing Preview: Main Image + Title */}
        <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-surface-container/60 border border-border-subtle">
          <div className="w-20 h-20 rounded-xl overflow-hidden bg-surface-container flex-shrink-0 border border-border-subtle/80">
            <img
              src={displayImage}
              alt={title}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-headline-sm text-sm sm:text-[15px] font-semibold text-ink-primary line-clamp-2 leading-snug">
              {title}
            </p>
            <p className="text-xs text-ink-tertiary mt-1 truncate">
              homers.vn
            </p>
          </div>
        </div>

        {/* Unified Share Options Row: Facebook, Messenger, Zalo (Left) + Copy URL (Right) */}
        <div className="flex flex-col gap-2">
          <span className="font-label-md text-xs font-semibold text-ink-secondary pl-1">
            Tùy chọn chia sẻ
          </span>
          <div className="flex items-center justify-between gap-3 p-2.5 sm:px-3.5 rounded-2xl bg-surface-parchment border border-border-subtle">
            <div className="flex items-center gap-2.5 sm:gap-3">
              {SHARE_PLATFORMS.map((platform) => (
                <button
                  key={platform.id}
                  type="button"
                  title={`Chia sẻ qua ${platform.label}`}
                  aria-label={`Chia sẻ qua ${platform.label}`}
                  onClick={() => handlePlatformShare(platform.id)}
                  className={`w-10.5 h-10.5 rounded-full flex items-center justify-center shadow-xs transition-transform hover:scale-105 active:scale-95 cursor-pointer ${platform.bgClass}`}
                >
                  {platform.icon}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleCopyUrl}
              className={`shrink-0 px-3.5 sm:px-4 min-w-[128px] sm:min-w-[144px] h-10.5 rounded-xl font-label-md text-xs sm:text-[13px] font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer shadow-xs ${
                copied
                  ? 'bg-emerald-600 text-white'
                  : 'bg-primary text-on-primary hover:opacity-90'
              }`}
            >
              <span className="material-symbols-outlined !text-[16px]">
                {copied ? 'check' : 'content_copy'}
              </span>
              <span>{copied ? 'Đã sao chép' : 'Sao chép URL'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
