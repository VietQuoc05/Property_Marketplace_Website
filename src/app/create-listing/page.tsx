'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { CurrencyInput, parseNumberFromDots } from '@/components/ui/CurrencyInput';

interface City {
  id: string;
  name: string;
}

interface District {
  id: string;
  name: string;
}

interface Ward {
  id: string;
  name: string;
}

const MAX_LISTING_IMAGES = 10;

const listingTypes = [
  { value: 'APARTMENT', label: 'Căn hộ / Chung cư' },
  { value: 'HOUSE', label: 'Nhà riêng / Nguyên căn' },
  { value: 'ROOM', label: 'Phòng trọ / Studio' },
  { value: 'OFFICE', label: 'Văn phòng / Mặt bằng' },
  { value: 'LAND', label: 'Đất thổ cư / Khác' },
];

const saleTypes = [
  { value: 'RENT', label: 'Cho thuê' },
  { value: 'SALE', label: 'Cần bán' },
];

const amenitiesList = [
  { value: 'POOL', label: 'Hồ bơi', icon: 'pool' },
  { value: 'GYM', label: 'Phòng Gym', icon: 'fitness_center' },
  { value: 'PARK', label: 'Công viên', icon: 'park' },
  { value: 'SCHOOL', label: 'Trường học', icon: 'school' },
  { value: 'HOSPITAL', label: 'Bệnh viện', icon: 'local_hospital' },
  { value: 'STATION', label: 'Bến xe / Ga tàu', icon: 'directions_bus' },
];

export default function CreateListingPage() {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [listingType, setListingType] = useState('APARTMENT');
  const [saleType, setSaleType] = useState('RENT');

  // Location Cascading
  const [cities, setCities] = useState<City[]>([]);
  const [districts, setDistricts] = useState<District[]>([]);
  const [wards, setWards] = useState<Ward[]>([]);

  const [selectedCityId, setSelectedCityId] = useState('');
  const [selectedDistrictId, setSelectedDistrictId] = useState('');
  const [selectedWardId, setSelectedWardId] = useState('');

  // Pricing & Metrics
  const [monthlyRent, setMonthlyRent] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [depositAmount, setDepositAmount] = useState('');
  const [areaSize, setAreaSize] = useState('');
  const [bedrooms, setBedrooms] = useState('1');
  const [bathrooms, setBathrooms] = useState('1');
  const [isDealable, setIsDealable] = useState(false);

  // Live inline validation errors for metrics (< 0)
  const [areaError, setAreaError] = useState('');
  const [bedroomsError, setBedroomsError] = useState('');
  const [bathroomsError, setBathroomsError] = useState('');

  // Selected Amenities
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);

  // Image files & preview state
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [imageLimitError, setImageLimitError] = useState('');
  const [activePreviewIndex, setActivePreviewIndex] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [draggedThumbIndex, setDraggedThumbIndex] = useState<number | null>(null);
  const [dragOverThumbIndex, setDragOverThumbIndex] = useState<number | null>(null);
  const thumbnailRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Form submission state
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [creationStatus, setCreationStatus] = useState<{
    canCreate: boolean;
    isBanned: boolean;
    bannedUntil: string | null;
    remainingMs: number;
    recentViolationCount: number;
    maxViolations: number;
    message: string | null;
  } | null>(null);

  const router = useRouter();
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

  // Check Auth & Fetch Cities
  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) {
      router.replace('/?auth=1');
      return;
    }

    async function fetchInitialData() {
      try {
        const [cityRes, statusRes] = await Promise.all([
          fetch(`${apiUrl}/locations/cities`),
          fetch(`${apiUrl}/listings/creation-status`, {
            headers: { Authorization: `Bearer ${token}` },
          }).catch(() => null),
        ]);

        if (cityRes.ok) {
          const data = await cityRes.json();
          const cityList = Array.isArray(data) ? data : data.data || [];
          setCities(cityList);
          if (cityList.length > 0) {
            setSelectedCityId(cityList[0].id);
          }
        }

        if (statusRes && statusRes.ok) {
          const statusData = await statusRes.json();
          setCreationStatus(statusData);
        }
      } catch (err) {
        // Fallback
      }
    }
    fetchInitialData();
  }, [router, apiUrl]);

  // Fetch Districts when City changes
  useEffect(() => {
    if (!selectedCityId) {
      setDistricts([]);
      setWards([]);
      return;
    }

    async function fetchDistricts() {
      try {
        const res = await fetch(`${apiUrl}/locations/cities/${selectedCityId}/districts`);
        if (res.ok) {
          const data = await res.json();
          const distList = Array.isArray(data) ? data : data.data || [];
          setDistricts(distList);
          setSelectedDistrictId('');
          setWards([]);
          setSelectedWardId('');
        }
      } catch (err) {
        setDistricts([]);
      }
    }
    fetchDistricts();
  }, [selectedCityId, apiUrl]);

  // Fetch Wards when District changes
  useEffect(() => {
    if (!selectedDistrictId) {
      setWards([]);
      return;
    }

    async function fetchWards() {
      try {
        const res = await fetch(`${apiUrl}/locations/districts/${selectedDistrictId}/wards`);
        if (res.ok) {
          const data = await res.json();
          const wardList = Array.isArray(data) ? data : data.data || [];
          setWards(wardList);
          setSelectedWardId('');
        }
      } catch (err) {
        setWards([]);
      }
    }
    fetchWards();
  }, [selectedDistrictId, apiUrl]);

  // Shared helper enforcing MAX_LISTING_IMAGES (10)
  const addImageFiles = (incomingFiles: File[]) => {
    const validImages = incomingFiles.filter((file) =>
      file.type.startsWith('image/')
    );
    if (validImages.length === 0) return;

    const remainingSlots = MAX_LISTING_IMAGES - imageFiles.length;
    if (remainingSlots <= 0) {
      setImageLimitError(
        `Mỗi tin đăng chỉ được tải lên tối đa ${MAX_LISTING_IMAGES} ảnh.`
      );
      return;
    }

    const acceptedFiles = validImages.slice(0, remainingSlots);
    if (validImages.length > remainingSlots) {
      setImageLimitError(
        `Mỗi tin đăng chỉ được tối đa ${MAX_LISTING_IMAGES} ảnh. Hệ thống đã giữ ${acceptedFiles.length} ảnh hợp lệ đầu tiên.`
      );
    } else {
      setImageLimitError('');
    }

    const previewsArray = acceptedFiles.map((file) => URL.createObjectURL(file));
    setImageFiles((prev) => [...prev, ...acceptedFiles]);
    setImagePreviews((prev) => [...prev, ...previewsArray]);
  };

  // Handle Image File Selection
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      addImageFiles(Array.from(e.target.files));
      e.target.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addImageFiles(Array.from(e.dataTransfer.files));
    }
  };

  const totalImages = imagePreviews.length;
  const safePreviewIndex =
    totalImages > 0
      ? ((activePreviewIndex % totalImages) + totalImages) % totalImages
      : 0;

  const handlePrevImage = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (totalImages <= 1) return;
    setActivePreviewIndex((prev) => (prev > 0 ? prev - 1 : totalImages - 1));
  };

  const handleNextImage = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (totalImages <= 1) return;
    setActivePreviewIndex((prev) => (prev < totalImages - 1 ? prev + 1 : 0));
  };

  // Scroll active thumbnail into view smoothly
  useEffect(() => {
    if (thumbnailRefs.current[safePreviewIndex]) {
      thumbnailRefs.current[safePreviewIndex]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'nearest',
      });
    }
  }, [safePreviewIndex]);

  // Keyboard navigation (< and >, ArrowLeft and ArrowRight) between selected images
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (totalImages <= 1) return;

      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
          return;
        }
        if (tag === 'INPUT') {
          const inputType = (target as HTMLInputElement).type;
          if (inputType !== 'file' && inputType !== 'checkbox') {
            return;
          }
        }
      }

      if (e.key === 'ArrowLeft' || e.key === '<' || e.key === ',') {
        e.preventDefault();
        setActivePreviewIndex((prev) =>
          prev > 0 ? prev - 1 : totalImages - 1
        );
      } else if (e.key === 'ArrowRight' || e.key === '>' || e.key === '.') {
        e.preventDefault();
        setActivePreviewIndex((prev) =>
          prev < totalImages - 1 ? prev + 1 : 0
        );
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [totalImages]);

  const validateNonNegativeField = (
    rawValue: string,
    badInput: boolean,
    fieldLabel: string
  ): string => {
    if (badInput || rawValue.trim().startsWith('-')) {
      return `${fieldLabel} không được nhỏ hơn 0.`;
    }
    if (rawValue.trim() === '') {
      return '';
    }
    const parsed = Number(rawValue);
    if (Number.isNaN(parsed) || parsed < 0) {
      return `${fieldLabel} không được nhỏ hơn 0.`;
    }
    return '';
  };

  const handleAreaChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setAreaSize(val);
    setAreaError(
      validateNonNegativeField(val, e.target.validity.badInput, 'Diện tích')
    );
  };

  const handleBedroomsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setBedrooms(val);
    setBedroomsError(
      validateNonNegativeField(
        val,
        e.target.validity.badInput,
        'Số phòng ngủ'
      )
    );
  };

  const handleBathroomsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setBathrooms(val);
    setBathroomsError(
      validateNonNegativeField(
        val,
        e.target.validity.badInput,
        'Số phòng vệ sinh'
      )
    );
  };

  const removeImage = (index: number) => {
    setImageLimitError('');
    setImageFiles((prev) => prev.filter((_, i) => i !== index));
    setImagePreviews((prev) => {
      const targetUrl = prev[index];
      if (targetUrl) {
        URL.revokeObjectURL(targetUrl);
      }
      const updated = prev.filter((_, i) => i !== index);
      if (activePreviewIndex >= updated.length) {
        setActivePreviewIndex(Math.max(0, updated.length - 1));
      } else if (index < activePreviewIndex) {
        setActivePreviewIndex((curr) => Math.max(0, curr - 1));
      }
      return updated;
    });
  };

  const moveImage = (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= imagePreviews.length ||
      toIndex >= imagePreviews.length
    ) {
      return;
    }

    setImageFiles((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });

    setImagePreviews((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });

    setActivePreviewIndex(toIndex);
  };

  const setAsFirstFeedImage = (index: number) => {
    moveImage(index, 0);
  };

  const toggleAmenity = (value: string) => {
    if (selectedAmenities.includes(value)) {
      setSelectedAmenities(selectedAmenities.filter((a) => a !== value));
    } else {
      setSelectedAmenities([...selectedAmenities, value]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (creationStatus?.isBanned) {
      setErrorMessage(
        creationStatus.message ||
          'Tính năng đăng tin của bạn đang tạm khóa trong 72 giờ do vi phạm kiểm duyệt.'
      );
      return;
    }

    if (!selectedCityId) {
      setErrorMessage('Vui lòng chọn Tỉnh/Thành phố.');
      return;
    }

    if (imageFiles.length > MAX_LISTING_IMAGES) {
      const msg = `Mỗi tin đăng chỉ được tải lên tối đa ${MAX_LISTING_IMAGES} ảnh.`;
      setImageLimitError(msg);
      setErrorMessage(msg);
      return;
    }

    const isResidential = listingType !== 'OFFICE' && listingType !== 'LAND';
    const nextAreaErr = validateNonNegativeField(areaSize, false, 'Diện tích');
    const nextBrErr = isResidential
      ? validateNonNegativeField(bedrooms, false, 'Số phòng ngủ')
      : '';
    const nextWcErr = isResidential
      ? validateNonNegativeField(bathrooms, false, 'Số phòng vệ sinh')
      : '';

    setAreaError(nextAreaErr);
    setBedroomsError(nextBrErr);
    setBathroomsError(nextWcErr);

    if (nextAreaErr || nextBrErr || nextWcErr) {
      setErrorMessage(nextAreaErr || nextBrErr || nextWcErr);
      return;
    }

    setSubmitting(true);
    const token = localStorage.getItem('accessToken');

    const formData = new FormData();
    formData.append('title', title);
    if (description) formData.append('description', description);
    formData.append('cityId', selectedCityId);
    if (selectedDistrictId) formData.append('districtId', selectedDistrictId);
    if (selectedWardId) formData.append('wardId', selectedWardId);
    formData.append('listingType', listingType);
    formData.append('saleType', saleType);

    if (saleType === 'RENT' && monthlyRent) {
      formData.append('monthlyRent', parseNumberFromDots(monthlyRent));
    }
    if (saleType === 'SALE' && salePrice) {
      formData.append('salePrice', parseNumberFromDots(salePrice));
    }
    if (depositAmount) formData.append('depositAmount', parseNumberFromDots(depositAmount));

    if (areaSize) {
      formData.append('size', areaSize);
    }

    // Only append bedrooms/bathrooms for residential listing types (not OFFICE or LAND)
    if (listingType !== 'OFFICE' && listingType !== 'LAND') {
      if (bedrooms) formData.append('br', bedrooms);
      if (bathrooms) formData.append('wc', bathrooms);
    }
    if (saleType === 'SALE') {
      formData.append('isDealable', String(isDealable));
    }

    selectedAmenities.forEach((amenity) => {
      formData.append('amenities[]', amenity);
    });

    imageFiles.forEach((file) => {
      formData.append('files', file);
    });

    try {
      const res = await fetch(`${apiUrl}/listings`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        const errorMsg = Array.isArray(data.message)
          ? data.message.join(', ')
          : data.message || 'Tạo tin đăng thất bại.';
        throw new Error(errorMsg);
      }

      // Success -> Redirect to My Listings to see moderation status
      router.push('/my-listings');
    } catch (err: any) {
      setErrorMessage(err.message || 'Có lỗi xảy ra khi tạo tin đăng.');
    } finally {
      setSubmitting(false);
    }
  };

  const amenitiesCard = (
    <div className="bg-surface-card rounded-2xl p-4 sm:p-4.5 border border-border-subtle shadow-sm flex flex-col gap-3">
      <h2 className="font-headline-sm text-[15px] sm:text-base font-semibold text-ink-primary flex items-center gap-2 border-b border-border-subtle pb-2">
        <span className="material-symbols-outlined !text-[20px] text-accent-warm">star</span>
        Tiện ích xung quanh
      </h2>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {amenitiesList.map((item) => {
          const isSelected = selectedAmenities.includes(item.value);
          return (
            <button
              key={item.value}
              type="button"
              onClick={() => toggleAmenity(item.value)}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${isSelected
                  ? 'bg-primary text-on-primary border-primary shadow-xs'
                  : 'bg-surface-container/50 text-ink-secondary border-border-subtle hover:bg-surface-container hover:text-ink-primary'
                }`}
            >
              <span className="material-symbols-outlined !text-[19px] shrink-0">{item.icon}</span>
              <span className="font-label-md text-xs sm:text-[13px] font-medium leading-tight truncate">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col min-h-dvh bg-surface">
      <main className="w-full max-w-[1440px] 2xl:max-w-[1540px] mx-auto px-4 sm:px-6 lg:px-7 py-2.5 lg:py-3">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.back()}
              className="shrink-0 w-9.5 h-9.5 rounded-full bg-surface-card border border-border-subtle hover:bg-surface-container text-ink-primary shadow-xs flex items-center justify-center transition-all cursor-pointer hover:-translate-x-0.5 active:scale-95"
              title="Quay lại"
            >
              <span className="material-symbols-outlined !text-[20px]">arrow_back</span>
            </button>
            <div>
              <h1 className="font-headline-md text-xl sm:text-[22px] font-bold text-ink-primary leading-tight">
                Tạo tin đăng mới
              </h1>
              <p className="text-xs sm:text-[13px] text-ink-secondary leading-tight mt-0.5">
                Điền đầy đủ thông tin để bài đăng tiếp cận người thuê nhanh chóng và hiệu quả
              </p>
            </div>
          </div>

          {errorMessage && (
            <div className="px-3.5 py-2 rounded-xl bg-error-container text-on-error-container font-body-md text-xs sm:text-[13px] flex items-center gap-2 shadow-xs max-w-full lg:max-w-md">
              <span className="material-symbols-outlined !text-[18px] shrink-0">error</span>
              <span className="line-clamp-2">{errorMessage}</span>
            </div>
          )}
        </div>

        {/* Listing Ban / Violation Warning Banner */}
        {creationStatus?.isBanned ? (
          <div className="mb-3.5 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-700 flex items-start gap-3 shadow-xs">
            <span className="material-symbols-outlined !text-[22px] shrink-0 mt-0.5 select-none" aria-hidden="true">
              lock_clock
            </span>
            <div className="text-xs sm:text-sm leading-relaxed">
              <p className="font-bold">Tính năng đăng tin đang tạm thời bị khóa</p>
              <p className="mt-0.5 text-ink-primary">
                {creationStatus.message ||
                  'Tài khoản của bạn đã có từ 3 tin vi phạm kiểm duyệt trong 72 giờ và bị khóa đăng tin trong 72 giờ.'}
              </p>
            </div>
          </div>
        ) : creationStatus && creationStatus.recentViolationCount > 0 ? (
          <div className="mb-3.5 px-4 py-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-800 text-xs sm:text-[13px] flex items-center gap-2.5">
            <span className="material-symbols-outlined !text-[18px] shrink-0 select-none" aria-hidden="true">
              warning
            </span>
            <span>
              Lưu ý: Bạn đã có <strong>{creationStatus.recentViolationCount}/{creationStatus.maxViolations}</strong> tin đăng vi phạm kiểm duyệt trong 72 giờ qua. Nếu đạt {creationStatus.maxViolations} tin vi phạm, tính năng đăng tin sẽ bị khóa trong 72 giờ.
            </span>
          </div>
        ) : null}

        {/* Single-Viewport 2-Column Form Layout */}
        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
            {/* Left Column: Image Gallery & Upload + Detailed Description */}
            <div className="lg:col-span-5 flex flex-col gap-3.5">
              <div className="bg-surface-card rounded-2xl p-4 sm:p-4.5 border border-border-subtle shadow-sm flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-headline-sm text-[15px] sm:text-base font-semibold text-ink-primary flex items-center gap-2">
                    <span className="material-symbols-outlined !text-[20px] text-accent-warm">collections</span>
                    Hình ảnh thực tế
                  </h2>
                  <span
                    className={`text-xs font-medium px-2.5 py-1 rounded-full border ${
                      imagePreviews.length >= MAX_LISTING_IMAGES
                        ? 'text-amber-800 bg-amber-500/12 border-amber-500/30'
                        : 'text-ink-secondary bg-surface-container border-border-subtle'
                    }`}
                  >
                    {imagePreviews.length > 0
                      ? `Đã chọn ${imagePreviews.length}/${MAX_LISTING_IMAGES} ảnh`
                      : `Tối đa ${MAX_LISTING_IMAGES} ảnh`}
                  </span>
                </div>

                {imageLimitError && (
                  <div className="px-3 py-2 rounded-xl bg-amber-500/12 border border-amber-500/30 text-amber-800 text-xs font-medium flex items-center gap-1.5">
                    <span className="material-symbols-outlined !text-[16px] shrink-0">info</span>
                    <span>{imageLimitError}</span>
                  </div>
                )}

                {/* Hero Image Preview or Dropzone */}
                {imagePreviews.length > 0 ? (
                  <div className="relative w-full h-52 sm:h-56 rounded-xl overflow-hidden bg-surface-container border border-border-subtle shadow-xs group select-none">
                    <img
                      src={imagePreviews[safePreviewIndex] || imagePreviews[0]}
                      alt={`Ảnh xem trước ${safePreviewIndex + 1}`}
                      className="w-full h-full object-cover transition-transform duration-300"
                    />

                    {/* Top-Left Badge: Clearly indicates 1/N Feed Cover Image or action to promote to 1/N */}
                    {safePreviewIndex === 0 ? (
                      <div
                        className="absolute top-3 left-3 max-w-[calc(100%-4.25rem)] px-2.5 py-1 rounded-full bg-amber-400 text-ink-primary font-label-md text-[11px] sm:text-xs font-bold shadow-md flex items-center gap-1.5 z-20 pointer-events-none"
                        title="Ảnh này là ảnh đầu tiên (1/N) và sẽ xuất hiện trên bảng tin"
                      >
                        <span
                          className="material-symbols-outlined !text-[15px] leading-none shrink-0"
                          style={{ fontVariationSettings: "'FILL' 1" }}
                        >
                          star
                        </span>
                        <span className="truncate">
                          Ảnh đầu tiên (1/{imagePreviews.length}) • Hiện trên bảng tin
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setAsFirstFeedImage(safePreviewIndex)}
                        className="absolute top-3 left-3 max-w-[calc(100%-4.25rem)] px-3 py-1.5 rounded-full bg-black/70 hover:bg-primary text-white backdrop-blur-md font-label-md text-[11px] sm:text-xs font-semibold shadow-md flex items-center gap-1.5 transition-all active:scale-95 z-20 cursor-pointer"
                        title="Đưa ảnh này lên vị trí đầu tiên (1/N) để hiển thị trên bảng tin"
                      >
                        <span className="material-symbols-outlined !text-[15px] leading-none shrink-0 text-amber-300">
                          star
                        </span>
                        <span className="truncate">
                          Đặt làm ảnh đầu tiên (hiện trên bảng tin)
                        </span>
                      </button>
                    )}

                    {/* Delete button at top-right */}
                    <button
                      type="button"
                      aria-label="Xóa ảnh này"
                      onClick={() => removeImage(safePreviewIndex)}
                      className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/60 hover:bg-red-600 text-white backdrop-blur-md flex items-center justify-center transition-all shadow-md active:scale-90 z-20 cursor-pointer"
                      title="Xóa ảnh này"
                    >
                      <span className="material-symbols-outlined !text-[17px]">delete</span>
                    </button>

                    {/* Left Arrow Button (<) */}
                    {imagePreviews.length > 1 && (
                      <button
                        type="button"
                        aria-label="Ảnh trước"
                        title="Ảnh trước (phím ← hoặc <)"
                        onClick={handlePrevImage}
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-surface-card/90 hover:bg-surface-card text-ink-primary backdrop-blur-md shadow-md flex items-center justify-center transition-all opacity-95 hover:opacity-100 active:scale-95 z-20 cursor-pointer"
                      >
                        <span className="material-symbols-outlined !text-[20px]">chevron_left</span>
                      </button>
                    )}

                    {/* Right Arrow Button (>) */}
                    {imagePreviews.length > 1 && (
                      <button
                        type="button"
                        aria-label="Ảnh kế tiếp"
                        title="Ảnh kế tiếp (phím → hoặc >)"
                        onClick={handleNextImage}
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-surface-card/90 hover:bg-surface-card text-ink-primary backdrop-blur-md shadow-md flex items-center justify-center transition-all opacity-95 hover:opacity-100 active:scale-95 z-20 cursor-pointer"
                      >
                        <span className="material-symbols-outlined !text-[20px]">chevron_right</span>
                      </button>
                    )}

                    {/* Counter Badge */}
                    <div className="absolute bottom-3 right-3 bg-black/65 backdrop-blur-md text-white text-xs font-semibold px-2.5 py-0.5 rounded-full shadow-sm flex items-center justify-center z-10 pointer-events-none">
                      <span>
                        {safePreviewIndex + 1}/{imagePreviews.length}
                      </span>
                    </div>
                  </div>
                ) : (
                  <label
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={`relative w-full min-h-[224px] sm:min-h-[238px] rounded-xl border-2 border-dashed flex flex-col items-center justify-center p-5 text-center cursor-pointer transition-all ${isDragging
                        ? 'border-primary bg-primary/5 scale-[1.01]'
                        : 'border-border-strong hover:border-primary bg-surface-container/30 hover:bg-surface-container/60'
                      }`}
                  >
                    <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-2.5">
                      <span className="material-symbols-outlined !text-[25px]">add_a_photo</span>
                    </div>
                    <p className="font-headline-sm text-[15px] font-semibold text-ink-primary mb-1">
                      Tải lên ảnh bất động sản
                    </p>
                    <p className="font-body-md text-xs sm:text-[13px] text-ink-secondary max-w-xs mb-2.5">
                      Kéo thả hoặc bấm để chọn tối đa {MAX_LISTING_IMAGES} ảnh từ thiết bị
                    </p>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/12 border border-amber-500/30 text-amber-800 text-[11px] sm:text-xs font-medium mb-3">
                      <span>Ảnh đầu tiên sẽ xuất hiện làm ảnh bìa trên bảng tin</span>
                    </div>
                    <span className="px-4 py-2 rounded-full bg-primary text-on-primary font-label-md text-xs sm:text-[13px] font-semibold shadow-xs hover:opacity-90 transition-opacity">
                      Chọn ảnh từ máy
                    </span>
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      onChange={handleImageChange}
                      className="hidden"
                    />
                  </label>
                )}

                {/* Thumbnails strip + Add more slot */}
                {imagePreviews.length > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                      {imagePreviews.map((src, idx) => {
                        const isFirstFeedImage = idx === 0;
                        const isSelected = safePreviewIndex === idx;
                        const isDragTarget =
                          dragOverThumbIndex === idx &&
                          draggedThumbIndex !== null &&
                          draggedThumbIndex !== idx;

                        return (
                          <div
                            key={idx}
                            ref={(el) => {
                              thumbnailRefs.current[idx] = el;
                            }}
                            draggable
                            onDragStart={() => setDraggedThumbIndex(idx)}
                            onDragOver={(e) => {
                              e.preventDefault();
                              if (dragOverThumbIndex !== idx) {
                                setDragOverThumbIndex(idx);
                              }
                            }}
                            onDragLeave={() => {
                              if (dragOverThumbIndex === idx) {
                                setDragOverThumbIndex(null);
                              }
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              if (draggedThumbIndex !== null && draggedThumbIndex !== idx) {
                                moveImage(draggedThumbIndex, idx);
                              }
                              setDraggedThumbIndex(null);
                              setDragOverThumbIndex(null);
                            }}
                            onDragEnd={() => {
                              setDraggedThumbIndex(null);
                              setDragOverThumbIndex(null);
                            }}
                            onClick={() => setActivePreviewIndex(idx)}
                            title={
                              isFirstFeedImage
                                ? `Ảnh 1/${imagePreviews.length} • Ảnh bìa hiển thị trên bảng tin`
                                : `Ảnh ${idx + 1}/${imagePreviews.length} • Bấm để xem hoặc kéo thả sang vị trí số 1`
                            }
                            className={`relative w-16 h-16 rounded-xl overflow-hidden flex-shrink-0 border-2 transition-all cursor-pointer group select-none ${isDragTarget
                                ? 'border-accent-warm ring-2 ring-accent-warm/30 scale-105'
                                : isSelected
                                  ? 'border-primary ring-2 ring-primary/20 shadow-xs'
                                  : isFirstFeedImage
                                    ? 'border-amber-400 opacity-95 hover:opacity-100'
                                    : 'border-transparent opacity-75 hover:opacity-100'
                              }`}
                          >
                            <img
                              src={src}
                              alt={`Ảnh ${idx + 1}`}
                              className="w-full h-full object-cover pointer-events-none"
                            />

                            {/* Order / Feed Cover Indicator on Thumbnail */}
                            {isFirstFeedImage ? (
                              <div className="absolute inset-x-0 bottom-0 bg-amber-400/95 text-ink-primary text-[9.5px] font-bold py-0.5 px-1 flex items-center justify-center gap-0.5 leading-tight pointer-events-none">
                                <span
                                  className="material-symbols-outlined !text-[11px] leading-none shrink-0"
                                  style={{ fontVariationSettings: "'FILL' 1" }}
                                >
                                  star
                                </span>
                                <span className="truncate">1 • Bảng tin</span>
                              </div>
                            ) : (
                              <div className="absolute bottom-1 left-1 min-w-[18px] h-[18px] px-1 rounded-md bg-black/70 text-white text-[10px] font-semibold flex items-center justify-center leading-none pointer-events-none">
                                {idx + 1}
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeImage(idx);
                              }}
                              className="absolute top-1 right-1 w-[18px] h-[18px] rounded-full bg-black/70 hover:bg-red-600 text-white flex items-center justify-center transition-colors shadow-xs cursor-pointer"
                              title="Xóa ảnh"
                            >
                              <span className="material-symbols-outlined !text-[12px] leading-none">close</span>
                            </button>
                          </div>
                        );
                      })}

                      {/* Add More Slot (hidden when reaching MAX_LISTING_IMAGES) */}
                      {imagePreviews.length < MAX_LISTING_IMAGES && (
                        <label className="w-16 h-16 rounded-xl border-2 border-dashed border-border-strong hover:border-primary bg-surface-container/40 flex flex-col items-center justify-center cursor-pointer text-ink-secondary hover:text-primary transition-all flex-shrink-0 group">
                          <span className="material-symbols-outlined !text-[19px] group-hover:scale-110 transition-transform">
                            add_photo_alternate
                          </span>
                          <span className="text-[10px] font-medium">Thêm</span>
                          <input
                            type="file"
                            multiple
                            accept="image/*"
                            onChange={handleImageChange}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>

                    <p className="text-[11.5px] text-ink-secondary flex items-center gap-1.5 px-0.5">
                      <span
                        className="material-symbols-outlined !text-[14px] text-accent-warm shrink-0"
                        style={{ fontVariationSettings: "'FILL' 1" }}
                      >
                        star
                      </span>
                      <span>
                        Ảnh <strong className="text-ink-primary">1/{imagePreviews.length} (1 • Bảng tin)</strong> sẽ là ảnh đại diện xuất hiện trên feed.
                        {imagePreviews.length > 1 && ' Kéo thả ảnh nhỏ hoặc bấm "Đặt làm ảnh đầu tiên" để đổi ảnh bìa.'}
                      </span>
                    </p>
                  </div>
                )}

                {/* Helpful Guidance Tips */}
                <div className="bg-surface-container/40 rounded-xl p-3 border border-border-subtle/60 flex items-start gap-2.5 text-xs text-ink-secondary">
                  <span className="material-symbols-outlined !text-[17px] text-accent-warm shrink-0 mt-0.5">
                    lightbulb
                  </span>
                  <div className="leading-relaxed">
                    <span className="font-semibold text-ink-primary">Mẹo đăng ảnh đẹp:</span> Chụp không gian đủ sáng, góc rộng phòng khách, phòng ngủ và bếp để thu hút hơn 80% người xem.
                  </div>
                </div>
              </div>

              {/* Detailed Description Card (below Images on Left Column) */}
              <div className="bg-surface-card rounded-2xl p-4 sm:p-4.5 border border-border-subtle shadow-sm flex flex-col gap-2.5">
                <h2 className="font-headline-sm text-[15px] sm:text-base font-semibold text-ink-primary flex items-center gap-2 border-b border-border-subtle pb-2">
                  <span className="material-symbols-outlined !text-[20px] text-accent-warm">notes</span>
                  Mô tả chi tiết
                </h2>
                <textarea
                  rows={6}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mô tả ưu điểm căn hộ, nội thất, hướng nhà, tiện ích xung quanh..."
                  className="min-h-[140px] w-full bg-surface-container rounded-xl px-3.5 py-2.5 font-body-md text-body-md text-ink-primary border border-border-subtle focus:border-ink-primary outline-none resize-y transition-all"
                />
              </div>
            </div>

            {/* Right Column: Listing Information + Amenities + Submit */}
            <div className="lg:col-span-7 flex flex-col gap-3">
              {/* Section 1: Basic Info */}
              <div className="bg-surface-card rounded-2xl p-4 sm:p-4.5 border border-border-subtle shadow-sm flex flex-col gap-2.5">
                <h2 className="font-headline-sm text-[15px] sm:text-base font-semibold text-ink-primary flex items-center gap-2 border-b border-border-subtle pb-2">
                  <span className="material-symbols-outlined !text-[20px] text-accent-warm">description</span>
                  Thông tin chung
                </h2>

                <Input
                  compact
                  label="Tiêu đề tin đăng *"
                  placeholder="VD: Căn hộ Studio 42m² ban công thoáng mát Quận 1..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />

                <div className="flex flex-col gap-1">
                  <label className="font-label-md text-label-md text-ink-secondary font-medium pl-1">
                    Hình thức &amp; Loại bất động sản *
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <select
                      value={listingType}
                      onChange={(e) => setListingType(e.target.value)}
                      className="h-10 bg-surface-container rounded-xl px-3.5 font-body-md text-body-md text-ink-primary border border-border-subtle focus:border-ink-primary outline-none transition-all"
                    >
                      {listingTypes.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>

                    <select
                      value={saleType}
                      onChange={(e) => setSaleType(e.target.value)}
                      className="h-10 bg-surface-container rounded-xl px-3.5 font-body-md text-body-md text-ink-primary border border-border-subtle focus:border-ink-primary outline-none transition-all"
                    >
                      {saleTypes.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Section 2: Pricing & Details */}
              <div className="bg-surface-card rounded-2xl p-4 sm:p-4.5 border border-border-subtle shadow-sm flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2">
                  <h2 className="font-headline-sm text-[15px] sm:text-base font-semibold text-ink-primary flex items-center gap-2">
                    <span className="material-symbols-outlined !text-[20px] text-accent-warm">payments</span>
                    {saleType === 'SALE' ? 'Giá bán & Thông số chi tiết' : 'Giá thuê & Thông số chi tiết'}
                  </h2>

                  {saleType === 'SALE' && (
                    <label
                      htmlFor="isDealable"
                      className="flex items-center gap-1.5 font-body-md text-xs sm:text-[13px] text-ink-primary font-medium cursor-pointer select-none"
                    >
                      <input
                        type="checkbox"
                        id="isDealable"
                        checked={isDealable}
                        onChange={(e) => setIsDealable(e.target.checked)}
                        className="w-4 h-4 accent-ink-primary rounded cursor-pointer"
                      />
                      <span>Giá có thể thương lượng</span>
                    </label>
                  )}
                </div>

                {/* Dynamic Price Inputs based on saleType */}
                {saleType === 'SALE' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <CurrencyInput
                      compact
                      label="Giá bán (VNĐ) *"
                      placeholder="VD: 3.500.000.000"
                      value={salePrice}
                      onChange={setSalePrice}
                      wordsSuffix="VNĐ"
                      required
                    />

                    <CurrencyInput
                      compact
                      label="Tiền cọc giữ chỗ (VNĐ)"
                      placeholder="VD: 100.000.000"
                      value={depositAmount}
                      onChange={setDepositAmount}
                      wordsSuffix="VNĐ"
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <CurrencyInput
                      compact
                      label="Giá thuê (VNĐ/tháng) *"
                      placeholder="VD: 15.000.000"
                      value={monthlyRent}
                      onChange={setMonthlyRent}
                      wordsSuffix="VNĐ/tháng"
                      required
                    />

                    <CurrencyInput
                      compact
                      label="Tiền cọc thuê (VNĐ)"
                      placeholder="VD: 30.000.000"
                      value={depositAmount}
                      onChange={setDepositAmount}
                      wordsSuffix="VNĐ"
                    />
                  </div>
                )}

                {/* Dynamic Metrics based on listingType (Hide bedrooms/bathrooms for OFFICE & LAND) */}
                <div
                  className={`grid gap-2.5 ${listingType === 'OFFICE' || listingType === 'LAND'
                      ? 'grid-cols-1'
                      : 'grid-cols-1 sm:grid-cols-3'
                    }`}
                >
                  <Input
                    compact
                    label="Diện tích (m²) *"
                    placeholder="VD: 75"
                    type="number"
                    min={0}
                    step="any"
                    value={areaSize}
                    onChange={handleAreaChange}
                    error={areaError}
                    required
                  />

                  {listingType !== 'OFFICE' && listingType !== 'LAND' && (
                    <>
                      <Input
                        compact
                        label="Phòng ngủ"
                        type="number"
                        min={0}
                        step={1}
                        value={bedrooms}
                        onChange={handleBedroomsChange}
                        error={bedroomsError}
                      />

                      <Input
                        compact
                        label="Phòng vệ sinh"
                        type="number"
                        min={0}
                        step={1}
                        value={bathrooms}
                        onChange={handleBathroomsChange}
                        error={bathroomsError}
                      />
                    </>
                  )}
                </div>
              </div>

              {/* Section 3: Location (3 selects side-by-side on 1 row) */}
              <div className="bg-surface-card rounded-2xl p-4 sm:p-4.5 border border-border-subtle shadow-sm flex flex-col gap-2.5">
                <h2 className="font-headline-sm text-[15px] sm:text-base font-semibold text-ink-primary flex items-center gap-2 border-b border-border-subtle pb-2">
                  <span className="material-symbols-outlined !text-[20px] text-accent-warm">location_on</span>
                  Vị trí bất động sản
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="flex flex-col gap-1">
                    <label className="font-label-md text-label-md text-ink-secondary font-medium pl-1">
                      Tỉnh / Thành phố *
                    </label>
                    <select
                      value={selectedCityId}
                      onChange={(e) => setSelectedCityId(e.target.value)}
                      className="w-full h-10 bg-surface-container rounded-xl px-3 font-body-md text-body-md text-ink-primary border border-border-subtle focus:border-ink-primary outline-none transition-all"
                      required
                    >
                      {cities.map((city) => (
                        <option key={city.id} value={city.id}>
                          {city.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="font-label-md text-label-md text-ink-secondary font-medium pl-1">
                      Quận / Huyện
                    </label>
                    <select
                      value={selectedDistrictId}
                      onChange={(e) => setSelectedDistrictId(e.target.value)}
                      disabled={districts.length === 0}
                      className="w-full h-10 bg-surface-container rounded-xl px-3 font-body-md text-body-md text-ink-primary border border-border-subtle focus:border-ink-primary outline-none disabled:opacity-50 transition-all"
                    >
                      <option value="">-- Chọn Quận/Huyện --</option>
                      {districts.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="font-label-md text-label-md text-ink-secondary font-medium pl-1">
                      Phường / Xã
                    </label>
                    <select
                      value={selectedWardId}
                      onChange={(e) => setSelectedWardId(e.target.value)}
                      disabled={wards.length === 0}
                      className="w-full h-10 bg-surface-container rounded-xl px-3 font-body-md text-body-md text-ink-primary border border-border-subtle focus:border-ink-primary outline-none disabled:opacity-50 transition-all"
                    >
                      <option value="">-- Chọn Phường/Xã --</option>
                      {wards.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Section 4: Nearby Amenities (Right Column) */}
              {amenitiesCard}

              {/* Submit Button */}
              <Button
                type="submit"
                variant="primary"
                fullWidth
                className="h-11 text-[15px] sm:text-base font-semibold shadow-md hover:shadow-lg active:scale-[0.99] transition-all cursor-pointer"
                disabled={
                  submitting ||
                  Boolean(creationStatus?.isBanned) ||
                  Boolean(
                    areaError ||
                    (listingType !== 'OFFICE' &&
                      listingType !== 'LAND' &&
                      (bedroomsError || bathroomsError))
                  )
                }
              >
                {creationStatus?.isBanned
                  ? 'Tính năng đăng tin đang tạm khóa'
                  : submitting
                    ? 'Đang đăng tin...'
                    : 'Đăng tin ngay'}
              </Button>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}
