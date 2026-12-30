'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

interface CityOption {
  id: string;
  name: string;
}

interface OnboardingUserSnapshot {
  id?: string;
  phone?: string | null;
  fullName?: string | null;
  cityId?: string | null;
  needsPhoneOnboarding?: boolean;
}

function stripVietnameseTones(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

export const PhoneOnboardingModal: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [selectedCityId, setSelectedCityId] = useState('');
  const [cities, setCities] = useState<CityOption[]>([]);
  const [loadingCities, setLoadingCities] = useState(false);
  const [citySearch, setCitySearch] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

  const applyUserSnapshot = useCallback((u: OnboardingUserSnapshot | null) => {
    if (!u) {
      setIsOpen(false);
      return;
    }

    const requiresOnboarding =
      u.needsPhoneOnboarding === true ||
      (Boolean(u.phone) && !u.fullName?.trim());

    if (requiresOnboarding) {
      setFullName((prev) => prev || (u.fullName || '').trim());
      setSelectedCityId((prev) => prev || u.cityId || '');
      setIsOpen(true);
    } else {
      setIsOpen(false);
    }
  }, []);

  const checkCurrentUserOnboarding = useCallback(async () => {
    if (typeof window === 'undefined') return;
    const token = localStorage.getItem('accessToken');
    if (!token) {
      setIsOpen(false);
      return;
    }

    try {
      const res = await fetch(`${apiUrl}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data: OnboardingUserSnapshot = await res.json();
        applyUserSnapshot(data);
      } else if (res.status === 401) {
        setIsOpen(false);
      }
    } catch {
      // Ignore transient network errors
    }
  }, [apiUrl, applyUserSnapshot]);

  useEffect(() => {
    checkCurrentUserOnboarding();

    const handleUserSynced = (e: Event) => {
      const custom = e as CustomEvent<OnboardingUserSnapshot>;
      if (custom.detail) {
        applyUserSnapshot(custom.detail);
      }
    };

    const handleUserUpdated = () => {
      checkCurrentUserOnboarding();
    };

    window.addEventListener('haven:user-synced', handleUserSynced);
    window.addEventListener('haven:user-updated', handleUserUpdated);

    return () => {
      window.removeEventListener('haven:user-synced', handleUserSynced);
      window.removeEventListener('haven:user-updated', handleUserUpdated);
    };
  }, [applyUserSnapshot, checkCurrentUserOnboarding]);

  // Fetch cities list whenever modal opens
  useEffect(() => {
    if (!isOpen || cities.length > 0) return;

    let cancelled = false;
    setLoadingCities(true);
    fetch(`${apiUrl}/locations/cities`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const list: CityOption[] = Array.isArray(data)
          ? data
          : Array.isArray(data.data)
            ? data.data
            : [];
        setCities(list);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingCities(false);
      });

    return () => {
      cancelled = true;
    };
  }, [apiUrl, cities.length, isOpen]);

  // Lock body scroll & block Escape key while mandatory modal is open
  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const blockEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (isDropdownOpen) {
          setIsDropdownOpen(false);
        }
      }
    };

    const handleOutsideDropdown = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };

    window.addEventListener('keydown', blockEscape, true);
    document.addEventListener('mousedown', handleOutsideDropdown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', blockEscape, true);
      document.removeEventListener('mousedown', handleOutsideDropdown);
    };
  }, [isDropdownOpen, isOpen]);

  const selectedCityName = useMemo(() => {
    return cities.find((c) => c.id === selectedCityId)?.name || '';
  }, [cities, selectedCityId]);

  const filteredCities = useMemo(() => {
    const q = citySearch.trim();
    if (!q) return cities;
    const normQ = stripVietnameseTones(q);
    return cities.filter(
      (c) =>
        c.name.toLowerCase().includes(q.toLowerCase()) ||
        stripVietnameseTones(c.name).includes(normQ),
    );
  }, [cities, citySearch]);

  if (!isOpen) return null;

  const normalizedName = fullName.trim().replace(/\s+/g, ' ');
  const isFormComplete =
    normalizedName.length >= 2 &&
    normalizedName.length <= 60 &&
    Boolean(selectedCityId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (normalizedName.length < 2) {
      setError('Vui lòng nhập họ và tên (tối thiểu 2 ký tự).');
      return;
    }
    if (normalizedName.length > 60) {
      setError('Họ và tên không được vượt quá 60 ký tự.');
      return;
    }
    if (!selectedCityId) {
      setError('Vui lòng chọn khu vực sinh sống của bạn.');
      return;
    }

    const token =
      typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
    if (!token) return;

    setSubmitting(true);
    try {
      const res = await fetch(`${apiUrl}/users/me/complete-onboarding`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fullName: normalizedName,
          cityId: selectedCityId,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        const msg = Array.isArray(data?.message)
          ? data.message.join(', ')
          : data?.message || 'Không thể lưu thông tin. Vui lòng thử lại.';
        throw new Error(msg);
      }

      setIsOpen(false);
      setFullName('');
      setSelectedCityId('');
      setCitySearch('');

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('haven:user-synced', { detail: data }),
        );
        window.dispatchEvent(new Event('haven:user-updated'));
        window.dispatchEvent(
          new CustomEvent('haven:onboarding-completed', { detail: data }),
        );
      }
    } catch (err: any) {
      setError(err.message || 'Không thể kết nối đến máy chủ.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="phone-onboarding-title"
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/65 backdrop-blur-sm p-3.5 sm:p-4 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[440px] bg-surface rounded-3xl border border-border-subtle shadow-2xl px-5 sm:px-7 py-6 flex flex-col gap-4 animate-in zoom-in-95 duration-150"
      >
        {/* Header (No Close Button — Mandatory Completion) */}
        <div className="flex flex-col items-center text-center gap-2">
          <div className="w-13 h-13 rounded-2xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shadow-2xs">
            <span className="material-symbols-outlined text-[28px]">
              person_pin_circle
            </span>
          </div>
          <h2
            id="phone-onboarding-title"
            className="font-headline-sm text-xl sm:text-[22px] font-bold text-ink-primary tracking-tight"
          >
            Bổ sung thông tin tài khoản
          </h2>
          <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed max-w-sm">
            Chào mừng bạn đến với Homers! Vui lòng hoàn tất 2 thông tin bắt buộc dưới đây để bắt đầu trải nghiệm.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          {error && (
            <div className="p-2.5 rounded-xl bg-error-container text-on-error-container text-xs sm:text-sm">
              {error}
            </div>
          )}

          {/* 1. Họ và tên */}
          <Input
            label="Họ và tên *"
            icon="badge"
            placeholder="Nguyễn Văn An"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (error) setError('');
            }}
            maxLength={60}
            required
          />

          {/* 2. Khu vực sinh sống (Tỉnh / Thành phố) */}
          <div className="flex flex-col gap-1.5" ref={dropdownRef}>
            <label className="font-label-sm text-label-sm text-ink-secondary font-medium pl-1">
              Khu vực sinh sống (Tỉnh / Thành phố) *
            </label>

            <div className="relative">
              <button
                type="button"
                onClick={() => setIsDropdownOpen((prev) => !prev)}
                className={`w-full h-12 px-3.5 rounded-2xl bg-surface-card border text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                  isDropdownOpen
                    ? 'border-ink-primary ring-2 ring-primary/10'
                    : 'border-border-subtle hover:border-border-strong'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="material-symbols-outlined text-[20px] text-ink-tertiary shrink-0">
                    location_on
                  </span>
                  <span
                    className={`text-sm truncate ${
                      selectedCityName
                        ? 'text-ink-primary font-medium'
                        : 'text-ink-tertiary'
                    }`}
                  >
                    {loadingCities
                      ? 'Đang tải danh sách tỉnh/thành...'
                      : selectedCityName || 'Chọn Tỉnh / Thành phố...'}
                  </span>
                </span>
                <span
                  className={`material-symbols-outlined text-[20px] text-ink-tertiary transition-transform shrink-0 ${
                    isDropdownOpen ? 'rotate-180' : ''
                  }`}
                >
                  expand_more
                </span>
              </button>

              {isDropdownOpen && (
                <div className="absolute left-0 right-0 mt-1.5 bg-surface-card rounded-2xl border border-border-subtle shadow-xl z-20 overflow-hidden flex flex-col max-h-60">
                  <div className="p-2 border-b border-border-subtle bg-surface-container/40">
                    <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-surface-card border border-border-subtle">
                      <span className="material-symbols-outlined text-[17px] text-ink-tertiary">
                        search
                      </span>
                      <input
                        type="text"
                        value={citySearch}
                        onChange={(e) => setCitySearch(e.target.value)}
                        placeholder="Tìm nhanh tỉnh / thành phố..."
                        autoFocus
                        className="w-full bg-transparent text-xs sm:text-sm text-ink-primary placeholder:text-ink-tertiary outline-none"
                      />
                      {citySearch && (
                        <button
                          type="button"
                          onClick={() => setCitySearch('')}
                          className="text-ink-tertiary hover:text-ink-primary flex items-center cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[15px]">
                            close
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="overflow-y-auto py-1 flex-1">
                    {filteredCities.length === 0 ? (
                      <div className="px-4 py-4 text-center text-xs text-ink-tertiary">
                        Không tìm thấy tỉnh / thành phố phù hợp
                      </div>
                    ) : (
                      filteredCities.map((city) => {
                        const isSelected = city.id === selectedCityId;
                        return (
                          <button
                            key={city.id}
                            type="button"
                            onClick={() => {
                              setSelectedCityId(city.id);
                              setIsDropdownOpen(false);
                              setCitySearch('');
                              if (error) setError('');
                            }}
                            className={`w-full px-3.5 py-2.5 text-left text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-primary/10 text-primary font-semibold'
                                : 'text-ink-primary hover:bg-surface-container/70'
                            }`}
                          >
                            <span className="truncate">{city.name}</span>
                            {isSelected && (
                              <span className="material-symbols-outlined text-[18px] text-primary shrink-0">
                                check
                              </span>
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            fullWidth
            icon="check_circle"
            disabled={!isFormComplete || submitting}
            className="mt-1 cursor-pointer"
          >
            {submitting ? 'Đang lưu thông tin...' : 'Hoàn tất & Bắt đầu'}
          </Button>

          <p className="text-[11.5px] text-ink-tertiary text-center leading-relaxed">
            Bạn cần điền đầy đủ Họ và tên cùng Khu vực sinh sống để đóng hộp thoại này.
          </p>
        </form>
      </div>
    </div>
  );
};
