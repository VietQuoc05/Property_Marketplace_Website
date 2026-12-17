'use client';

import React, { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import {
  consumePendingAuthModalOptions,
  OPEN_AUTH_MODAL_EVENT,
  OpenAuthModalOptions,
  POST_OAUTH_REDIRECT_KEY,
  PostLoginBehavior,
} from '@/lib/auth-modal';

export const AuthModal: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isLogin, setIsLogin] = useState(true);
  const [postLogin, setPostLogin] = useState<PostLoginBehavior>('home');

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreedToTerms, setAgreedToTerms] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const router = useRouter();
  const pathname = usePathname();

  const resetForm = () => {
    setFullName('');
    setPhone('');
    setPassword('');
    setConfirmPassword('');
    setError('');
    setLoading(false);
  };

  const handleClose = () => {
    if (loading) return;
    setIsOpen(false);
    setError('');
  };

  useEffect(() => {
    const applyOpenOptions = (opts: OpenAuthModalOptions) => {
      consumePendingAuthModalOptions();
      const currentPath =
        typeof window !== 'undefined' ? window.location.pathname : pathname || '/';
      const defaultBehavior: PostLoginBehavior = currentPath.startsWith('/listings/')
        ? 'stay'
        : 'home';

      setPostLogin(opts.postLogin || defaultBehavior);
      setIsLogin(opts.initialTab !== 'register');
      resetForm();
      setIsOpen(true);
    };

    const handleOpen = (e: Event) => {
      const custom = e as CustomEvent<OpenAuthModalOptions>;
      applyOpenOptions(custom.detail || {});
    };

    const queued = consumePendingAuthModalOptions();
    if (queued) {
      applyOpenOptions(queued);
    }

    window.addEventListener(OPEN_AUTH_MODAL_EVENT, handleOpen);
    return () => {
      window.removeEventListener(OPEN_AUTH_MODAL_EVENT, handleOpen);
    };
  }, [pathname]);

  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) {
        setIsOpen(false);
        setError('');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, loading]);

  if (!isOpen) return null;

  const confirmPasswordMismatch =
    !isLogin && confirmPassword.length > 0 && password !== confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!agreedToTerms) {
      setError('Vui lòng đồng ý với Điều khoản dịch vụ & Chính sách bảo mật của Homers.');
      return;
    }

    if (!isLogin && password !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp. Vui lòng kiểm tra lại.');
      return;
    }

    setLoading(true);

    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
    const endpoint = isLogin ? '/auth/login' : '/auth/register';
    const payload = isLogin
      ? { phone, password }
      : { phone, password, fullName };

    try {
      const response = await fetch(`${apiUrl}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        const msg = Array.isArray(data.message)
          ? data.message.join(', ')
          : data.message || 'Có lỗi xảy ra, vui lòng thử lại.';
        throw new Error(msg);
      }

      if (data.accessToken) {
        localStorage.setItem('accessToken', data.accessToken);
        if (data.user) {
          window.dispatchEvent(
            new CustomEvent('haven:user-synced', { detail: data.user }),
          );
        }
        window.dispatchEvent(new Event('haven:user-updated'));

        setIsOpen(false);
        resetForm();

        const currentPath =
          typeof window !== 'undefined' ? window.location.pathname : pathname || '/';

        if (postLogin === 'stay' && currentPath.startsWith('/listings/')) {
          // Giữ nguyên trang chi tiết listing đang xem
          return;
        }

        if (currentPath !== '/') {
          router.push('/');
        }
      } else if (!isLogin) {
        setIsLogin(true);
        setPassword('');
        setConfirmPassword('');
        setError('Đăng ký thành công! Vui lòng đăng nhập.');
      }
    } catch (err: any) {
      setError(err.message || 'Không thể kết nối đến máy chủ.');
    } finally {
      setLoading(false);
    }
  };

  const handleSocialLogin = (provider: 'google' | 'facebook') => {
    if (!agreedToTerms) {
      setError('Vui lòng đồng ý với Điều khoản dịch vụ & Chính sách bảo mật của Homers.');
      return;
    }

    if (typeof window !== 'undefined') {
      const currentPath = window.location.pathname;
      if (postLogin === 'stay' && currentPath.startsWith('/listings/')) {
        sessionStorage.setItem(
          POST_OAUTH_REDIRECT_KEY,
          currentPath + window.location.search,
        );
      } else {
        sessionStorage.removeItem(POST_OAUTH_REDIRECT_KEY);
      }
    }

    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
    window.location.href = `${apiUrl}/auth/${provider}`;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isLogin ? 'Đăng nhập Homers' : 'Đăng ký tài khoản Homers'}
      onClick={handleClose}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 backdrop-blur-sm p-3 sm:p-4 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[440px] max-h-[92dvh] overflow-y-auto chat-scrollbar bg-surface rounded-3xl border border-border-subtle shadow-2xl px-5 sm:px-7 py-5 sm:py-6 flex flex-col animate-in zoom-in-95 duration-150"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={handleClose}
          disabled={loading}
          aria-label="Đóng"
          className="absolute top-3.5 right-3.5 w-8.5 h-8.5 rounded-full bg-surface-container/80 hover:bg-surface-container text-ink-secondary hover:text-ink-primary flex items-center justify-center transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[19px] leading-none">close</span>
        </button>

        {/* Brand Logo & Tagline */}
        <div className="flex flex-col items-center text-center mb-4 pt-1">
          <div className="mb-2.5 inline-flex items-center justify-center">
            <img
              src="/logo.svg"
              alt="Homers"
              className="h-9 sm:h-10 w-auto object-contain"
            />
          </div>
          <h2 className="font-headline-xl-mobile text-[20px] sm:text-[24px] leading-[1.32] text-ink-primary font-bold tracking-tight">
            Tìm không gian sống
            <br />
            lý tưởng của bạn
          </h2>
        </div>

        {/* Login / Register Segmented Tabs */}
        <div className="p-1 bg-surface-container rounded-full flex relative mb-4 border border-border-subtle">
          <button
            type="button"
            className={`flex-1 py-2 rounded-full font-label-md text-label-md font-medium transition-all duration-200 flex items-center justify-center gap-1.5 cursor-pointer ${
              isLogin
                ? 'text-on-primary bg-primary shadow-sm'
                : 'text-ink-secondary bg-transparent hover:text-ink-primary'
            }`}
            style={
              isLogin
                ? {
                    boxShadow:
                      'inset 0 0.5px 0 0 rgba(255, 255, 255, 0.2), inset 0 0 0 0.5px rgba(0, 0, 0, 0.2), 0 1px 2px 0 rgba(0, 0, 0, 0.05)',
                  }
                : {}
            }
            onClick={() => {
              setIsLogin(true);
              setError('');
              setConfirmPassword('');
            }}
          >
            <span className="material-symbols-outlined text-[16px] leading-none">login</span>
            <span>Đăng nhập</span>
          </button>

          <button
            type="button"
            className={`flex-1 py-2 rounded-full font-label-md text-label-md font-medium transition-all duration-200 flex items-center justify-center gap-1.5 cursor-pointer ${
              !isLogin
                ? 'text-on-primary bg-primary shadow-sm'
                : 'text-ink-secondary bg-transparent hover:text-ink-primary'
            }`}
            style={
              !isLogin
                ? {
                    boxShadow:
                      'inset 0 0.5px 0 0 rgba(255, 255, 255, 0.2), inset 0 0 0 0.5px rgba(0, 0, 0, 0.2), 0 1px 2px 0 rgba(0, 0, 0, 0.05)',
                  }
                : {}
            }
            onClick={() => {
              setIsLogin(false);
              setError('');
            }}
          >
            <span className="material-symbols-outlined text-[16px] leading-none">person_add</span>
            <span>Đăng ký</span>
          </button>
        </div>

        {/* Form */}
        <form className="flex flex-col gap-2.5" onSubmit={handleSubmit}>
          {error && (
            <div
              className={`p-2.5 rounded-xl text-xs sm:text-sm ${
                error.includes('thành công')
                  ? 'bg-green-100 text-green-700'
                  : 'bg-error-container text-on-error-container'
              }`}
            >
              {error}
            </div>
          )}

          {!isLogin && (
            <Input
              label="Họ và tên"
              icon="badge"
              placeholder="Nguyễn Văn An"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required={!isLogin}
            />
          )}

          <Input
            label="Số điện thoại"
            icon="call"
            placeholder="090..."
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
            type="tel"
          />

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between pl-1">
              <label className="font-label-sm text-label-sm text-ink-secondary font-medium">
                Mật khẩu
              </label>
              {isLogin && (
                <button
                  type="button"
                  className="font-label-sm text-label-sm text-ink-secondary underline hover:text-ink-primary transition-colors cursor-pointer"
                >
                  Quên mật khẩu?
                </button>
              )}
            </div>
            <Input
              isPassword
              icon="lock"
              placeholder="••••••••"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError('');
              }}
              minLength={!isLogin ? 8 : undefined}
              required
            />
          </div>

          {!isLogin && (
            <Input
              label="Xác nhận mật khẩu"
              isPassword
              icon="lock"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (error) setError('');
              }}
              error={
                confirmPasswordMismatch
                  ? 'Mật khẩu xác nhận không khớp.'
                  : undefined
              }
              required={!isLogin}
            />
          )}

          <Button
            type="submit"
            variant="primary"
            fullWidth
            className="mt-1.5 cursor-pointer"
            icon="arrow_forward"
            disabled={loading || confirmPasswordMismatch}
          >
            {loading
              ? 'Đang xử lý...'
              : isLogin
                ? 'Đăng nhập ngay'
                : 'Tạo tài khoản mới'}
          </Button>
        </form>

        {/* Divider */}
        <div className="flex items-center my-3.5">
          <div className="flex-1 h-[1px] bg-secondary-container" />
          <span className="px-3 font-body-sm text-body-sm text-ink-secondary">
            hoặc tiếp tục với
          </span>
          <div className="flex-1 h-[1px] bg-secondary-container" />
        </div>

        {/* Social Login Buttons */}
        <div className="grid grid-cols-2 gap-3 mb-3.5">
          <button
            type="button"
            onClick={() => handleSocialLogin('google')}
            className="min-h-[50px] py-2 px-4 rounded-lg bg-surface-parchment hover:bg-surface-container border border-border-subtle text-ink-primary font-label-md text-label-md font-medium shadow-sm flex flex-col items-center justify-center gap-1 transition-all cursor-pointer active:scale-[0.99]"
          >
            <svg className="w-4 h-4 mx-auto shrink-0" viewBox="0 0 24 24">
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                fill="#EA4335"
              />
            </svg>
            <span className="leading-tight text-center">Google</span>
          </button>

          <button
            type="button"
            onClick={() => handleSocialLogin('facebook')}
            className="min-h-[50px] py-2 px-4 rounded-lg bg-surface-parchment hover:bg-surface-container border border-border-subtle text-ink-primary font-label-md text-label-md font-medium shadow-sm flex flex-col items-center justify-center gap-1 transition-all cursor-pointer active:scale-[0.99]"
          >
            <svg
              className="w-4 h-4 mx-auto shrink-0 text-[#1877F2] fill-current"
              viewBox="0 0 24 24"
            >
              <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
            </svg>
            <span className="leading-tight text-center">Facebook</span>
          </button>
        </div>

        {/* Terms Checkbox */}
        <div className="pt-1 flex items-center justify-center">
          <label
            htmlFor="modalAgreeTerms"
            className="inline-flex items-start gap-2 cursor-pointer select-none text-left"
          >
            <input
              type="checkbox"
              id="modalAgreeTerms"
              checked={agreedToTerms}
              onChange={(e) => {
                setAgreedToTerms(e.target.checked);
                if (e.target.checked && error.includes('Điều khoản dịch vụ')) {
                  setError('');
                }
              }}
              className="mt-0.5 w-4 h-4 accent-primary rounded border-border-strong cursor-pointer shrink-0"
            />
            <span className="font-body-sm text-body-sm text-ink-secondary leading-relaxed">
              Tôi đồng ý với{' '}
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                className="text-ink-primary font-medium underline"
              >
                Điều khoản dịch vụ
              </a>{' '}
              &amp;{' '}
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                className="text-ink-primary font-medium underline"
              >
                Chính sách bảo mật
              </a>{' '}
              của Homers.
            </span>
          </label>
        </div>
      </div>
    </div>
  );
};
