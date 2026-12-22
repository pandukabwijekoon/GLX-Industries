import axios from 'axios';
import { getApiUrl } from './config';

const api = axios.create({
    baseURL: getApiUrl(),
    headers: {
        'Content-Type': 'application/json',
    },
});

// Attach JWT token and global date filter to every request
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        // Apply global date filter if enabled
        const dateFilterEnabled = localStorage.getItem('dateFilterEnabled') === 'true';
        if (dateFilterEnabled && config.method === 'get') {
            const filterMonth = localStorage.getItem('filterMonth');
            const filterYear = localStorage.getItem('filterYear');

            if (filterMonth && filterYear && filterMonth !== 'ALL') {
                const year = parseInt(filterYear);
                const month = parseInt(filterMonth); // 1-indexed (Jan = 1)

                // Calculate start and end dates in UTC
                const startDate = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0)).toISOString();
                const endDate = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999)).toISOString();

                // Paths that support date-range filtering
                const filterablePaths = [
                    '/sales-orders', '/purchase-orders', '/invoices', '/bills', 
                    '/payments', '/petty-cash', '/production-batches', '/grns', 
                    '/farm-harvests', '/damages', '/repairs', '/crm/inquiries', 
                    '/crm/quotations', '/attendance', '/payroll', '/audit-logs'
                ];

                const isFilterable = filterablePaths.some(path => config.url.includes(path));

                if (isFilterable) {
                    config.params = config.params || {};
                    // Only apply global filter if the specific request hasn't set custom date parameters
                    if (!config.params.startDate) config.params.startDate = startDate;
                    if (!config.params.endDate) config.params.endDate = endDate;
                }
            }
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Text for a 403. The ERP backend always answers with a JSON message. A 403 without
// one comes from the hosting in front of it (firewall, bot check), not from user roles.
const getForbiddenMessage = (response) => {
    const { data, headers } = response;
    if (typeof data?.message === 'string' && data.message) return data.message;

    // File downloads arrive as a Blob, so the backend's JSON message is not readable here
    if (typeof Blob !== 'undefined' && data instanceof Blob && data.type.includes('application/json')) {
        return 'You do not have permission to perform this action.';
    }

    const mitigation = headers?.['x-vercel-mitigated'];
    if (mitigation === 'challenge') {
        return 'The hosting security check blocked the ERP (403 challenge). Refresh the page (F5) to continue.';
    }
    return `The hosting server blocked the ERP's request (403${mitigation ? ` ${mitigation}` : ''}). This is not a user permission problem.`;
};

// Pages such as the invoice form also load staff names for optional dropdowns. A role
// without access to those lists can still use the page, so it gets no popup for them.
const isOptionalListRefusal = (error) => {
    const { method, url } = error.config || {};
    return method === 'get'
        && /^\/(hr\/employees|users)(\?|$)/.test(String(url || ''))
        && Boolean(error.response?.data?.message);
};

// Handle API error responses globally
api.interceptors.response.use(
    (response) => response,
    (error) => {
        const status = error.response?.status;
        const message = error.response?.data?.message || error.message || 'An unexpected error occurred';

        // Customer-facing public pages (no login needed).
        // A 401 here must never clear the session or send the visitor to /login.
        const path = window.location.pathname || '';
        const isPublicPage = path.startsWith('/public/') || path.startsWith('/payslip/share/');
        const isPublicApi = String(error.config?.url || '').includes('/public/');

        if (status === 401 && (isPublicPage || isPublicApi)) {
            return Promise.reject(error);
        }

        if (status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            localStorage.removeItem('auth-storage'); // Reset Zustand persisted auth state
            if (window.location.pathname !== '/login') {
                window.location.href = '/login';
            }
        } else if (status === 403 && !isOptionalListRefusal(error)) {
            import('react-hot-toast').then(({ default: toast }) => {
                // Same id = one popup, even when many requests are refused together
                const text = getForbiddenMessage(error.response);
                toast.error(text, { id: `api-403-${text}` });
            }).catch(() => {});
        } else if (status >= 500) {
            import('react-hot-toast').then(({ default: toast }) => {
                toast.error(message || 'Server error. Please try again or contact support.');
            }).catch(() => {});
        }
        return Promise.reject(error);
    }
);

export default api;