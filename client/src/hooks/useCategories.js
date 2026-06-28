import { useState, useEffect } from 'react';
import { getCategories } from '../api/categoryApi';

/**
 * useCategories — fetches active grievance categories from /api/categories.
 *
 * Each category object has:
 *   _id              — category ObjectId
 *   name             — e.g. 'Salary'
 *   label            — e.g. 'Salary & Pay Dispute'
 *   icon             — emoji
 *   targetDepartment — { _id: <deptId>, name: 'Finance' }
 *
 * Returns { categories, loading, error, refetch }
 */

let _cache   = null;
let _promise = null;

export const invalidateCategoryCache = () => { _cache = null; _promise = null; };

export default function useCategories() {
  const [categories, setCategories] = useState(_cache || []);
  const [loading, setLoading]       = useState(!_cache);
  const [error, setError]           = useState(null);

  const fetchCategories = async (force = false) => {
    if (_cache && !force) { setCategories(_cache); setLoading(false); return; }
    setLoading(true);
    setError(null);
    try {
      if (!_promise || force) _promise = getCategories();
      const res = await _promise;
      const cats = res.data.data.categories || [];
      _cache = cats;
      setCategories(cats);
    } catch {
      setError('Failed to load categories');
    } finally {
      setLoading(false);
      _promise = null;
    }
  };

  useEffect(() => { fetchCategories(); }, []); // eslint-disable-line

  return { categories, loading, error, refetch: () => fetchCategories(true) };
}
