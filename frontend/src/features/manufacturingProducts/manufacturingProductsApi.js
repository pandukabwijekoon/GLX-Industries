import api from '../../api/axios';

export const manufacturingProductsApi = {
    listByDate: async ({ date, search } = {}) => {
        const params = {};
        if (date) params.date = date;
        if (search) params.search = search;
        const { data } = await api.get('/manufacturing-products', { params });
        return data;
    },

    addItem: async (payload) => {
        const { data } = await api.post('/manufacturing-products/items', payload);
        return data;
    },

    saveRecords: async ({ date, items }) => {
        const { data } = await api.post('/manufacturing-products/save', { date, items });
        return data;
    },

    deleteRecord: async (id) => {
        const { data } = await api.delete(`/manufacturing-products/${id}`);
        return data;
    },
};
