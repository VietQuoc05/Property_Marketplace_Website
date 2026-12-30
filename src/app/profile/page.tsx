'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ProfileSkeleton } from '@/components/ui/Skeleton';
import { openAuthModal } from '@/lib/auth-modal';
import {
  DailyQuestsModal,
  DailyTasksOverview,
  ProfessionalTierIcon,
  getProfessionalScoreTheme,
} from '@/components/DailyQuestsModal';

interface UserProfile {
  id?: string;
  fullName?: string;
  nameChangedAt?: string | null;
  phone?: string | null;
  email?: string | null;
  hidePhone?: boolean;
  hideEmail?: boolean;
  professionalScore?: number;
  avatarUrl?: string | null;
  bio?: string | null;
  cityId?: string | null;
  role?: string;
}

function maskPhoneNumber(phone: string): string {
  const trimmed = phone.trim();
  if (trimmed.length <= 3) {
    return '*'.repeat(trimmed.length);
  }
  return '*'.repeat(trimmed.length - 3) + trimmed.slice(-3);
}

interface NameChangeEligibility {
  canChange: boolean;
  cooldownHours: number;
  lastChangedAt: string | null;
  nextAllowedAt: string | null;
  remainingMs: number;
  remainingHours: number;
  message: string;
}

interface City {
  id: string;
  name: string;
  code?: string;
}

export default function ProfilePage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [cities, setCities] = useState<City[]>([]);
  const [loading, setLoading] = useState(true);

  // Inline edit state for Personal Info
  const [isEditingInfo, setIsEditingInfo] = useState(false);
  const [bioInput, setBioInput] = useState('');
  const [cityInputId, setCityInputId] = useState('');
  const [isSavingInfo, setIsSavingInfo] = useState(false);

  const [updateMessage, setUpdateMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Phone modal state
  const [showPhoneModal, setShowPhoneModal] = useState(false);
  const [newPhone, setNewPhone] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [isSubmittingPhone, setIsSubmittingPhone] = useState(false);

  // Rename modal & 72h eligibility state
  const [showNameModal, setShowNameModal] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [nameError, setNameError] = useState('');
  const [isSubmittingName, setIsSubmittingName] = useState(false);
  const [checkingNameEligibility, setCheckingNameEligibility] = useState(false);
  const [nameEligibility, setNameEligibility] =
    useState<NameChangeEligibility | null>(null);

  // Avatar upload state
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Account privacy settings modal state
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [hidePhoneDraft, setHidePhoneDraft] = useState(false);
  const [hideEmailDraft, setHideEmailDraft] = useState(false);
  const [privacyError, setPrivacyError] = useState('');
  const [isSavingPrivacy, setIsSavingPrivacy] = useState(false);

  // Gamification Daily Quests modal state
  const [showQuestsModal, setShowQuestsModal] = useState(false);
  const [questsOverview, setQuestsOverview] =
    useState<DailyTasksOverview | null>(null);

  const router = useRouter();
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

  useEffect(() => {
    async function fetchData() {
      const token = localStorage.getItem('accessToken');

      if (!token) {
        router.replace('/?auth=1');
        return;
      }

      try {
        // 1. Fetch User Profile (auth/me)
        const userRes = await fetch(`${apiUrl}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!userRes.ok) {
          localStorage.removeItem('accessToken');
          router.replace('/?auth=1');
          return;
        }

        const userData: UserProfile = await userRes.json();
        setUser(userData);
        setBioInput(userData.bio || '');
        setCityInputId(userData.cityId || '');

        // 2. Fetch Name Change Eligibility & Daily Gamification Tasks
        fetch(`${apiUrl}/users/me/name-change-eligibility`, {
          headers: { Authorization: `Bearer ${token}` },
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((eligData) => {
            if (eligData && typeof eligData.canChange === 'boolean') {
              setNameEligibility(eligData);
            }
          })
          .catch(() => {});

        fetch(`${apiUrl}/gamification/me/daily-tasks`, {
          headers: { Authorization: `Bearer ${token}` },
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((tasksData: DailyTasksOverview | null) => {
            if (tasksData && typeof tasksData.professionalScore === 'number') {
              setQuestsOverview(tasksData);
              setUser((prev) =>
                prev
                  ? { ...prev, professionalScore: tasksData.professionalScore }
                  : prev,
              );
            }
          })
          .catch(() => {});

        // 3. Fetch Cities (/locations/cities)
        let loadedCities: City[] = [];
        const citiesRes = await fetch(`${apiUrl}/locations/cities`);
        if (citiesRes.ok) {
          const citiesData = await citiesRes.json();
          if (Array.isArray(citiesData)) {
            loadedCities = citiesData;
          } else if (citiesData.data && Array.isArray(citiesData.data)) {
            loadedCities = citiesData.data;
          }
          setCities(loadedCities);
        }

        // If navigated from location reminder notification (?editLocation=1), open edit mode automatically
        if (typeof window !== 'undefined') {
          const params = new URLSearchParams(window.location.search);
          if (params.get('editLocation') === '1') {
            setCityInputId(userData.cityId || loadedCities[0]?.id || '');
            setIsEditingInfo(true);
            window.history.replaceState({}, document.title, '/profile');
          }
        }
      } catch (err) {
        // Fallback
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [router, apiUrl]);

  useEffect(() => {
    const refreshGamification = () => {
      const token =
        typeof window !== 'undefined'
          ? localStorage.getItem('accessToken')
          : null;
      if (!token) return;
      fetch(`${apiUrl}/gamification/me/daily-tasks`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((tasksData: DailyTasksOverview | null) => {
          if (tasksData && typeof tasksData.professionalScore === 'number') {
            setQuestsOverview(tasksData);
            setUser((prev) =>
              prev
                ? { ...prev, professionalScore: tasksData.professionalScore }
                : prev,
            );
          }
        })
        .catch(() => {});
    };

    window.addEventListener('haven:gamification-updated', refreshGamification);
    return () =>
      window.removeEventListener(
        'haven:gamification-updated',
        refreshGamification,
      );
  }, [apiUrl]);

  const handleStartEditInfo = () => {
    setBioInput(user?.bio || '');
    setCityInputId(user?.cityId || (cities[0]?.id ?? ''));
    setIsEditingInfo(true);
  };

  const handleCancelEditInfo = () => {
    setBioInput(user?.bio || '');
    setCityInputId(user?.cityId || '');
    setIsEditingInfo(false);
  };

  const handleSaveInfo = async () => {
    setUpdateMessage(null);
    setIsSavingInfo(true);

    const token = localStorage.getItem('accessToken');
    try {
      const res = await fetch(`${apiUrl}/users/me`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          bio: bioInput,
          cityId: cityInputId || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        const errorMessage = Array.isArray(data.message)
          ? data.message.join(', ')
          : (data.message || 'Cập nhật thông tin thất bại');
        throw new Error(errorMessage);
      }

      setUser((prev) => (prev ? { ...prev, bio: data.bio, cityId: data.cityId } : null));
      setIsEditingInfo(false);
      setUpdateMessage({ type: 'success', text: 'Cập nhật thông tin cá nhân thành công.' });
      setTimeout(() => setUpdateMessage(null), 3000);
    } catch (err: any) {
      const errorText = err.message || 'Không thể lưu thông tin.';
      setUpdateMessage({ type: 'error', text: errorText });
    } finally {
      setIsSavingInfo(false);
    }
  };

  // Avatar Click -> File Picker -> Upload (POST /users/avatar)
  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingAvatar(true);
    setUpdateMessage(null);

    const token = localStorage.getItem('accessToken');
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch(`${apiUrl}/users/avatar`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Tải ảnh đại diện thất bại');
      }

      const newAvatarUrl = data.imageUrl || data.avatarUrl;
      setUser((prev) => (prev ? { ...prev, avatarUrl: newAvatarUrl } : null));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('haven:user-updated'));
      }
    } catch (err: any) {
      setUpdateMessage({ type: 'error', text: err.message || 'Không thể tải ảnh đại diện lên.' });
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  // Open Edit Name Modal & Check 72h Eligibility via GET /users/me/name-change-eligibility
  const handleOpenEditNameModal = async () => {
    setNameError('');
    setNewFullName(user?.fullName || '');
    setShowNameModal(true);

    const token = localStorage.getItem('accessToken');
    if (!token) return;

    setCheckingNameEligibility(true);
    try {
      const res = await fetch(`${apiUrl}/users/me/name-change-eligibility`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data: NameChangeEligibility = await res.json();
        setNameEligibility(data);
      }
    } catch {
      // Fallback to existing eligibility state
    } finally {
      setCheckingNameEligibility(false);
    }
  };

  // Submit New Name via PATCH /users/me/name
  const handleChangeNameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNameError('');

    const normalized = newFullName.trim().replace(/\s+/g, ' ');
    if (normalized.length < 2) {
      setNameError('Tên hiển thị phải có ít nhất 2 ký tự.');
      return;
    }
    if (normalized.length > 60) {
      setNameError('Tên hiển thị không được vượt quá 60 ký tự.');
      return;
    }
    if (normalized === (user?.fullName || '').trim()) {
      setNameError('Tên mới trùng với tên hiện tại của bạn.');
      return;
    }

    const token = localStorage.getItem('accessToken');
    if (!token) return;

    setIsSubmittingName(true);
    try {
      const res = await fetch(`${apiUrl}/users/me/name`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ fullName: normalized }),
      });

      const data = await res.json();
      if (!res.ok) {
        const msg = Array.isArray(data.message)
          ? data.message.join(', ')
          : data.message || 'Đổi tên thất bại.';
        throw new Error(msg);
      }

      const updatedFullName = data.user?.fullName || normalized;
      setUser((prev) =>
        prev
          ? {
              ...prev,
              fullName: updatedFullName,
              nameChangedAt: data.user?.nameChangedAt || new Date().toISOString(),
            }
          : null
      );
      if (data.eligibility) {
        setNameEligibility(data.eligibility);
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('haven:user-updated'));
      }
      setShowNameModal(false);
      setUpdateMessage({
        type: 'success',
        text: 'Đổi tên hiển thị thành công! Bạn có thể đổi tên tiếp sau 3 ngày (72 giờ).',
      });
      setTimeout(() => setUpdateMessage(null), 4000);
    } catch (err: any) {
      setNameError(err.message || 'Không thể đổi tên hiển thị.');
    } finally {
      setIsSubmittingName(false);
    }
  };

  // Add Phone Number (POST /users/me/phone)
  const handleAddPhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneError('');
    setIsSubmittingPhone(true);

    const token = localStorage.getItem('accessToken');
    try {
      const res = await fetch(`${apiUrl}/users/me/phone`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ phone: newPhone }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Cập nhật số điện thoại thất bại');
      }

      setUser((prev) => (prev ? { ...prev, phone: data.phone || newPhone } : null));
      setShowPhoneModal(false);
      setNewPhone('');
    } catch (err: any) {
      setPhoneError(err.message || 'Số điện thoại không hợp lệ');
    } finally {
      setIsSubmittingPhone(false);
    }
  };

  const handleOpenPrivacyModal = () => {
    setHidePhoneDraft(Boolean(user?.hidePhone));
    setHideEmailDraft(Boolean(user?.hideEmail));
    setPrivacyError('');
    setShowPrivacyModal(true);
  };

  const handleSavePrivacySettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setPrivacyError('');
    setIsSavingPrivacy(true);

    const token = localStorage.getItem('accessToken');
    if (!token) {
      openAuthModal({ postLogin: 'home' });
      return;
    }

    try {
      const res = await fetch(`${apiUrl}/users/me/privacy`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          hidePhone: hidePhoneDraft,
          hideEmail: hideEmailDraft,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        const msg = Array.isArray(data.message)
          ? data.message.join(', ')
          : data.message || 'Cập nhật cài đặt tài khoản thất bại.';
        throw new Error(msg);
      }

      setUser((prev) =>
        prev
          ? {
              ...prev,
              hidePhone:
                typeof data.hidePhone === 'boolean'
                  ? data.hidePhone
                  : hidePhoneDraft,
              hideEmail:
                typeof data.hideEmail === 'boolean'
                  ? data.hideEmail
                  : hideEmailDraft,
            }
          : null,
      );
      setShowPrivacyModal(false);
      setUpdateMessage({
        type: 'success',
        text: 'Đã lưu cài đặt quyền riêng tư tài khoản.',
      });
      setTimeout(() => setUpdateMessage(null), 3500);
    } catch (err: any) {
      setPrivacyError(err.message || 'Không thể lưu cài đặt tài khoản.');
    } finally {
      setIsSavingPrivacy(false);
    }
  };

  const handleLogout = async () => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      try {
        await fetch(`${apiUrl}/auth/logout`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
      } catch (e) {
        // Continue cleanup regardless
      }
    }
    localStorage.removeItem('accessToken');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('haven:user-updated'));
    }
    router.push('/');
  };

  if (loading) {
    return <ProfileSkeleton isOwn={true} />;
  }

  const initialLetters = user?.fullName
    ? user.fullName.split(' ').map((n) => n[0]).join('').substring(0, 2).toUpperCase()
    : 'US';

  const userCityName = cities.find((c) => c.id === user?.cityId)?.name || 'Chưa cập nhật khu vực';

  const displayAvatar = user?.avatarUrl
    ? (user.avatarUrl.startsWith('http') ? user.avatarUrl : `${apiUrl}${user.avatarUrl}`)
    : undefined;

  const currentScore = user?.professionalScore ?? 0;
  const scoreTheme = getProfessionalScoreTheme(currentScore);
  const hasUnfinishedDailyTasks = questsOverview
    ? questsOverview.tasks.some((t) => !t.completed)
    : false;

  return (
    <div className="flex flex-col min-h-screen bg-surface">
      <main className="flex-1 max-w-6xl 2xl:max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 pt-3 sm:pt-4 pb-16 flex flex-col gap-5 sm:gap-6">
        {/* Hidden File Input for Avatar */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleAvatarFileChange}
          accept="image/*"
          className="hidden"
        />

        {/* Profile Card with Back button on the left on desktop */}
        <div className="relative w-full">
          <button
            type="button"
            onClick={() => router.back()}
            className="hidden md:flex absolute -left-12 lg:-left-13 top-1 shrink-0 w-10 h-10 rounded-full bg-surface-card border border-border-subtle hover:bg-surface-container text-ink-primary shadow-xs items-center justify-center transition-all cursor-pointer hover:-translate-x-0.5 active:scale-95 z-10"
            title="Quay lại"
          >
            <span className="material-symbols-outlined text-[20px]">arrow_back</span>
          </button>

          {/* Unified Profile Card (Expanded & Balanced matching Profile/[id]) */}
          <div className="w-full bg-surface-card rounded-2xl p-4 sm:p-7 border border-border-subtle shadow-sm flex flex-col gap-5 sm:gap-6">
            {/* User Header: Avatar, Name, Email, Phone, Edit Action Button */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="flex items-center gap-4 sm:gap-5 flex-1 min-w-0">
                {/* Avatar with click to upload */}
                <div className="relative flex-shrink-0">
                  <button
                    type="button"
                    onClick={handleAvatarClick}
                    disabled={isUploadingAvatar}
                    className="relative group block rounded-full focus:outline-none cursor-pointer"
                    title="Bấm để đổi ảnh đại diện"
                  >
                    {displayAvatar ? (
                      <img
                        src={displayAvatar}
                        alt={user?.fullName || 'User Avatar'}
                        referrerPolicy="no-referrer"
                        className="w-18 h-18 sm:w-20 sm:h-20 rounded-full object-cover border-2 border-border-strong shadow-sm group-hover:opacity-85 transition-opacity"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-full bg-primary text-on-primary flex items-center justify-center font-headline-md text-2xl font-semibold shadow-md group-hover:opacity-85 transition-opacity">
                        {initialLetters}
                      </div>
                    )}

                    {/* Camera overlay icon */}
                    <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <span className="material-symbols-outlined text-white text-[22px]">
                        {isUploadingAvatar ? 'sync' : 'photo_camera'}
                      </span>
                    </div>
                  </button>
                </div>

                {/* User details */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-headline-sm text-headline-sm text-ink-primary font-bold text-xl sm:text-2xl truncate">
                      {user?.fullName || 'Người dùng Homers'}
                    </h2>
                    <button
                      type="button"
                      onClick={handleOpenEditNameModal}
                      aria-label="Đổi tên hiển thị"
                      title={
                        nameEligibility && !nameEligibility.canChange
                          ? nameEligibility.message
                          : 'Đổi tên hiển thị'
                      }
                      className="w-8 h-8 rounded-full bg-surface-container/70 hover:bg-surface-container border border-border-subtle text-ink-secondary hover:text-ink-primary flex items-center justify-center transition-all cursor-pointer active:scale-95 shrink-0"
                    >
                      <span className="material-symbols-outlined text-[16px]">edit</span>
                    </button>

                    {/* Professional Score Badge (6-tier milestone colors + custom emblem) */}
                    <button
                      type="button"
                      onClick={() => setShowQuestsModal(true)}
                      title="Xem điểm chuyên nghiệp và nhiệm vụ trong ngày"
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-bold transition-all cursor-pointer active:scale-95 ${scoreTheme.badgeClass}`}
                    >
                      <ProfessionalTierIcon
                        tierId={scoreTheme.tierId}
                        className={`w-3.5 h-3.5 shrink-0 ${scoreTheme.iconClass}`}
                      />
                      <span>{scoreTheme.tierLabel}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-4 sm:gap-6 flex-wrap mt-2 text-ink-secondary text-sm">
                    {user?.email && !user.hideEmail && (
                      <span className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[16px] text-ink-tertiary">mail</span>
                        {user.email}
                      </span>
                    )}
                    {user?.phone ? (
                      <span className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[16px] text-ink-tertiary">call</span>
                        {user.hidePhone ? maskPhoneNumber(user.phone) : user.phone}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowPhoneModal(true)}
                        className="inline-flex items-center gap-1 text-accent-warm hover:underline font-medium cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">add_call</span>
                        + Thêm số điện thoại
                      </button>
                    )}
                    {userCityName && (
                      <span className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[16px] text-ink-tertiary">location_on</span>
                        {userCityName}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Quick actions: Chỉnh sửa thông tin & Cài đặt tài khoản */}
              <div className="flex items-center gap-2.5 shrink-0 w-full sm:w-auto">
                {!isEditingInfo ? (
                  <div className="grid grid-cols-1 min-[340px]:grid-cols-2 gap-2 sm:gap-2.5 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={handleStartEditInfo}
                      className="min-w-0 h-10 sm:h-11 px-3 sm:px-5 rounded-full bg-primary border border-primary text-on-primary font-label-md text-[11.5px] min-[380px]:text-[12.5px] sm:text-label-md whitespace-nowrap shadow-sm hover:opacity-90 flex items-center justify-center gap-1.5 sm:gap-2 transition-all cursor-pointer hover:shadow-md active:scale-95"
                    >
                      <span className="material-symbols-outlined text-[15px] sm:text-[18px] leading-none shrink-0">edit_square</span>
                      <span className="truncate">Chỉnh sửa thông tin</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenPrivacyModal}
                      className="min-w-0 h-10 sm:h-11 px-3 sm:px-5 rounded-full bg-surface-card border border-border-strong text-ink-primary hover:bg-surface-container font-label-md text-[11.5px] min-[380px]:text-[12.5px] sm:text-label-md whitespace-nowrap shadow-xs flex items-center justify-center gap-1.5 sm:gap-2 transition-all cursor-pointer active:scale-95"
                    >
                      <span className="material-symbols-outlined text-[15px] sm:text-[18px] leading-none shrink-0">settings</span>
                      <span className="truncate">Cài đặt tài khoản</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={handleCancelEditInfo}
                      className="h-10 px-4 rounded-full border border-border-subtle font-label-md text-xs sm:text-label-md text-ink-secondary hover:bg-surface-container transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Hủy
                    </button>
                    <Button
                      type="button"
                      variant="primary"
                      disabled={isSavingInfo}
                      onClick={handleSaveInfo}
                      className="h-10 px-4 sm:px-5 rounded-full text-xs sm:text-label-md whitespace-nowrap"
                    >
                      {isSavingInfo ? 'Đang lưu...' : 'Lưu thay đổi'}
                    </Button>
                  </div>
                )}
              </div>
            </div>

            {/* Status Message if any */}
            {updateMessage && (
              <div
                className={`p-3.5 rounded-xl text-sm ${updateMessage.type === 'success'
                    ? 'bg-green-100 text-green-800 border border-green-200'
                    : 'bg-error-container text-on-error-container'
                  }`}
              >
                {updateMessage.text}
              </div>
            )}

            {/* Lower Grid: Bio & Info Stats Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Bio */}
              <div className="lg:col-span-8 flex flex-col justify-start">
                {isEditingInfo ? (
                  <div className="flex flex-col gap-1.5">
                    <textarea
                      rows={3}
                      maxLength={70}
                      value={bioInput}
                      onChange={(e) => setBioInput(e.target.value)}
                      placeholder="Chia sẻ đôi nét về bản thân (Tối đa 70 ký tự)..."
                      className="w-full bg-surface-card rounded-xl p-3.5 font-body-md text-body-md text-ink-primary border border-border-strong focus:border-ink-primary outline-none transition-all resize-none min-h-[88px]"
                    />
                    <div className="flex justify-end">
                      <span className="text-[11px] text-ink-tertiary">
                        {bioInput.length}/70 ký tự
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="font-body-md text-body-md text-ink-primary leading-relaxed break-words whitespace-pre-wrap py-1">
                    {user?.bio || <span className="italic text-ink-tertiary">Chưa có thông tin giới thiệu.</span>}
                  </p>
                )}
              </div>

              {/* Stats / Info Summary */}
              <div className="lg:col-span-4 flex flex-col justify-between gap-3">
                {/* Điểm chuyên nghiệp Card (with embedded Nhiệm vụ ngày X/5 green pill) */}
                <button
                  type="button"
                  onClick={() => setShowQuestsModal(true)}
                  className={`p-3.5 sm:p-4 rounded-xl border flex items-center justify-between gap-2.5 transition-all group cursor-pointer text-left ${scoreTheme.cardClass}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${scoreTheme.cardIconWrapClass}`}>
                      <ProfessionalTierIcon
                        tierId={scoreTheme.tierId}
                        className="w-5 h-5"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] text-ink-tertiary font-medium truncate">Điểm chuyên nghiệp</div>
                      <div className={`font-bold text-base truncate transition-colors ${scoreTheme.cardTextAccentClass}`}>
                        {currentScore} {scoreTheme.tierLabel}
                      </div>
                    </div>
                  </div>
                  <span className="relative text-xs font-semibold text-emerald-800 bg-emerald-500/18 group-hover:bg-emerald-500/25 border border-emerald-500/40 px-3 py-1.5 rounded-full flex items-center gap-1 whitespace-nowrap shrink-0 shadow-2xs transition-colors">
                    {hasUnfinishedDailyTasks && (
                      <span
                        className="absolute -top-1 -right-0.5 flex h-2.5 w-2.5 pointer-events-none"
                        title="Bạn còn nhiệm vụ hằng ngày chưa hoàn thành"
                      >
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500 ring-2 ring-surface-card" />
                      </span>
                    )}
                    <span>
                      Nhiệm vụ ngày{' '}
                      {questsOverview
                        ? `${questsOverview.todayEarnedPoints}/${questsOverview.maxDailyPoints}`
                        : '0/5'}
                    </span>
                    <span className="material-symbols-outlined text-[15px] leading-none group-hover:translate-x-0.5 transition-transform">
                      chevron_right
                    </span>
                  </span>
                </button>

                {/* Khu vực sinh sống */}
                <div className="bg-surface-container/40 p-3.5 sm:p-4 rounded-xl border border-border-subtle/60 flex items-center justify-between">
                  <div className="flex items-center gap-3 w-full">
                    <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[20px]">location_city</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[11px] text-ink-tertiary font-medium">Khu vực sinh sống</div>
                      {isEditingInfo ? (
                        <select
                          value={cityInputId}
                          onChange={(e) => setCityInputId(e.target.value)}
                          className="w-full mt-1 bg-surface-card rounded-lg px-2.5 py-1.5 text-sm text-ink-primary border border-border-subtle focus:border-ink-primary outline-none transition-all"
                        >
                          <option value="">Chọn Tỉnh / Thành phố</option>
                          {cities.map((city) => (
                            <option key={city.id} value={city.id}>
                              {city.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <div className="font-bold text-base text-ink-primary truncate">{userCityName}</div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Tin đăng của tôi Link */}
                <Link
                  href="/my-listings"
                  className="bg-surface-container/40 p-3.5 sm:p-4 rounded-xl border border-border-subtle/60 flex items-center justify-between hover:bg-surface-container transition-all group cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-accent-warm/10 text-accent-warm flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[20px]">real_estate_agent</span>
                    </div>
                    <div>
                      <div className="text-[11px] text-ink-tertiary font-medium">Quản lý bài đăng</div>
                      <div className="font-bold text-base text-ink-primary group-hover:text-primary transition-colors">
                        Tin đăng của tôi
                      </div>
                    </div>
                  </div>
                  <span className="material-symbols-outlined text-ink-tertiary group-hover:translate-x-1 group-hover:text-primary transition-all">
                    chevron_right
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Profile Settings & Utilities Menu */}
        <div className="flex flex-col gap-3 mt-2">
          <h2 className="font-headline-sm text-headline-sm text-ink-primary font-semibold text-lg flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px] text-primary">widgets</span>
            Tiện ích & Cài đặt
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {[
              { label: 'Tin đăng của tôi', icon: 'real_estate_agent', desc: 'Quản lý căn hộ đang cho thuê', href: '/my-listings' },
              { label: 'Tin đăng đã lưu', icon: 'bookmark_nav', desc: 'Xem danh sách tin yêu thích', href: '/favorites' },
              { label: 'Hợp đồng thuê của tôi', icon: 'description', desc: 'Quản lý hợp đồng & lời mời', href: '#' },
              { label: 'Yêu cầu thuê đã gửi', icon: 'send', desc: 'Lịch sử quan tâm căn hộ', href: '#' },
              { label: 'Cài đặt tài khoản', icon: 'settings', desc: 'Bảo mật & thông báo', href: '#' },
              { label: 'Trợ giúp & Liên hệ', icon: 'help_outline', desc: 'Hỗ trợ 24/7 từ Homers', href: '#' },
            ].map((item) => (
              item.href && item.href !== '#' ? (
                <Link
                  key={item.label}
                  href={item.href}
                  className="flex items-center gap-3.5 p-4 bg-surface-card rounded-xl border border-border-subtle hover:bg-surface-container hover:border-border-strong transition-all text-left shadow-sm group"
                >
                  <div className="w-10 h-10 rounded-full bg-surface-container group-hover:bg-primary/10 group-hover:text-primary transition-colors flex items-center justify-center text-ink-primary shrink-0">
                    {item.icon === 'bookmark_nav' ? (
                      <svg
                        className="w-[19px] h-[19px]"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                      </svg>
                    ) : (
                      <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-label-md text-label-md text-ink-primary font-semibold group-hover:text-primary transition-colors truncate">
                      {item.label}
                    </p>
                    <p className="text-[12px] text-ink-secondary truncate">{item.desc}</p>
                  </div>
                  <span className="material-symbols-outlined text-[20px] text-ink-tertiary group-hover:translate-x-0.5 group-hover:text-primary transition-all">
                    chevron_right
                  </span>
                </Link>
              ) : (
                <button
                  key={item.label}
                  type="button"
                  onClick={
                    item.label === 'Cài đặt tài khoản'
                      ? handleOpenPrivacyModal
                      : undefined
                  }
                  className="flex items-center gap-3.5 p-4 bg-surface-card rounded-xl border border-border-subtle hover:bg-surface-container hover:border-border-strong transition-all text-left shadow-sm group cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-full bg-surface-container group-hover:bg-primary/10 group-hover:text-primary transition-colors flex items-center justify-center text-ink-primary shrink-0">
                    <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-label-md text-label-md text-ink-primary font-semibold group-hover:text-primary transition-colors truncate">
                      {item.label}
                    </p>
                    <p className="text-[12px] text-ink-secondary truncate">{item.desc}</p>
                  </div>
                  <span className="material-symbols-outlined text-[20px] text-ink-tertiary group-hover:translate-x-0.5 group-hover:text-primary transition-all">
                    chevron_right
                  </span>
                </button>
              )
            ))}
          </div>
        </div>

        {/* Logout Action */}
        <div className="pt-2 flex justify-start">
          <Button
            variant="outline"
            icon="logout"
            iconPosition="left"
            onClick={handleLogout}
            className="border-border-strong text-ink-primary hover:bg-surface-container px-6"
          >
            Đăng xuất tài khoản
          </Button>
        </div>
      </main>

      {/* Modal Change Display Name (72h Cooldown) */}
      {showNameModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => !isSubmittingName && setShowNameModal(false)}
        >
          <div
            className="bg-surface-card rounded-2xl p-5 w-full max-w-md border border-border-subtle shadow-xl flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline-sm text-headline-sm text-ink-primary font-semibold text-base flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px] text-accent-warm">edit</span>
                Đổi tên hiển thị
              </h3>
              <button
                type="button"
                onClick={() => setShowNameModal(false)}
                disabled={isSubmittingName}
                className="w-8 h-8 rounded-full flex items-center justify-center text-ink-secondary hover:text-ink-primary hover:bg-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            {checkingNameEligibility ? (
              <div className="py-6 flex flex-col items-center justify-center gap-2 text-sm text-ink-secondary">
                <div className="w-5 h-5 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                <span>Đang kiểm tra điều kiện đổi tên...</span>
              </div>
            ) : nameEligibility && !nameEligibility.canChange ? (
              <div className="flex flex-col gap-4">
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-[13px] flex flex-col gap-1.5">
                  <div className="font-semibold flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[17px]">schedule</span>
                    <span>Chưa đủ 3 ngày (72 giờ) để đổi tên tiếp</span>
                  </div>
                  <p className="leading-relaxed">{nameEligibility.message}</p>
                  {nameEligibility.nextAllowedAt && (
                    <p className="font-medium pt-0.5">
                      Có thể đổi lại từ:{' '}
                      {new Date(nameEligibility.nextAllowedAt).toLocaleString('vi-VN', {
                        hour: '2-digit',
                        minute: '2-digit',
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                      })}
                    </p>
                  )}
                </div>

                <Input
                  label="Tên hiển thị hiện tại"
                  value={user?.fullName || ''}
                  disabled
                />

                <Button
                  type="button"
                  variant="primary"
                  fullWidth
                  onClick={() => setShowNameModal(false)}
                >
                  Đã hiểu
                </Button>
              </div>
            ) : (
              <form onSubmit={handleChangeNameSubmit} className="flex flex-col gap-3.5">
                {nameError && (
                  <div className="p-2.5 rounded-lg bg-error-container text-on-error-container text-xs">
                    {nameError}
                  </div>
                )}

                <Input
                  label="Tên hiển thị mới"
                  placeholder="Nhập họ và tên của bạn..."
                  value={newFullName}
                  onChange={(e) => {
                    setNewFullName(e.target.value);
                    if (nameError) setNameError('');
                  }}
                  minLength={2}
                  maxLength={60}
                  autoFocus
                  required
                />

                <div className="p-3 rounded-xl bg-surface-container/60 border border-border-subtle text-xs text-ink-secondary flex items-start gap-2">
                  <span className="material-symbols-outlined text-[16px] text-accent-warm shrink-0 mt-0.5">
                    info
                  </span>
                  <span className="leading-relaxed">
                    Sau khi đổi tên thành công, bạn phải chờ{' '}
                    <strong className="text-ink-primary">3 ngày (72 giờ)</strong> mới có thể đổi tên tiếp.
                  </span>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    fullWidth
                    disabled={isSubmittingName}
                    onClick={() => setShowNameModal(false)}
                  >
                    Hủy
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    fullWidth
                    disabled={isSubmittingName || !newFullName.trim()}
                  >
                    {isSubmittingName ? 'Đang lưu...' : 'Lưu tên mới'}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal Account Privacy Settings */}
      {showPrivacyModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => !isSavingPrivacy && setShowPrivacyModal(false)}
        >
          <div
            className="bg-surface-card rounded-2xl p-5 sm:p-6 w-full max-w-md border border-border-subtle shadow-xl flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline-sm text-headline-sm text-ink-primary font-semibold text-base sm:text-lg flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px] text-primary">settings</span>
                Cài đặt tài khoản
              </h3>
              <button
                type="button"
                onClick={() => setShowPrivacyModal(false)}
                disabled={isSavingPrivacy}
                className="w-8 h-8 rounded-full flex items-center justify-center text-ink-secondary hover:text-ink-primary hover:bg-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <p className="text-xs sm:text-[13px] text-ink-secondary leading-relaxed -mt-1">
              Tùy chỉnh ẩn hoặc hiển thị thông tin liên hệ trên trang cá nhân và các bài đăng của bạn.
            </p>

            <form onSubmit={handleSavePrivacySettings} className="flex flex-col gap-3.5">
              {privacyError && (
                <div className="p-2.5 rounded-lg bg-error-container text-on-error-container text-xs">
                  {privacyError}
                </div>
              )}

              {/* Toggle 1: Hide Phone */}
              <div
                onClick={() => setHidePhoneDraft((prev) => !prev)}
                className="p-4 rounded-xl bg-surface-container/40 hover:bg-surface-container/70 border border-border-subtle transition-colors flex items-start justify-between gap-3.5 cursor-pointer select-none"
              >
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-surface-card border border-border-subtle flex items-center justify-center text-ink-primary shrink-0 mt-0.5">
                    <span className="material-symbols-outlined text-[18px]">
                      {hidePhoneDraft ? 'phone_disabled' : 'call'}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm text-ink-primary">
                      Ẩn số điện thoại
                    </div>
                    <p className="text-xs text-ink-secondary leading-relaxed mt-1">
                      {user?.phone
                        ? `Chỉ hiển thị 3 số cuối (${maskPhoneNumber(user.phone)}) trên trang cá nhân và chặn cuộc gọi trực tiếp trên bài đăng.`
                        : 'Chỉ hiển thị 3 số cuối (ví dụ: *******555) trên trang cá nhân và chặn cuộc gọi trực tiếp trên bài đăng.'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={hidePhoneDraft}
                  onClick={(e) => {
                    e.stopPropagation();
                    setHidePhoneDraft((prev) => !prev);
                  }}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer mt-1 ${
                    hidePhoneDraft ? 'bg-primary' : 'bg-border-strong/70'
                  }`}
                >
                  <span
                    className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-sm transition-transform ${
                      hidePhoneDraft ? 'translate-x-5.5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Toggle 2: Hide Email */}
              <div
                onClick={() => setHideEmailDraft((prev) => !prev)}
                className="p-4 rounded-xl bg-surface-container/40 hover:bg-surface-container/70 border border-border-subtle transition-colors flex items-start justify-between gap-3.5 cursor-pointer select-none"
              >
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-surface-card border border-border-subtle flex items-center justify-center text-ink-primary shrink-0 mt-0.5">
                    <span className="material-symbols-outlined text-[18px]">
                      {hideEmailDraft ? 'visibility_off' : 'mail'}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm text-ink-primary">
                      Ẩn email
                    </div>
                    <p className="text-xs text-ink-secondary leading-relaxed mt-1">
                      Ẩn địa chỉ email khỏi trang cá nhân của bạn. Khi tắt tùy chọn này, email sẽ hiển thị như bình thường.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={hideEmailDraft}
                  onClick={(e) => {
                    e.stopPropagation();
                    setHideEmailDraft((prev) => !prev);
                  }}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer mt-1 ${
                    hideEmailDraft ? 'bg-primary' : 'bg-border-strong/70'
                  }`}
                >
                  <span
                    className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-sm transition-transform ${
                      hideEmailDraft ? 'translate-x-5.5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  fullWidth
                  disabled={isSavingPrivacy}
                  onClick={() => setShowPrivacyModal(false)}
                >
                  Hủy
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  fullWidth
                  disabled={isSavingPrivacy}
                >
                  {isSavingPrivacy ? 'Đang lưu...' : 'Lưu cài đặt'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Add Phone Number */}
      {showPhoneModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-surface-card rounded-2xl p-5 w-full max-w-sm border border-border-subtle shadow-xl flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-headline-sm text-headline-sm text-ink-primary font-semibold text-base flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px] text-accent-warm">add_call</span>
                Thêm số điện thoại
              </h3>
              <button
                type="button"
                onClick={() => setShowPhoneModal(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-ink-secondary hover:text-ink-primary hover:bg-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <form onSubmit={handleAddPhoneSubmit} className="flex flex-col gap-3">
              {phoneError && (
                <div className="p-2.5 rounded-lg bg-error-container text-on-error-container text-xs">
                  {phoneError}
                </div>
              )}

              <Input
                label="Số điện thoại"
                icon="call"
                placeholder="0901234567"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                required
                type="tel"
              />

              <div className="flex items-center gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  fullWidth
                  onClick={() => setShowPhoneModal(false)}
                >
                  Hủy
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  fullWidth
                  disabled={isSubmittingPhone}
                >
                  {isSubmittingPhone ? 'Đang lưu...' : 'Xác nhận'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Daily Gamification Quests Modal */}
      <DailyQuestsModal
        isOpen={showQuestsModal}
        onClose={() => setShowQuestsModal(false)}
        initialOverview={questsOverview}
        onOverviewLoaded={(data) => {
          setQuestsOverview(data);
          setUser((prev) =>
            prev ? { ...prev, professionalScore: data.professionalScore } : prev,
          );
        }}
      />
    </div>
  );
}
