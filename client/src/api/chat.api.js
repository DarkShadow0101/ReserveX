import apiClient from './client';

export const chatApi = {
  sendMessage: async (payload) => {
    const res = await apiClient.post('/chat', payload);
    return res.data;
  }
};
