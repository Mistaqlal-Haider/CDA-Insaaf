import api from './axiosInstance';

// ── Complaints (SRS-28 to SRS-70) ────────────────────────────────────────────
export const submitComplaint    = (data)          => api.post('/complaints', data, { headers: { 'Content-Type': 'multipart/form-data' } });
export const getComplaints      = (params = {})   => api.get('/complaints', { params });
export const getComplaint       = (id)            => api.get(`/complaints/${id}`);
export const updateStatus       = (id, data)      => api.patch(`/complaints/${id}/status`, data);
export const transferComplaint  = (id, data)      => api.patch(`/complaints/${id}/transfer`, data);
export const addComment         = (id, comment)   => api.post(`/complaints/${id}/comments`, { comment });
export const submitFeedback     = (id, data)      => api.post(`/complaints/${id}/feedback`, data);
export const revealIdentity     = (id, data)      => api.post(`/complaints/${id}/reveal-identity`, data);
export const escalateComplaint  = (id, data = {}) => api.post(`/complaints/${id}/escalate`, data);
