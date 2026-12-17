export type PostLoginBehavior = 'stay' | 'home';

export interface OpenAuthModalOptions {
  /**
   * 'stay': Giữ nguyên trang hiện tại sau khi đăng nhập (dùng cho trang chi tiết listing /listings/[id]).
   * 'home': Chuyển về trang chủ '/' sau khi đăng nhập (dùng cho các mục như Tạo tin, Tin của tôi, Tin nhắn...).
   */
  postLogin?: PostLoginBehavior;
  initialTab?: 'login' | 'register';
}

export const OPEN_AUTH_MODAL_EVENT = 'haven:open-auth-modal';
export const POST_OAUTH_REDIRECT_KEY = 'homers:post_oauth_redirect';

let pendingAuthModalOptions: OpenAuthModalOptions | null = null;

export function consumePendingAuthModalOptions(): OpenAuthModalOptions | null {
  const opts = pendingAuthModalOptions;
  pendingAuthModalOptions = null;
  return opts;
}

export function openAuthModal(options: OpenAuthModalOptions = {}): void {
  if (typeof window === 'undefined') return;
  pendingAuthModalOptions = options;
  window.dispatchEvent(
    new CustomEvent<OpenAuthModalOptions>(OPEN_AUTH_MODAL_EVENT, {
      detail: options,
    }),
  );
}
