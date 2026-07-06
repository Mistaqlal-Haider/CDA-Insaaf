import api from './axiosInstance';

// ── Admin: Registration Management (SRS-6 to SRS-9) ─────────────────────────
export const getPendingRegistrations = ()                         => api.get('/admin/registrations');
export const approveRegistration     = (userId, role)            => api.patch(`/admin/registrations/${userId}/approve`, { role });
export const disapproveRegistration  = (userId)                  => api.patch(`/admin/registrations/${userId}/disapprove`);

// ── Admin: User Management (SRS-24 to SRS-27) ────────────────────────────────
export const getAllUsers        = (params = {})             => api.get('/admin/users', { params });
export const getDepartmentHeads= (params = {})             => api.get('/admin/department-heads', { params });
export const updateUserStatus  = (userId, accountStatus)   => api.patch(`/admin/users/${userId}/status`, { accountStatus });
export const updateUserRole    = (userId, role)            => api.patch(`/admin/users/${userId}/role`, { role });
export const changeDepartment  = (userId, department)      => api.patch(`/admin/users/${userId}/department`, { department });
export const updateUserIdentity= (userId, data)            => api.patch(`/admin/users/${userId}/identity`, data);


// ── Complaints (SRS-33, SRS-39) ───────────────────────────────────────────────
export const getAllComplaints  = (params = {})              => api.get('/complaints', { params });

// ── Reports (SRS-72 to SRS-77) ────────────────────────────────────────────────
export const getMonthlyReport             = (params = {})  => api.get('/reports/monthly', { params });
export const getDepartmentPerformance     = ()             => api.get('/reports/department-performance');
