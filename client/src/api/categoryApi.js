import api from './axiosInstance';

/**
 * GET /api/categories
 * Returns categories with targetDepartment populated ({_id, name}).
 * Used by Employee Submit Complaint form for SRS-32 smart routing.
 */
export const getCategories = () => api.get('/categories');
