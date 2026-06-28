import api from './axiosInstance';

// ── Departments (dynamic CRUD) ──────────────────────────────────────────────
export const getDepartments   = ()           => api.get('/departments');
export const addDepartment    = (name)       => api.post('/departments', { name });
export const updateDepartment = (id, name)   => api.patch(`/departments/${id}`, { name });
export const deleteDepartment = (id)         => api.delete(`/departments/${id}`);

// ── Department Categories (SRS-32 Smart Routing) ────────────────────────────
export const addCategory    = (deptId, name, icon) =>
  api.post(`/departments/${deptId}/categories`, { name, icon });
export const removeCategory = (deptId, catId) =>
  api.delete(`/departments/${deptId}/categories/${catId}`);

// ── Profile & Security ──────────────────────────────────────────────────────
export const getMyProfile   = ()     => api.get('/users/me');
export const updateMyProfile= (data) => api.patch('/users/me', data);
export const changePassword = (data) => api.patch('/auth/change-password', data);
