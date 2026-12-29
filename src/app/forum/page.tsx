'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { openAuthModal } from '@/lib/auth-modal';
import { getSocket } from '@/lib/socket';

export type NeedType = 'APARTMENT' | 'HOUSE' | 'LAND' | 'OFFICE' | 'ROOM';
export type NeedSaleType = 'RENT' | 'SALE';
export type ForumPostStatus = 'PENDING_REVIEW' | 'PUBLISHED' | 'REJECTED';

interface ForumAuthor {
  id: string;
  fullName: string;
  avatarUrl?: string | null;
  email?: string | null;
  phone?: string | null;
}

interface LocationEntity {
  id: string;
  name: string;
}

interface ForumPostModerationInfo {
  decision?: string;
  reasons?: string[];
  reviewedAt?: string;
}

interface ForumPost {
  id: string;
  title: string;
  detail: string;
  status?: ForumPostStatus;
  userId: string;
  user: ForumAuthor;
  needType?: NeedType | null;
  needSaleType?: NeedSaleType | null;
  cityId?: string | null;
  city?: LocationEntity | null;
  districtId?: string | null;
  district?: LocationEntity | null;
  wardId?: string | null;
  ward?: LocationEntity | null;
  moderation?: ForumPostModerationInfo | null;
  createdAt: string;
  updatedAt: string;
}

interface CurrentUser {
  id: string;
  fullName: string;
  avatarUrl?: string | null;
  email?: string | null;
}

interface CityOption {
  id: string;
  name: string;
}

interface DistrictOption {
  id: string;
  name: string;
}

interface WardOption {
  id: string;
  name: string;
}

const NEED_TYPE_OPTIONS: { value: NeedType; label: string }[] = [
  { value: 'APARTMENT', label: 'Căn hộ / Chung cư' },
  { value: 'HOUSE', label: 'Nhà riêng / Nguyên căn' },
  { value: 'LAND', label: 'Nhà đất / Đất nền' },
  { value: 'ROOM', label: 'Phòng trọ / Studio' },
  { value: 'OFFICE', label: 'Văn phòng / Mặt bằng' },
];

const NEED_SALE_TYPE_OPTIONS: { value: NeedSaleType; label: string }[] = [
  { value: 'RENT', label: 'Cần thuê' },
  { value: 'SALE', label: 'Cần mua' },
];

function getNeedTypeLabel(type?: NeedType | null): string | null {
  if (!type) return null;
  const match = NEED_TYPE_OPTIONS.find((item) => item.value === type);
  return match ? match.label : type;
}

function getNeedSaleTypeLabel(saleType?: NeedSaleType | null): string | null {
  if (!saleType) return null;
  const match = NEED_SALE_TYPE_OPTIONS.find((item) => item.value === saleType);
  return match ? match.label : saleType;
}

function formatRelativeTime(dateString: string): string {
  if (!dateString) return '';
  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 60) return 'Vừa xong';
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) return `${diffInMinutes} phút trước`;
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `${diffInHours} giờ trước`;
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) return `${diffInDays} ngày trước`;

  return date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function formatLocationString(post: ForumPost): string | null {
  const parts: string[] = [];
  if (post.ward?.name) parts.push(post.ward.name);
  if (post.district?.name) parts.push(post.district.name);
  if (post.city?.name) parts.push(post.city.name);

  return parts.length > 0 ? parts.join(', ') : null;
}

function isSystemAiModerationError(reasons?: string[]): boolean {
  if (!Array.isArray(reasons) || reasons.length === 0) return false;
  return reasons.some((r) => {
    const lower = String(r || '').toLowerCase();
    return (
      lower.includes('lỗi hệ thống') ||
      lower.includes('quá tải') ||
      lower.includes('sự cố tạm thời') ||
      lower.includes('gửi duyệt lại') ||
      lower.includes('503') ||
      lower.includes('429') ||
      lower.includes('unavailable') ||
      lower.includes('high demand') ||
      lower.includes('không thể phân tích phản hồi')
    );
  });
}

function formatModerationReason(reason: string): string {
  const lower = String(reason || '').toLowerCase();
  if (
    lower.includes('503') ||
    lower.includes('high demand') ||
    lower.includes('unavailable') ||
    (lower.includes('lỗi hệ thống') && lower.includes('{'))
  ) {
    return 'Hệ thống AI kiểm duyệt bị quá tải tạm thời. Vui lòng bấm "Gửi duyệt lại" để hệ thống duyệt lại bài đăng.';
  }
  return reason;
}

const FORUM_PAGE_SIZE = 8;

export default function ForumPage() {
  const router = useRouter();
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [myDraftPosts, setMyDraftPosts] = useState<ForumPost[]>([]);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [hasMore, setHasMore] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [loadMoreError, setLoadMoreError] = useState<boolean>(false);

  const currentPageRef = useRef<number>(1);
  const hasMoreRef = useRef<boolean>(true);
  const isFetchingMoreRef = useRef<boolean>(false);
  const forumQueryVersionRef = useRef<number>(0);
  const forumAbortRef = useRef<AbortController | null>(null);
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);

  // Filters
  const [selectedCityFilter, setSelectedCityFilter] = useState<string>('');
  const [selectedNeedSaleTypeFilter, setSelectedNeedSaleTypeFilter] = useState<string>('');
  const [selectedNeedTypeFilter, setSelectedNeedTypeFilter] = useState<string>('');

  // Location Options for Modal & Filter
  const [cities, setCities] = useState<CityOption[]>([]);
  const [districts, setDistricts] = useState<DistrictOption[]>([]);
  const [wards, setWards] = useState<WardOption[]>([]);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [titleInput, setTitleInput] = useState<string>('');
  const [detailInput, setDetailInput] = useState<string>('');
  const [needSaleTypeInput, setNeedSaleTypeInput] = useState<NeedSaleType | ''>('RENT');
  const [needTypeInput, setNeedTypeInput] = useState<NeedType | ''>('APARTMENT');
  const [selectedCityId, setSelectedCityId] = useState<string>('');
  const [selectedDistrictId, setSelectedDistrictId] = useState<string>('');
  const [selectedWardId, setSelectedWardId] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>('');

  // Delete & Retry State
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [postingStatus, setPostingStatus] = useState<{
    canPost: boolean;
    isBanned?: boolean;
    bannedUntil?: string | null;
    lastPostAt: string | null;
    nextAllowedAt: string | null;
    remainingMs: number;
    cooldownHours: number;
    cooldownMinutes?: number;
    blockReason?: 'BANNED' | 'PENDING_REVIEW' | 'COOLDOWN_24H' | null;
    recentViolationCount?: number;
    maxViolations?: number;
    message: string | null;
  } | null>(null);

  const fetchPostingStatus = async (token: string) => {
    try {
      const res = await fetch(`${apiUrl}/forum-posts/posting-status`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setPostingStatus(data);
      }
    } catch {
      // ignore
    }
  };

  const handleRetryForumModeration = async (postId: string) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
    if (!token || retryingId === postId) return;

    setRetryingId(postId);
    try {
      const res = await fetch(`${apiUrl}/moderation/forum/${postId}/retry`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const markRetrying = (list: ForumPost[]) =>
          list.map((p) =>
            p.id === postId
              ? {
                ...p,
                status: 'PENDING_REVIEW' as ForumPostStatus,
                moderation: {
                  ...p.moderation,
                  decision: 'PENDING',
                  reasons: [],
                },
              }
              : p,
          );
        setMyDraftPosts(markRetrying);
        setPosts(markRetrying);
      } else {
        alert('Không thể gửi yêu cầu duyệt lại lúc này. Vui lòng thử lại sau.');
      }
    } catch {
      alert('Lỗi kết nối máy chủ khi gửi yêu cầu duyệt lại.');
    } finally {
      setRetryingId(null);
    }
  };

  const buildForumQueryParams = useCallback(
    (
      page: number,
      limit: number = FORUM_PAGE_SIZE,
      filters?: {
        cityId?: string;
        needType?: string;
        needSaleType?: string;
      },
    ) => {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', String(limit));

      const cityVal = filters?.cityId ?? selectedCityFilter;
      const typeVal = filters?.needType ?? selectedNeedTypeFilter;
      const saleVal = filters?.needSaleType ?? selectedNeedSaleTypeFilter;

      if (cityVal) params.set('cityId', cityVal);
      if (typeVal) params.set('needType', typeVal);
      if (saleVal) params.set('needSaleType', saleVal);

      return params.toString();
    },
    [selectedCityFilter, selectedNeedTypeFilter, selectedNeedSaleTypeFilter],
  );

  // 1a. Fetch User, Posting Status, My Pending/Rejected Posts & Cities
  useEffect(() => {
    const syncAuthAndMyDrafts = async () => {
      const token =
        typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
      if (!token) {
        setCurrentUser(null);
        setPostingStatus(null);
        setMyDraftPosts([]);
        return;
      }

      try {
        const [authRes, myRes] = await Promise.all([
          fetch(`${apiUrl}/auth/me`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${apiUrl}/forum-posts/me`, {
            headers: { Authorization: `Bearer ${token}` },
          }).catch(() => null),
          fetchPostingStatus(token),
        ]);

        if (authRes.ok) {
          const data = await authRes.json();
          setCurrentUser(data);
        } else if (authRes.status === 401) {
          setCurrentUser(null);
        }

        if (myRes && myRes.ok) {
          const myData: ForumPost[] = await myRes
            .json()
            .then((d) => (Array.isArray(d) ? d : []));
          // Keep only PENDING_REVIEW & REJECTED here; PUBLISHED posts stream cleanly from paginated /forum-posts
          setMyDraftPosts(
            myData.filter(
              (p) => p?.id && p.status !== 'PUBLISHED',
            ),
          );
        }
      } catch {
        // ignore
      }
    };

    syncAuthAndMyDrafts();

    fetch(`${apiUrl}/locations/cities`)
      .then((r) => (r.ok ? r.json() : null))
      .then((cityData) => {
        if (cityData) {
          setCities(Array.isArray(cityData) ? cityData : cityData.data || []);
        }
      })
      .catch(() => {});

    window.addEventListener('haven:user-updated', syncAuthAndMyDrafts);
    return () => {
      forumAbortRef.current?.abort();
      window.removeEventListener('haven:user-updated', syncAuthAndMyDrafts);
    };
  }, [apiUrl]);

  // 1b. Fetch Page 1 of Paginated Public Forum Posts whenever filters change
  useEffect(() => {
    forumAbortRef.current?.abort();
    const controller = new AbortController();
    forumAbortRef.current = controller;
    const requestVersion = ++forumQueryVersionRef.current;

    currentPageRef.current = 1;
    isFetchingMoreRef.current = false;
    setLoadingMore(false);
    setLoadMoreError(false);
    setLoading(true);

    const queryString = buildForumQueryParams(1, FORUM_PAGE_SIZE, {
      cityId: selectedCityFilter,
      needType: selectedNeedTypeFilter,
      needSaleType: selectedNeedSaleTypeFilter,
    });

    fetch(`${apiUrl}/forum-posts?${queryString}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Forum HTTP ${res.status}`);
        return res.json();
      })
      .then((payload) => {
        if (requestVersion !== forumQueryVersionRef.current) return;
        const items: ForumPost[] = Array.isArray(payload)
          ? payload
          : Array.isArray(payload?.data)
            ? payload.data
            : [];
        const totalPages =
          typeof payload?.meta?.totalPages === 'number'
            ? payload.meta.totalPages
            : items.length >= FORUM_PAGE_SIZE
              ? 2
              : 1;
        const more = items.length > 0 && 1 < totalPages;

        setPosts(items);
        currentPageRef.current = 1;
        hasMoreRef.current = more;
        setHasMore(more);
      })
      .catch((err: any) => {
        if (err?.name === 'AbortError') return;
        console.error('Failed to fetch forum posts:', err);
      })
      .finally(() => {
        if (requestVersion === forumQueryVersionRef.current) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [
    apiUrl,
    buildForumQueryParams,
    selectedCityFilter,
    selectedNeedTypeFilter,
    selectedNeedSaleTypeFilter,
  ]);

  // 1c. Load next batch for Infinite Scroll
  const loadMoreForumPosts = useCallback(async () => {
    if (
      loading ||
      isFetchingMoreRef.current ||
      !hasMoreRef.current
    ) {
      return;
    }

    isFetchingMoreRef.current = true;
    setLoadingMore(true);
    setLoadMoreError(false);

    const requestVersion = forumQueryVersionRef.current;
    const nextPage = currentPageRef.current + 1;
    const controller = new AbortController();
    forumAbortRef.current = controller;

    const queryString = buildForumQueryParams(nextPage, FORUM_PAGE_SIZE);

    try {
      const res = await fetch(`${apiUrl}/forum-posts?${queryString}`, {
        signal: controller.signal,
      });

      if (requestVersion !== forumQueryVersionRef.current) return;
      if (!res.ok) throw new Error(`Forum HTTP ${res.status}`);

      const payload = await res.json();
      if (requestVersion !== forumQueryVersionRef.current) return;

      const incoming: ForumPost[] = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data)
          ? payload.data
          : [];

      setPosts((prev) => {
        const existingIds = new Set(prev.map((p) => p.id));
        const uniqueIncoming = incoming.filter(
          (p) => p?.id && !existingIds.has(p.id),
        );
        return uniqueIncoming.length > 0 ? [...prev, ...uniqueIncoming] : prev;
      });

      currentPageRef.current = nextPage;
      const totalPages =
        typeof payload?.meta?.totalPages === 'number'
          ? payload.meta.totalPages
          : incoming.length >= FORUM_PAGE_SIZE
            ? nextPage + 1
            : nextPage;
      const more = incoming.length > 0 && nextPage < totalPages;
      hasMoreRef.current = more;
      setHasMore(more);
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      if (requestVersion === forumQueryVersionRef.current) {
        console.warn('Error loading more forum posts:', err);
        setLoadMoreError(true);
      }
    } finally {
      if (requestVersion === forumQueryVersionRef.current) {
        isFetchingMoreRef.current = false;
        setLoadingMore(false);
      }
    }
  }, [apiUrl, buildForumQueryParams, loading]);

  // 1d. IntersectionObserver prefetch before hitting the bottom of the forum feed
  useEffect(() => {
    if (
      loading ||
      loadingMore ||
      loadMoreError ||
      !hasMore ||
      posts.length === 0
    ) {
      return;
    }

    const sentinel = loadMoreSentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadMoreForumPosts();
        }
      },
      {
        root: null,
        rootMargin: '500px 0px',
        threshold: 0,
      },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [
    loading,
    loadingMore,
    loadMoreError,
    hasMore,
    posts.length,
    loadMoreForumPosts,
  ]);

  // Realtime Socket.IO updates for forum post AI moderation & live approvals
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleForumPostCreated = (approvedPost: ForumPost) => {
      if (!approvedPost?.id) return;
      // Once published, remove from myDraftPosts so it won't duplicate
      setMyDraftPosts((prev) => prev.filter((p) => p.id !== approvedPost.id));
      setPosts((prev) => {
        const exists = prev.some((p) => p.id === approvedPost.id);
        if (exists) {
          return prev.map((p) =>
            p.id === approvedPost.id ? { ...p, ...approvedPost, status: 'PUBLISHED' } : p,
          );
        }
        return [{ ...approvedPost, status: 'PUBLISHED' }, ...prev];
      });
    };

    const handleForumPostModerated = (data: {
      forumPostId: string;
      status: ForumPostStatus;
      decision: string;
      reasons: string[];
    }) => {
      if (!data?.forumPostId) return;
      const applyModerationUpdate = (list: ForumPost[]) =>
        list.map((p) =>
          p.id === data.forumPostId
            ? {
              ...p,
              status: data.status,
              moderation: {
                ...p.moderation,
                decision: data.decision,
                reasons: data.reasons,
              },
            }
            : p,
        );

      if (data.status === 'PUBLISHED') {
        setMyDraftPosts((prev) => {
          const found = prev.find((p) => p.id === data.forumPostId);
          if (found) {
            const promoted: ForumPost = {
              ...found,
              status: 'PUBLISHED',
              moderation: {
                ...found.moderation,
                decision: data.decision,
                reasons: data.reasons,
              },
            };
            setPosts((curr) =>
              curr.some((p) => p.id === promoted.id)
                ? applyModerationUpdate(curr)
                : [promoted, ...curr],
            );
          }
          return prev.filter((p) => p.id !== data.forumPostId);
        });
        setPosts(applyModerationUpdate);
      } else {
        setMyDraftPosts(applyModerationUpdate);
        setPosts(applyModerationUpdate);
      }

      const token =
        typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
      if (token) {
        fetchPostingStatus(token);
      }
    };

    const handleForumPostDeleted = (data: { forumPostId: string }) => {
      if (!data?.forumPostId) return;
      setMyDraftPosts((prev) => prev.filter((p) => p.id !== data.forumPostId));
      setPosts((prev) => prev.filter((p) => p.id !== data.forumPostId));
    };

    socket.on('forum_post:created', handleForumPostCreated);
    socket.on('forum_post:moderated', handleForumPostModerated);
    socket.on('forum_post:deleted', handleForumPostDeleted);

    return () => {
      socket.off('forum_post:created', handleForumPostCreated);
      socket.off('forum_post:moderated', handleForumPostModerated);
      socket.off('forum_post:deleted', handleForumPostDeleted);
    };
  }, []);

  // When city changes in modal -> fetch districts
  useEffect(() => {
    if (!selectedCityId) {
      setDistricts([]);
      setSelectedDistrictId('');
      setWards([]);
      setSelectedWardId('');
      return;
    }

    async function fetchDistricts() {
      try {
        const res = await fetch(`${apiUrl}/locations/cities/${selectedCityId}/districts`);
        if (res.ok) {
          const data = await res.json();
          setDistricts(Array.isArray(data) ? data : data.data || []);
        }
      } catch {
        setDistricts([]);
      }
      setSelectedDistrictId('');
      setWards([]);
      setSelectedWardId('');
    }

    fetchDistricts();
  }, [selectedCityId, apiUrl]);

  // When district changes in modal -> fetch wards
  useEffect(() => {
    if (!selectedDistrictId) {
      setWards([]);
      setSelectedWardId('');
      return;
    }

    async function fetchWards() {
      try {
        const res = await fetch(`${apiUrl}/locations/districts/${selectedDistrictId}/wards`);
        if (res.ok) {
          const data = await res.json();
          setWards(Array.isArray(data) ? data : data.data || []);
        }
      } catch {
        setWards([]);
      }
      setSelectedWardId('');
    }

    fetchWards();
  }, [selectedDistrictId, apiUrl]);

  // Handle open create modal
  const handleOpenCreateModal = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
    if (!token) {
      openAuthModal({ postLogin: 'home' });
      return;
    }
    if (postingStatus && !postingStatus.canPost) {
      return;
    }
    setFormError('');
    setIsModalOpen(true);
  };

  // Submit new post
  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
    if (!token) {
      openAuthModal({ postLogin: 'home' });
      return;
    }

    const trimmedTitle = titleInput.trim();
    const trimmedDetail = detailInput.trim();

    if (!trimmedTitle || trimmedTitle.length < 5) {
      setFormError('Tiêu đề cần có ít nhất 5 ký tự.');
      return;
    }
    if (!trimmedDetail || trimmedDetail.length < 10) {
      setFormError('Chi tiết nhu cầu cần có ít nhất 10 ký tự.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`${apiUrl}/forum-posts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: trimmedTitle,
          detail: trimmedDetail,
          needSaleType: needSaleTypeInput || undefined,
          needType: needTypeInput || undefined,
          cityId: selectedCityId || undefined,
          districtId: selectedDistrictId || undefined,
          wardId: selectedWardId || undefined,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        const msg = Array.isArray(errorData?.message)
          ? errorData.message.join(', ')
          : errorData?.message || 'Có lỗi xảy ra khi đăng tin. Vui lòng thử lại.';
        setFormError(msg);
        return;
      }

      const createdPayload: ForumPost & { deletedRejectedPostIds?: string[] } = await res.json();
      const deletedIds = new Set(createdPayload.deletedRejectedPostIds || []);
      setPosts((prev) => prev.filter((p) => !deletedIds.has(p.id)));
      setMyDraftPosts((prev) => {
        const cleaned = prev.filter((p) => !deletedIds.has(p.id));
        return cleaned.some((p) => p.id === createdPayload.id)
          ? cleaned
          : [createdPayload, ...cleaned];
      });
      await fetchPostingStatus(token);
      setTitleInput('');
      setDetailInput('');
      setNeedSaleTypeInput('RENT');
      setNeedTypeInput('APARTMENT');
      setSelectedCityId('');
      setSelectedDistrictId('');
      setSelectedWardId('');
      setIsModalOpen(false);
    } catch {
      setFormError('Không thể kết nối đến máy chủ. Vui lòng thử lại sau.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete post
  const handleDeletePost = async (postId: string) => {
    if (!confirm('Bạn có chắc chắn muốn xóa bài đăng này không?')) return;

    const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
    if (!token) return;

    setDeletingId(postId);
    try {
      const res = await fetch(`${apiUrl}/forum-posts/${postId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        setMyDraftPosts((prev) => prev.filter((p) => p.id !== postId));
        setPosts((prev) => prev.filter((p) => p.id !== postId));
      } else {
        alert('Không thể xóa bài đăng. Vui lòng thử lại sau.');
      }
    } catch {
      alert('Lỗi kết nối máy chủ khi xóa bài đăng.');
    } finally {
      setDeletingId(null);
    }
  };

  // Direct Message to Author
  const handleContactAuthor = (authorId: string, postId?: string) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
    if (!token) {
      openAuthModal({ postLogin: 'home' });
      return;
    }

    if (currentUser?.id === authorId) {
      return;
    }

    const query = postId
      ? `userId=${authorId}&forumPostId=${postId}`
      : `userId=${authorId}`;
    router.push(`/messages?${query}`);
  };

  // Merged & filtered posts (user's own PENDING_REVIEW/REJECTED posts + paginated PUBLISHED posts)
  const filteredPosts = useMemo(() => {
    const mergedMap = new Map<string, ForumPost>();
    const sortedDrafts = [...myDraftPosts].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    for (const p of [...sortedDrafts, ...posts]) {
      if (p?.id && !mergedMap.has(p.id)) {
        mergedMap.set(p.id, p);
      }
    }

    return Array.from(mergedMap.values()).filter((p) => {
      // 1. NeedSaleType filter
      if (selectedNeedSaleTypeFilter && p.needSaleType !== selectedNeedSaleTypeFilter) {
        return false;
      }

      // 2. NeedType filter
      if (selectedNeedTypeFilter && p.needType !== selectedNeedTypeFilter) {
        return false;
      }

      // 3. City filter
      if (selectedCityFilter && p.cityId !== selectedCityFilter) {
        return false;
      }

      return true;
    });
  }, [myDraftPosts, posts, selectedCityFilter, selectedNeedSaleTypeFilter, selectedNeedTypeFilter]);

  // Helper avatar URL
  const getAvatarUrl = (url?: string | null) => {
    if (!url) return null;
    return url.startsWith('http') ? url : `${apiUrl}${url}`;
  };

  return (
    <div className="flex flex-col min-h-screen bg-surface">
      <main className="flex-1 w-full pt-6 pb-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row items-start gap-6 lg:gap-8">
          {/* Left Column: Hero & Filter Controls */}
          <aside className="w-full lg:w-[380px] xl:w-[420px] flex-shrink-0 flex flex-col gap-4 lg:sticky lg:top-6 self-start">
            {/* Header Hero Banner */}
            <div className="bg-gradient-to-br from-surface-card to-surface-container/50 border border-border-subtle rounded-3xl p-5 sm:p-6 shadow-[0_4px_24px_rgba(0,0,0,0.03)] relative overflow-hidden">
              <div className="flex flex-col sm:flex-row lg:flex-col sm:items-center lg:items-stretch sm:justify-between gap-4">
                <div className="max-w-xl">
                  <h1 className="font-headline-md text-xl sm:text-2xl font-bold text-ink-primary leading-tight">
                    Nhu cầu tìm kiếm bất động sản
                  </h1>
                  <p className="mt-2 text-ink-secondary text-xs sm:text-sm leading-relaxed">
                    Đăng nhu cầu tìm nhà của bạn để các tư vấn viên và chủ nhà liên hệ trực tiếp.
                  </p>
                </div>

                <div className="flex-shrink-0 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={handleOpenCreateModal}
                    disabled={Boolean(postingStatus && !postingStatus.canPost)}
                    className="w-full sm:w-auto lg:w-full px-5 py-3 rounded-2xl bg-primary text-on-primary font-semibold text-sm shadow-md hover:bg-primary/90 active:scale-98 disabled:opacity-55 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      {postingStatus?.isBanned
                        ? 'lock_clock'
                        : postingStatus?.blockReason === 'PENDING_REVIEW'
                          ? 'progress_activity'
                          : postingStatus && !postingStatus.canPost
                            ? 'schedule'
                            : 'add'}
                    </span>
                    <span>
                      {postingStatus?.isBanned
                        ? 'Tạm khóa đăng tin 72 giờ'
                        : postingStatus?.blockReason === 'PENDING_REVIEW'
                          ? 'Đang chờ AI duyệt bài...'
                          : postingStatus && !postingStatus.canPost
                            ? 'Đang chờ đủ 24 giờ'
                            : 'Đăng tin tìm kiếm'}
                    </span>
                  </button>
                  {postingStatus && !postingStatus.canPost && postingStatus.message && (
                    <div
                      className={`px-3 py-2 rounded-xl border text-[11.5px] leading-relaxed ${
                        postingStatus.isBanned
                          ? 'bg-rose-500/10 border-rose-500/30 text-rose-700'
                          : 'bg-amber-500/10 border-amber-500/25 text-amber-800'
                      }`}
                    >
                      {postingStatus.message}
                    </div>
                  )}
                  {postingStatus &&
                    !postingStatus.isBanned &&
                    (postingStatus.recentViolationCount ?? 0) > 0 && (
                      <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11.5px] text-amber-800 leading-relaxed">
                        Lưu ý: Bạn đã có{' '}
                        <strong>
                          {postingStatus.recentViolationCount}/{postingStatus.maxViolations ?? 3}
                        </strong>{' '}
                        bài đăng diễn đàn vi phạm kiểm duyệt trong 72 giờ qua. Nếu đạt{' '}
                        {postingStatus.maxViolations ?? 3} bài vi phạm, tính năng đăng tin diễn đàn sẽ bị khóa 72 giờ.
                      </div>
                    )}
                </div>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="bg-surface-card border border-border-subtle p-4 sm:p-5 rounded-3xl shadow-xs">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-ink-primary uppercase tracking-wider">
                  <span className="material-symbols-outlined text-[16px] text-primary">tune</span>
                  <span>Bộ lọc tìm kiếm</span>
                </div>
                {(selectedCityFilter || selectedNeedTypeFilter || selectedNeedSaleTypeFilter) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCityFilter('');
                      setSelectedNeedTypeFilter('');
                      setSelectedNeedSaleTypeFilter('');
                    }}
                    className="text-xs font-semibold text-primary hover:underline flex items-center gap-0.5 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[14px]">restart_alt</span>
                    <span>Đặt lại</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2.5 w-full">
                {/* 1. NeedSaleType Filter (Thuê / Mua) */}
                <div className="relative">
                  <select
                    value={selectedNeedSaleTypeFilter}
                    onChange={(e) => setSelectedNeedSaleTypeFilter(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs sm:text-sm rounded-xl bg-surface-container/60 hover:bg-surface-container border border-border-subtle text-ink-primary focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-medium cursor-pointer"
                  >
                    <option value="">Tất cả hình thức (Thuê / Mua)</option>
                    {NEED_SALE_TYPE_OPTIONS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 2. NeedType Filter (Loại BĐS) */}
                <div className="relative">
                  <select
                    value={selectedNeedTypeFilter}
                    onChange={(e) => setSelectedNeedTypeFilter(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs sm:text-sm rounded-xl bg-surface-container/60 hover:bg-surface-container border border-border-subtle text-ink-primary focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-medium cursor-pointer"
                  >
                    <option value="">Tất cả loại BĐS</option>
                    {NEED_TYPE_OPTIONS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 3. City Quick Filter */}
                <div className="relative">
                  <select
                    value={selectedCityFilter}
                    onChange={(e) => setSelectedCityFilter(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs sm:text-sm rounded-xl bg-surface-container/60 hover:bg-surface-container border border-border-subtle text-ink-primary focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-medium cursor-pointer"
                  >
                    <option value="">Tất cả tỉnh / thành</option>
                    {cities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </aside>

          {/* Right Column: Post Feed */}
          <div className="flex-1 min-w-0 w-full">
            {/* Post Feed */}
            {loading ? (
              <div className="flex flex-col gap-4">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="bg-surface-card border border-border-subtle rounded-2xl p-6 animate-pulse flex flex-col gap-4"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-full bg-surface-container" />
                      <div className="flex flex-col gap-1.5 flex-1">
                        <div className="h-4 bg-surface-container rounded w-1/4" />
                        <div className="h-3 bg-surface-container rounded w-1/6" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <div className="h-6 w-20 bg-surface-container rounded-full" />
                        <div className="h-6 w-24 bg-surface-container rounded-full" />
                      </div>
                      <div className="h-8 w-24 bg-surface-container rounded-xl" />
                    </div>
                    <div className="h-5 bg-surface-container rounded w-3/4" />
                    <div className="h-4 bg-surface-container rounded w-full" />
                    <div className="h-4 bg-surface-container rounded w-5/6" />
                  </div>
                ))}
              </div>
            ) : filteredPosts.length === 0 ? (
              <div className="bg-surface-card rounded-2xl border border-border-subtle p-10 text-center flex flex-col items-center max-w-md mx-auto my-8 shadow-sm">
                <div className="w-16 h-16 rounded-full bg-surface-container flex items-center justify-center text-ink-tertiary mb-4">
                  <span className="material-symbols-outlined text-[32px]">forum</span>
                </div>
                <h3 className="text-lg font-bold text-ink-primary mb-1">
                  {selectedCityFilter || selectedNeedTypeFilter || selectedNeedSaleTypeFilter
                    ? 'Không tìm thấy bài đăng phù hợp'
                    : 'Chưa có tin tìm kiếm nào'}
                </h3>
                <p className="text-ink-secondary text-sm mb-6 text-center">
                  {selectedCityFilter || selectedNeedTypeFilter || selectedNeedSaleTypeFilter
                    ? 'Thử thay đổi bộ lọc hình thức, loại nhà đất hoặc khu vực.'
                    : 'Bạn đang cần tìm phòng trọ, căn hộ hoặc nhà nguyên căn? Đăng bài ngay để các sale bất động sản tư vấn giúp bạn!'}
                </p>
                {selectedCityFilter || selectedNeedTypeFilter || selectedNeedSaleTypeFilter ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCityFilter('');
                      setSelectedNeedTypeFilter('');
                      setSelectedNeedSaleTypeFilter('');
                    }}
                    className="px-4 py-2 rounded-xl bg-surface-container text-ink-primary text-sm font-medium hover:bg-surface-container-high transition-colors cursor-pointer"
                  >
                    Xóa tất cả bộ lọc
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleOpenCreateModal}
                    className="px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary/90 shadow-sm transition-all cursor-pointer"
                  >
                    Đăng tin đầu tiên ngay
                  </button>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {filteredPosts.map((post) => {
                  const isOwner = currentUser?.id === post.userId;
                  const avatarSrc = getAvatarUrl(post.user?.avatarUrl);
                  const authorName = post.user?.fullName || 'Người dùng Homers';
                  const locationStr = formatLocationString(post);
                  const needTypeLabel = getNeedTypeLabel(post.needType);
                  const needSaleTypeLabel = getNeedSaleTypeLabel(post.needSaleType);
                  const isRent = post.needSaleType === 'RENT';

                  return (
                    <article
                      key={post.id}
                      className="bg-surface-card rounded-2xl border border-border-subtle p-5 sm:p-6 shadow-[0_2px_8px_rgba(0,0,0,0.03)] hover:border-ink-secondary/20 hover:shadow-md transition-all duration-200"
                    >
                      {/* Top: Author header */}
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div className="flex items-center gap-3">
                          <Link
                            href={`/profile/${post.userId}`}
                            onClick={(e) => {
                              const token =
                                typeof window !== 'undefined'
                                  ? localStorage.getItem('accessToken')
                                  : null;
                              if (!token) {
                                e.preventDefault();
                                openAuthModal({ postLogin: 'home' });
                              }
                            }}
                            className="group flex-shrink-0"
                            title={authorName}
                          >
                            {avatarSrc ? (
                              <img
                                src={avatarSrc}
                                alt={authorName}
                                className="w-11 h-11 rounded-full object-cover ring-1 ring-border-subtle group-hover:ring-primary transition-all"
                              />
                            ) : (
                              <div className="w-11 h-11 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center text-sm ring-1 ring-border-subtle group-hover:bg-primary group-hover:text-on-primary transition-all">
                                {authorName.charAt(0).toUpperCase()}
                              </div>
                            )}
                          </Link>

                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <Link
                                href={`/profile/${post.userId}`}
                                onClick={(e) => {
                                  const token =
                                    typeof window !== 'undefined'
                                      ? localStorage.getItem('accessToken')
                                      : null;
                                  if (!token) {
                                    e.preventDefault();
                                    openAuthModal({ postLogin: 'home' });
                                  }
                                }}
                                className="font-bold text-sm sm:text-base text-ink-primary hover:underline hover:text-primary transition-colors"
                              >
                                {authorName}
                              </Link>
                              {isOwner && (
                                <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[11px] font-semibold">
                                  Tin của bạn
                                </span>
                              )}
                              {isOwner && post.status === 'PENDING_REVIEW' && (
                                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 border border-amber-500/30 text-[11px] font-semibold">
                                  Đang kiểm duyệt ⏳
                                </span>
                              )}
                              {isOwner && post.status === 'REJECTED' && (
                                <span className="px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-600 border border-rose-500/30 text-[11px] font-semibold">
                                  {isSystemAiModerationError(post.moderation?.reasons)
                                    ? 'AI quá tải tạm thời ⚠️'
                                    : 'Bị từ chối ⚠️'}
                                </span>
                              )}
                            </div>
                            <span className="text-xs text-ink-tertiary">
                              {formatRelativeTime(post.createdAt)}
                            </span>
                          </div>
                        </div>

                        {/* Owner delete button */}
                        {isOwner && (
                          <button
                            type="button"
                            onClick={() => handleDeletePost(post.id)}
                            disabled={deletingId === post.id}
                            title="Xóa bài đăng"
                            className="text-ink-tertiary hover:text-error p-1.5 rounded-lg hover:bg-error-container/20 transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[20px]">
                              {deletingId === post.id ? 'hourglass_empty' : 'delete'}
                            </span>
                          </button>
                        )}
                      </div>

                      {/* Badges & Nhắn tin action: NeedSaleType, NeedType, Location & Contact Button */}
                      <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {/* NeedSaleType Badge */}
                          {needSaleTypeLabel && (
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${isRent
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                                : 'bg-blue-50 text-blue-700 border border-blue-200/80'
                                }`}
                            >
                              <span className="material-symbols-outlined text-[13px]">
                                {isRent ? 'key' : 'shopping_bag'}
                              </span>
                              <span>{needSaleTypeLabel}</span>
                            </span>
                          )}

                          {/* NeedType Badge */}
                          {needTypeLabel && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-container text-ink-primary border border-border-subtle text-xs font-semibold">
                              <span className="material-symbols-outlined text-[14px] text-ink-secondary">
                                {post.needType === 'LAND'
                                  ? 'landscape'
                                  : post.needType === 'HOUSE'
                                    ? 'home'
                                    : post.needType === 'OFFICE'
                                      ? 'domain'
                                      : post.needType === 'ROOM'
                                        ? 'hotel'
                                        : 'apartment'}
                              </span>
                              <span>{needTypeLabel}</span>
                            </span>
                          )}

                          {/* Location Badge */}
                          {locationStr && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-accent-warm/10 text-accent-warm border border-accent-warm/25 text-xs font-semibold">
                              <span className="material-symbols-outlined text-[14px]">location_on</span>
                              <span>{locationStr}</span>
                            </span>
                          )}
                        </div>

                        {/* Action: Nhắn tin button on same row with badges */}
                        {!isOwner && (
                          <button
                            type="button"
                            onClick={() => handleContactAuthor(post.userId, post.id)}
                            className="px-3.5 py-1.5 rounded-xl bg-primary text-on-primary font-semibold text-xs sm:text-sm shadow-sm hover:bg-primary/90 active:scale-98 transition-all flex items-center gap-1.5 cursor-pointer group flex-shrink-0"
                          >
                            <svg
                              className="w-3.5 h-3.5 transition-transform group-hover:scale-110"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <line x1="22" y1="2" x2="11" y2="13" />
                              <polygon points="22 2 15 22 11 13 2 9 22 2" fill="none" />
                            </svg>
                            <span>Liên hệ</span>
                          </button>
                        )}
                      </div>

                      {/* Middle: Title & Detail */}
                      <div>
                        <h2 className="text-base sm:text-lg font-bold text-ink-primary mb-2 leading-snug">
                          {post.title}
                        </h2>
                        <p className="text-ink-secondary text-sm sm:text-[15px] leading-relaxed whitespace-pre-wrap break-words">
                          {post.detail}
                        </p>
                      </div>

                      {/* AI Moderation Status Banner for Author */}
                      {isOwner && post.status === 'PENDING_REVIEW' && (
                        <div className="mt-3.5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-800 flex items-center gap-2">
                          <span
                            className="material-symbols-outlined text-[17px] animate-spin select-none shrink-0"
                            aria-hidden="true"
                          >
                            progress_activity
                          </span>
                          <span>
                            Bài đăng đang chờ hàng đợi AI kiểm duyệt nội dung và sẽ tự động hiển thị công khai ngay khi hoàn tất...
                          </span>
                        </div>
                      )}

                      {isOwner &&
                        post.status === 'REJECTED' && (
                          <div className="mt-3.5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs">
                            <div className="font-semibold text-rose-600 flex items-center gap-1.5">
                              <span
                                className="material-symbols-outlined text-[16px] select-none shrink-0"
                                aria-hidden="true"
                              >
                                gpp_bad
                              </span>
                              <span>
                                {isSystemAiModerationError(post.moderation?.reasons)
                                  ? 'Tạm hoãn kiểm duyệt (AI quá tải):'
                                  : 'Lý do từ chối kiểm duyệt (AI):'}
                              </span>
                            </div>
                            {post.moderation?.reasons &&
                              post.moderation.reasons.length > 0 ? (
                              <ul className="list-disc list-inside mt-1.5 text-ink-secondary space-y-0.5 break-words">
                                {post.moderation.reasons.map((r, i) => (
                                  <li key={i}>{formatModerationReason(r)}</li>
                                ))}
                              </ul>
                            ) : (
                              <p className="mt-1 text-ink-secondary">
                                Nội dung không phù hợp với tiêu chuẩn cộng đồng Homers.
                              </p>
                            )}
                            {isSystemAiModerationError(post.moderation?.reasons) ? (
                              <button
                                type="button"
                                onClick={() => handleRetryForumModeration(post.id)}
                                disabled={retryingId === post.id}
                                className="mt-2.5 px-3.5 py-1.5 rounded-lg bg-primary text-on-primary font-semibold text-xs hover:opacity-90 disabled:opacity-60 transition-all inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <span
                                  className={`material-symbols-outlined text-[15px] select-none shrink-0 ${retryingId === post.id ? 'animate-spin' : ''
                                    }`}
                                  aria-hidden="true"
                                >
                                  {retryingId === post.id ? 'progress_activity' : 'refresh'}
                                </span>
                                <span>
                                  {retryingId === post.id ? 'Đang gửi duyệt lại...' : 'Gửi duyệt lại ngay'}
                                </span>
                              </button>
                            ) : (
                              <p className="mt-2 text-[11.5px] text-ink-tertiary italic">
                                Bài đăng bị từ chối này sẽ tự động bị xóa khi bạn đăng bài mới tiếp theo.
                              </p>
                            )}
                          </div>
                        )}
                    </article>
                  );
                })}

                {/* Seamless inline skeleton cards when infinite-scrolling next forum batch */}
                {loadingMore &&
                  [1, 2].map((i) => (
                    <div
                      key={`forum-load-more-skeleton-${i}`}
                      className="bg-surface-card border border-border-subtle rounded-2xl p-6 animate-pulse flex flex-col gap-4"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-full bg-surface-container" />
                        <div className="flex flex-col gap-1.5 flex-1">
                          <div className="h-4 bg-surface-container rounded w-1/4" />
                          <div className="h-3 bg-surface-container rounded w-1/6" />
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <div className="h-6 w-20 bg-surface-container rounded-full" />
                          <div className="h-6 w-24 bg-surface-container rounded-full" />
                        </div>
                        <div className="h-8 w-24 bg-surface-container rounded-xl" />
                      </div>
                      <div className="h-5 bg-surface-container rounded w-3/4" />
                      <div className="h-4 bg-surface-container rounded w-full" />
                    </div>
                  ))}

                {/* Infinite Scroll Sentinel & Bottom Status */}
                <div className="flex flex-col items-center justify-center pt-2 pb-1">
                  <div
                    ref={loadMoreSentinelRef}
                    className="h-1 w-full pointer-events-none"
                    aria-hidden="true"
                  />

                  {loadMoreError ? (
                    <div className="flex items-center gap-2.5 px-4 py-2 rounded-full bg-surface-card border border-border-subtle shadow-2xs text-xs text-ink-secondary">
                      <span>Không thể tải thêm bài đăng</span>
                      <button
                        type="button"
                        onClick={() => loadMoreForumPosts()}
                        className="font-semibold text-accent-warm hover:underline cursor-pointer"
                      >
                        Thử lại
                      </button>
                    </div>
                  ) : !loadingMore && !hasMore && filteredPosts.length >= FORUM_PAGE_SIZE ? (
                    <div className="flex items-center gap-2 text-xs text-ink-tertiary py-2 select-none">
                      <span className="w-8 h-px bg-border-subtle" />
                      <span>Bạn đã xem hết bài đăng cộng đồng phù hợp</span>
                      <span className="w-8 h-px bg-border-subtle" />
                    </div>
                  ) : null}
                </div>
              </div>
            )}

          </div>
        </div>
      </main>

      {/* Modal: Đăng tin tìm kiếm */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div
            className="bg-surface-card rounded-3xl border border-border-subtle shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
            role="dialog"
            aria-modal="true"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle shrink-0">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[22px]">post_add</span>
                <h3 className="font-bold text-lg text-ink-primary">Đăng tin tìm kiếm</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full text-ink-secondary hover:text-ink-primary hover:bg-surface-container flex items-center justify-center transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleCreatePost} className="p-6 flex flex-col gap-4 flex-1 min-h-0 overflow-y-auto">
              {formError && (
                <div className="p-3.5 rounded-xl bg-error-container/40 border border-error/20 text-error text-sm flex items-start gap-2">
                  <span className="material-symbols-outlined text-[18px] flex-shrink-0 mt-0.5">error</span>
                  <span>{formError}</span>
                </div>
              )}

              {/* Title input */}
              <div>
                <label className="block text-xs font-bold text-ink-primary uppercase tracking-wider mb-1.5">
                  Tiêu đề nhu cầu <span className="text-error">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: Tìm Chung cư 2PN tại Thảo Điền, TP Thủ Đức, TP Hồ Chí Minh"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  maxLength={200}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container/50 border border-border-subtle text-sm text-ink-primary placeholder:text-ink-tertiary focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-medium"
                />
                <p className="mt-1 text-[11px] text-ink-tertiary">
                  Nêu rõ loại hình, số phòng và mong muốn để các sale dễ nhận biết.
                </p>
              </div>

              {/* NeedSaleType (Cần thuê / Cần mua) & NeedType (Loại BĐS) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* NeedSaleType */}
                <div>
                  <label className="block text-xs font-bold text-ink-primary uppercase tracking-wider mb-1.5">
                    Hình thức nhu cầu
                  </label>
                  <select
                    value={needSaleTypeInput}
                    onChange={(e) => setNeedSaleTypeInput(e.target.value as NeedSaleType)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-surface-container/50 border border-border-subtle text-ink-primary focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-medium"
                  >
                    {NEED_SALE_TYPE_OPTIONS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* NeedType */}
                <div>
                  <label className="block text-xs font-bold text-ink-primary uppercase tracking-wider mb-1.5">
                    Loại bất động sản
                  </label>
                  <select
                    value={needTypeInput}
                    onChange={(e) => setNeedTypeInput(e.target.value as NeedType)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-surface-container/50 border border-border-subtle text-ink-primary focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-medium"
                  >
                    {NEED_TYPE_OPTIONS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Location Selectors: City, District, Ward */}
              <div>
                <label className="block text-xs font-bold text-ink-primary uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[15px] text-accent-warm">location_on</span>
                  <span>Khu vực tìm kiếm (Tùy chọn)</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {/* City */}
                  <div>
                    <select
                      value={selectedCityId}
                      onChange={(e) => setSelectedCityId(e.target.value)}
                      className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-surface-container/50 border border-border-subtle text-ink-primary focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-medium"
                    >
                      <option value="">Tỉnh / TP</option>
                      {cities.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* District */}
                  <div>
                    <select
                      value={selectedDistrictId}
                      onChange={(e) => setSelectedDistrictId(e.target.value)}
                      disabled={!selectedCityId || districts.length === 0}
                      className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-surface-container/50 border border-border-subtle text-ink-primary focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-medium disabled:opacity-40"
                    >
                      <option value="">Quận / Huyện</option>
                      {districts.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Ward */}
                  <div>
                    <select
                      value={selectedWardId}
                      onChange={(e) => setSelectedWardId(e.target.value)}
                      disabled={!selectedDistrictId || wards.length === 0}
                      className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-surface-container/50 border border-border-subtle text-ink-primary focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-medium disabled:opacity-40"
                    >
                      <option value="">Phường / Xã</option>
                      {wards.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="mt-1 text-[11px] text-ink-tertiary">
                  Bạn có thể chọn đủ Phường/Quận/TP, hoặc chỉ Quận/TP, hoặc chỉ Tỉnh/TP.
                </p>
              </div>

              {/* Detail textarea */}
              <div>
                <label className="block text-xs font-bold text-ink-primary uppercase tracking-wider mb-1.5">
                  Nội dung chi tiết <span className="text-error">*</span>
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder="Mô tả cụ thể nhu cầu: khoảng ngân sách, nội thất, hướng nhà, thời gian cần chuyển vào, tiện ích cần có..."
                  value={detailInput}
                  onChange={(e) => setDetailInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container/50 border border-border-subtle text-sm text-ink-primary placeholder:text-ink-tertiary focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all leading-relaxed resize-none font-medium"
                />
                <p className="mt-1 text-[11px] text-ink-tertiary">
                  Các thông tin cụ thể giúp bạn nhận được các lời mời bất động sản sát với nhu cầu nhất.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-surface-container/60 border border-border-subtle flex items-start gap-2 text-xs text-ink-secondary">
                <span className="material-symbols-outlined text-[18px] text-accent-warm flex-shrink-0 mt-0.5">info</span>
                <span>
                  Tin đăng sẽ hiển thị trên diễn đàn công khai. Bất kỳ chuyên viên sale hoặc chủ nhà nào có bất động sản phù hợp đều có thể nhấn <strong>Liên hệ</strong> trực tiếp với bạn.
                </span>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-border-subtle mt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-border-subtle text-ink-secondary font-medium text-sm hover:bg-surface-container transition-colors cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2.5 rounded-xl bg-primary text-on-primary font-semibold text-sm shadow-sm hover:opacity-90 active:scale-98 transition-all flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting && (
                    <span className="material-symbols-outlined text-[18px] animate-spin">progress_activity</span>
                  )}
                  <span>{isSubmitting ? 'Đang đăng...' : 'Đăng tin ngay'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
