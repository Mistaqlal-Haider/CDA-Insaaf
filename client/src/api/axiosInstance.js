import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
});

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('cda_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 globally — session expired → send to root landing page.
//
// IMPORTANT: Do NOT redirect when the 401 came from an /auth/* endpoint
// (login, change-password, etc.).  A 401 on those routes is an intentional
// "wrong credentials" rejection that the calling code must handle itself
// (e.g. show a toast).  Redirecting here would swallow the error before
// the catch block in the component can fire.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthEndpoint = error.config?.url?.includes('/auth/');
    if (error.response?.status === 401 && !isAuthEndpoint) {
      // Expired / missing token on a protected endpoint — force re-login
      localStorage.removeItem('cda_token');
      localStorage.removeItem('cda-auth-storage'); // flush stale Zustand persist
      window.location.href = '/';                  // root → LandingPage (auth modal)
    }
    // Always re-throw so individual catch blocks can handle the error
    return Promise.reject(error);
  }
);


export default api;
