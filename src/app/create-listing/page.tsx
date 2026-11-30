'use client';

import React, { useState, useEffect } from 'react';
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

  // Selected Amenities
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);

  // Image files & preview state
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [activePreviewIndex, setActivePreviewIndex] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  // Form submission state
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const router = useRouter();
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

  // Check Auth & Fetch Cities
  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) {
      router.push('/login');
      return;
    }

    async function fetchCities() {
      try {
        const res = await fetch(`${apiUrl}/locations/cities`);
        if (res.ok) {
          const data = await res.json();
          const cityList = Array.isArray(data) ? data : data.data || [];
          setCities(cityList);
          if (cityList.length > 0) {
            setSelectedCityId(cityList[0].id);
          }
        }
      } catch (err) {
        // Fallback
      }
    }
    fetchCities();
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

  // Handle Image File Selection
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const filesArray = Array.from(e.target.files);
      setImageFiles((prev) => [...prev, ...filesArray]);

      const previewsArray = filesArray.map((file) => URL.createObjectURL(file));
      setImagePreviews((prev) => {
        const updated = [...prev, ...previewsArray];
        return updated;
      });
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
      const filesArray = Array.from(e.dataTransfer.files).filter((file) => file.type.startsWith('image/'));
      if (filesArray.length === 0) return;
      setImageFiles((prev) => [...prev, ...filesArray]);
      const previewsArray = filesArray.map((file) => URL.createObjectURL(file));
      setImagePreviews((prev) => [...prev, ...previewsArray]);
    }
  };

  const removeImage = (index: number) => {
    setImageFiles((prev) => prev.filter((_, i) => i !== index));
    setImagePreviews((prev) => {
      const updated = prev.filter((_, i) => i !== index);
      if (activePreviewIndex >= updated.length) {
        setActivePreviewIndex(Math.max(0, updated.length - 1));
      }
      return updated;
    });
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

    if (!selectedCityId) {
      setErrorMessage('Vui lòng chọn Tỉnh/Thành phố.');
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
    <div className="bg-surface-card rounded-2xl p-3 lg:p-3.5 border border-border-subtle shadow-sm flex flex-col gap-2 shrink-0">
      <h2 className="font-headline-sm text-sm font-semibold text-ink-primary flex items-center gap-1.5 border-b border-border-subtle pb-1.5">
        <span className="material-symbols-outlined text-[18px] text-accent-warm">star</span>
        Tiện ích xung quanh
      </h2>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
        {amenitiesList.map((item) => {
          const isSelected = selectedAmenities.includes(item.value);
          return (
            <button
              key={item.value}
              type="button"
              onClick={() => toggleAmenity(item.value)}
              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-left transition-all cursor-pointer ${
                isSelected
                  ? 'bg-primary text-on-primary border-primary shadow-xs'
                  : 'bg-surface-container/50 text-ink-secondary border-border-subtle hover:bg-surface-container hover:text-ink-primary'
              }`}
            >
              <span className="material-symbols-outlined text-[16px] shrink-0">{item.icon}</span>
              <span className="font-label-sm text-[11px] font-medium leading-tight truncate">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col min-h-dvh lg:h-dvh lg:min-h-[42rem] bg-surface">
      <main className="flex-1 flex flex-col w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-7 py-2.5 lg:py-2.5 min-h-0">
        {/* Compact Header Bar */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 mb-2">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => router.back()}
              className="shrink-0 w-8 h-8 rounded-full bg-surface-card border border-border-subtle hover:bg-surface-container text-ink-primary shadow-xs flex items-center justify-center transition-all cursor-pointer hover:-translate-x-0.5 active:scale-95"
              title="Quay lại"
            >
              <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            </button>
            <div>
              <h1 className="font-headline-md text-lg sm:text-xl font-bold text-ink-primary leading-tight">
                Tạo tin đăng mới
              </h1>
              <p className="text-xs text-ink-secondary leading-tight">
                Điền đầy đủ thông tin để bài đăng tiếp cận người thuê nhanh chóng và hiệu quả
              </p>
            </div>
          </div>

          {errorMessage && (
            <div className="px-3 py-1.5 rounded-xl bg-error-container text-on-error-container font-body-sm text-xs flex items-center gap-2 shadow-xs max-w-full lg:max-w-md">
              <span className="material-symbols-outlined text-[17px] shrink-0">error</span>
              <span className="line-clamp-2">{errorMessage}</span>
            </div>
          )}
        </div>

        {/* Single-Viewport 2-Column Form Layout */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3.5 lg:gap-4 min-h-0">
            {/* Left Column: Image Gallery & Upload + Amenities (on Desktop) */}
            <div className="lg:col-span-5 flex flex-col gap-2.5 min-h-0">
              <div className="flex-1 min-h-0 bg-surface-card rounded-2xl p-3 lg:p-3.5 border border-border-subtle shadow-sm flex flex-col gap-2">
                <div className="shrink-0 flex items-center justify-between">
                  <h2 className="font-headline-sm text-sm font-semibold text-ink-primary flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[18px] text-accent-warm">collections</span>
                    Hình ảnh thực tế
                  </h2>
                  {imagePreviews.length > 0 && (
                    <span className="text-[11px] font-medium text-ink-secondary bg-surface-container px-2.5 py-0.5 rounded-full border border-border-subtle">
                      Đã chọn {imagePreviews.length} ảnh
                    </span>
                  )}
                </div>

                {/* Main Hero Image Preview or Dropzone */}
                {imagePreviews.length > 0 ? (
                  <div className="relative flex-1 min-h-[10rem] rounded-xl overflow-hidden bg-surface-container border border-border-subtle shadow-xs group select-none">
                    <img
                      src={imagePreviews[activePreviewIndex] || imagePreviews[0]}
                      alt="Preview"
                      className="w-full h-full object-cover transition-transform duration-300"
                    />

                    {/* Delete button at top-right */}
                    <button
                      type="button"
                      aria-label="Xóa ảnh này"
                      onClick={() => removeImage(activePreviewIndex)}
                      className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/60 hover:bg-red-600 text-white backdrop-blur-md flex items-center justify-center transition-all shadow-md active:scale-90 z-20 cursor-pointer"
                      title="Xóa ảnh này"
                    >
                      <span className="material-symbols-outlined text-[16px]">delete</span>
                    </button>

                    {/* Left Arrow Button */}
                    {imagePreviews.length > 1 && (
                      <button
                        type="button"
                        aria-label="Ảnh trước"
                        onClick={() =>
                          setActivePreviewIndex((prev) =>
                            prev > 0 ? prev - 1 : imagePreviews.length - 1
                          )
                        }
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-surface-card/85 hover:bg-surface-card text-ink-primary backdrop-blur-md shadow-md flex items-center justify-center transition-all opacity-90 hover:opacity-100 active:scale-95 z-20 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]">chevron_left</span>
                      </button>
                    )}

                    {/* Right Arrow Button */}
                    {imagePreviews.length > 1 && (
                      <button
                        type="button"
                        aria-label="Ảnh kế tiếp"
                        onClick={() =>
                          setActivePreviewIndex((prev) =>
                            prev < imagePreviews.length - 1 ? prev + 1 : 0
                          )
                        }
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-surface-card/85 hover:bg-surface-card text-ink-primary backdrop-blur-md shadow-md flex items-center justify-center transition-all opacity-90 hover:opacity-100 active:scale-95 z-20 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]">chevron_right</span>
                      </button>
                    )}

                    {/* Counter Badge */}
                    <div className="absolute bottom-2.5 right-2.5 bg-black/65 backdrop-blur-md text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-full shadow-sm flex items-center justify-center z-10 pointer-events-none">
                      <span>
                        {activePreviewIndex + 1}/{imagePreviews.length}
                      </span>
                    </div>
                  </div>
                ) : (
                  <label
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={`relative flex-1 min-h-[11rem] rounded-xl border-2 border-dashed flex flex-col items-center justify-center p-4 text-center cursor-pointer transition-all ${
                      isDragging
                        ? 'border-primary bg-primary/5 scale-[1.01]'
                        : 'border-border-strong hover:border-primary bg-surface-container/30 hover:bg-surface-container/60'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-1.5">
                      <span className="material-symbols-outlined text-[22px]">add_a_photo</span>
                    </div>
                    <p className="font-headline-sm text-sm font-semibold text-ink-primary mb-0.5">
                      Tải lên ảnh bất động sản
                    </p>
                    <p className="font-body-sm text-xs text-ink-secondary max-w-xs mb-2">
                      Kéo thả hoặc bấm để chọn ảnh từ thiết bị
                    </p>
                    <span className="px-3.5 py-1.5 rounded-full bg-primary text-on-primary font-label-sm text-xs font-semibold shadow-xs hover:opacity-90 transition-opacity">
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
                  <div className="shrink-0 flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                    {imagePreviews.map((src, idx) => (
                      <div
                        key={idx}
                        onClick={() => setActivePreviewIndex(idx)}
                        className={`relative w-13 h-13 rounded-lg overflow-hidden flex-shrink-0 border-2 transition-all cursor-pointer group ${
                          activePreviewIndex === idx
                            ? 'border-primary ring-2 ring-primary/20 shadow-xs'
                            : 'border-transparent opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={src}
                          alt={`Thumbnail ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeImage(idx);
                          }}
                          className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 hover:bg-red-600 text-white flex items-center justify-center transition-colors shadow-xs cursor-pointer"
                          title="Xóa ảnh"
                        >
                          <span className="material-symbols-outlined text-[10px]">close</span>
                        </button>
                      </div>
                    ))}

                    {/* Add More Slot */}
                    <label className="w-13 h-13 rounded-lg border-2 border-dashed border-border-strong hover:border-primary bg-surface-container/40 flex flex-col items-center justify-center cursor-pointer text-ink-secondary hover:text-primary transition-all flex-shrink-0 group">
                      <span className="material-symbols-outlined text-[17px] group-hover:scale-110 transition-transform">
                        add_photo_alternate
                      </span>
                      <span className="text-[9px] font-medium">Thêm</span>
                      <input
                        type="file"
                        multiple
                        accept="image/*"
                        onChange={handleImageChange}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}

                {/* Helpful Guidance Tips */}
                <div className="shrink-0 bg-surface-container/40 rounded-xl px-3 py-1.5 border border-border-subtle/60 flex items-start gap-2 text-[11px] text-ink-secondary">
                  <span className="material-symbols-outlined text-[15px] text-accent-warm shrink-0 mt-0.5">
                    lightbulb
                  </span>
                  <div className="leading-snug">
                    <span className="font-semibold text-ink-primary">Mẹo đăng ảnh đẹp:</span> Chụp không gian đủ sáng, góc rộng phòng khách, phòng ngủ và bếp để thu hút hơn 80% người xem.
                  </div>
                </div>
              </div>

              {/* Desktop Amenities Card (balanced under Images) */}
              <div className="hidden lg:block">{amenitiesCard}</div>
            </div>

            {/* Right Column: Listing Information + Submit */}
            <div className="lg:col-span-7 flex flex-col gap-2.5 min-h-0">
              {/* Section 1: Basic Info */}
              <div className="flex-1 min-h-0 bg-surface-card rounded-2xl p-3 lg:p-3.5 border border-border-subtle shadow-sm flex flex-col gap-2">
                <h2 className="shrink-0 font-headline-sm text-sm font-semibold text-ink-primary flex items-center gap-1.5 border-b border-border-subtle pb-1.5">
                  <span className="material-symbols-outlined text-[18px] text-accent-warm">description</span>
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
                  <label className="font-label-sm text-label-sm text-ink-secondary font-medium pl-1">
                    Hình thức &amp; Loại bất động sản *
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={listingType}
                      onChange={(e) => setListingType(e.target.value)}
                      className="h-9 bg-surface-container rounded-lg px-3 font-body-sm text-body-sm text-ink-primary border border-border-subtle focus:border-ink-primary outline-none transition-all"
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
                      className="h-9 bg-surface-container rounded-lg px-3 font-body-sm text-body-sm text-ink-primary border border-border-subtle focus:border-ink-primary outline-none transition-all"
                    >
                      {saleTypes.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex-1 min-h-0 flex flex-col gap-1">
                  <label className="font-label-sm text-label-sm text-ink-secondary font-medium pl-1">
                    Mô tả chi tiết
                  </label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Mô tả ưu điểm căn hộ, nội thất, hướng nhà, tiện ích xung quanh..."
                    className="flex-1 min-h-[3.25rem] w-full bg-surface-container rounded-lg px-3 py-2 font-body-sm text-body-sm text-ink-primary border border-border-subtle focus:border-ink-primary outline-none resize-none transition-all"
                  />
                </div>
              </div>

              {/* Section 2: Pricing & Details */}
              <div className="shrink-0 bg-surface-card rounded-2xl p-3 lg:p-3.5 border border-border-subtle shadow-sm flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-1.5">
                  <h2 className="font-headline-sm text-sm font-semibold text-ink-primary flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[18px] text-accent-warm">payments</span>
                    {saleType === 'SALE' ? 'Giá bán & Thông số chi tiết' : 'Giá thuê & Thông số chi tiết'}
                  </h2>

                  {saleType === 'SALE' && (
                    <label
                      htmlFor="isDealable"
                      className="flex items-center gap-1.5 font-body-sm text-xs text-ink-primary font-medium cursor-pointer select-none"
                    >
                      <input
                        type="checkbox"
                        id="isDealable"
                        checked={isDealable}
                        onChange={(e) => setIsDealable(e.target.checked)}
                        className="w-3.5 h-3.5 accent-ink-primary rounded cursor-pointer"
                      />
                      <span>Giá có thể thương lượng</span>
                    </label>
                  )}
                </div>

                {/* Dynamic Price Inputs based on saleType */}
                {saleType === 'SALE' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
                  className={`grid gap-2 ${
                    listingType === 'OFFICE' || listingType === 'LAND'
                      ? 'grid-cols-1'
                      : 'grid-cols-1 sm:grid-cols-3'
                  }`}
                >
                  <Input
                    compact
                    label="Diện tích (m²) *"
                    placeholder="VD: 75"
                    type="number"
                    value={areaSize}
                    onChange={(e) => setAreaSize(e.target.value)}
                    required
                  />

                  {listingType !== 'OFFICE' && listingType !== 'LAND' && (
                    <>
                      <Input
                        compact
                        label="Phòng ngủ"
                        type="number"
                        value={bedrooms}
                        onChange={(e) => setBedrooms(e.target.value)}
                      />

                      <Input
                        compact
                        label="Phòng vệ sinh"
                        type="number"
                        value={bathrooms}
                        onChange={(e) => setBathrooms(e.target.value)}
                      />
                    </>
                  )}
                </div>
              </div>

              {/* Section 3: Location (3 selects side-by-side on 1 row) */}
              <div className="shrink-0 bg-surface-card rounded-2xl p-3 lg:p-3.5 border border-border-subtle shadow-sm flex flex-col gap-2">
                <h2 className="font-headline-sm text-sm font-semibold text-ink-primary flex items-center gap-1.5 border-b border-border-subtle pb-1.5">
                  <span className="material-symbols-outlined text-[18px] text-accent-warm">location_on</span>
                  Vị trí bất động sản
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="flex flex-col gap-1">
                    <label className="font-label-sm text-label-sm text-ink-secondary font-medium pl-1">
                      Tỉnh / Thành phố *
                    </label>
                    <select
                      value={selectedCityId}
                      onChange={(e) => setSelectedCityId(e.target.value)}
                      className="w-full h-9 bg-surface-container rounded-lg px-2.5 font-body-sm text-body-sm text-ink-primary border border-border-subtle focus:border-ink-primary outline-none transition-all"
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
                    <label className="font-label-sm text-label-sm text-ink-secondary font-medium pl-1">
                      Quận / Huyện
                    </label>
                    <select
                      value={selectedDistrictId}
                      onChange={(e) => setSelectedDistrictId(e.target.value)}
                      disabled={districts.length === 0}
                      className="w-full h-9 bg-surface-container rounded-lg px-2.5 font-body-sm text-body-sm text-ink-primary border border-border-subtle focus:border-ink-primary outline-none disabled:opacity-50 transition-all"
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
                    <label className="font-label-sm text-label-sm text-ink-secondary font-medium pl-1">
                      Phường / Xã
                    </label>
                    <select
                      value={selectedWardId}
                      onChange={(e) => setSelectedWardId(e.target.value)}
                      disabled={wards.length === 0}
                      className="w-full h-9 bg-surface-container rounded-lg px-2.5 font-body-sm text-body-sm text-ink-primary border border-border-subtle focus:border-ink-primary outline-none disabled:opacity-50 transition-all"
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

              {/* Mobile Amenities Card (before Submit on < lg) */}
              <div className="lg:hidden">{amenitiesCard}</div>

              {/* Submit Button */}
              <Button
                type="submit"
                variant="primary"
                fullWidth
                className="shrink-0 h-10 text-sm font-semibold shadow-md hover:shadow-lg active:scale-[0.99] transition-all cursor-pointer"
                disabled={submitting}
              >
                {submitting ? 'Đang đăng tin...' : 'Đăng tin ngay'}
              </Button>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}
