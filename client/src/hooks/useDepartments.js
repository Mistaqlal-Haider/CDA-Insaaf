import { useState, useEffect } from 'react';
import { getDepartments } from '../api/settingsApi';

/**
 * useDepartments — fetches active departments (with embedded categories) from
 * GET /api/departments.
 *
 * Returns:
 *   departments    — string[]                 e.g. ["Finance", "HR", …]
 *   objects        — Department[]             full objects incl. categories[]
 *   allCategories  — FlatCategory[]           flattened across ALL departments:
 *                    { _id, name, icon, deptId, deptName }
 *   loading        — boolean
 *   error          — string | null
 *   refetch()      — bust cache and refetch
 *
 * allCategories is what SubmitComplaint uses for the "Nature of Grievance"
 * dropdown; each item carries deptId so routing is invisible to the employee.
 */

const capitalize = (str) =>
  str.split(/[\s&-]+/).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');

// Module-level cache shared across all hook instances
let _cache    = null;   // { depts: string[], objects: Dept[], allCats: FlatCat[] }
let _promise  = null;

/** Call after any CRUD on departments or their categories */
export const invalidateCache = () => { _cache = null; _promise = null; };

function buildCache(rawDepts) {
  const objects = rawDepts.map(d => ({
    ...d,
    name: capitalize(d.name),
  }));
  const depts = objects.map(o => o.name);
  const allCategories = objects.flatMap(dept =>
    (dept.categories || []).map(cat => ({
      _id:      cat._id,
      name:     cat.name,
      icon:     cat.icon || '📋',
      deptId:   dept._id,
      deptName: dept.name,
    }))
  );
  return { depts, objects, allCategories };
}

export default function useDepartments() {
  const init = _cache ? _cache : { depts: [], objects: [], allCategories: [] };

  const [departments,   setDepartments]   = useState(init.depts);
  const [objects,       setObjects]       = useState(init.objects);
  const [allCategories, setAllCategories] = useState(init.allCategories);
  const [loading,       setLoading]       = useState(!_cache);
  const [error,         setError]         = useState(null);

  const fetchDepts = async (force = false) => {
    if (_cache && !force) {
      setDepartments(_cache.depts);
      setObjects(_cache.objects);
      setAllCategories(_cache.allCategories);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (!_promise || force) _promise = getDepartments();
      const res = await _promise;
      const raw = res.data.data.departments || [];
      _cache = buildCache(raw);
      setDepartments(_cache.depts);
      setObjects(_cache.objects);
      setAllCategories(_cache.allCategories);
    } catch {
      setError('Failed to load departments');
    } finally {
      setLoading(false);
      _promise = null;
    }
  };

  useEffect(() => { fetchDepts(); }, []); // eslint-disable-line

  return {
    departments,      // string[]     — for simple name dropdowns
    objects,          // Dept[]       — for SystemSettings CRUD table
    allCategories,    // FlatCat[]    — for SubmitComplaint category dropdown
    loading,
    error,
    refetch: () => fetchDepts(true),
  };
}
