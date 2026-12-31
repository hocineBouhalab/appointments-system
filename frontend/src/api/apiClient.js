import axios from "axios";

const baseURL = import.meta.env.VITE_API_URL || "http://localhost:5001/api/v1";

export const apiClient = axios.create({
  baseURL,
  withCredentials: true, // يرسل ويستقبل الـ HttpOnly Cookies تلقائياً مع كل طلب
  headers: {
    "Content-Type": "application/json",
  },
});

// متغيرات لمنع تضارب الطلبات المتزامنة عند تجديد التوكن (Race Condition Prevention)
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const url = originalRequest?.url || "";

    // 1. استثناء مسارات المصادقة من محاولة التجديد:
    // خطأ 401 في تسجيل الدخول يعني كلمة مرور خاطئة وليس انتهاء جلسة!
    const isAuthEndpoint =
      url.includes("/auth/login") ||
      url.includes("/auth/register") ||
      url.includes("/auth/refresh") ||
      url.includes("/auth/logout");

    // 2. إذا كان الخطأ 401 والطلب ليس مسار مصادقة ولم تتم إعادة محاولته مسبقاً
    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !isAuthEndpoint
    ) {
      // إذا كان هناك طلب تجديد جارٍ بالفعل، نضع هذا الطلب في طابور الانتظار
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then(() => apiClient(originalRequest))
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        // إرسال طلب تجديد الـ Access Token عبر الـ Refresh Token المخزن في الكوكي
        await axios.post(
          `${baseURL}/auth/refresh`,
          {},
          { withCredentials: true }
        );

        // إطلاق سراح جميع الطلبات المنتظرة في الطابور
        processQueue(null);

        // إعادة تنفيذ الطلب الأصلي بنجاح
        return apiClient(originalRequest);
      } catch (refreshError) {
        // إذا فشل التجديد (انتهت صلاحية الـ Refresh Token بالكامل)
        processQueue(refreshError, null);

        if (typeof window !== "undefined") {
          const currentPath = window.location.pathname;
          const isPublicPath =
            currentPath === "/" ||
            currentPath.startsWith("/login") ||
            currentPath.startsWith("/signup") ||
            currentPath.startsWith("/privacy") ||
            currentPath.startsWith("/terms") ||
            currentPath.startsWith("/book/");
          // إعادة التوجيه لصفحة تسجيل الدخول إذا لم يكن المستخدم في صفحة عامة
          if (!isPublicPath) {
            window.location.href = "/login";
          }
        }

        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    // إرفاق رسالة خطأ واضحة إن وجدت
    if (error.response?.data?.message) {
      error.userMessage = error.response.data.message;
    } else if (!error.response) {
      error.userMessage = "تعذر الاتصال بالخادم. يرجى التحقق من اتصال الإنترنت.";
    }

    return Promise.reject(error);
  }
);

export default apiClient;
