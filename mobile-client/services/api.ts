
import { ChatResponse, Article, User, Notification, SinglePage, AuthResponse } from '../types';

export const api = {
  async sendMessage(text: string, conversationId?: string, opts?: { resumeAi?: boolean }): Promise<ChatResponse> {
    const isCreation = /写|创作|生成|文章|报告|总结|summary|write|create|article|post/i.test(text);
    const controller = new AbortController();
    const timeoutMs = isCreation ? 40000 : 15000;
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    const payload = {
      text,
      conversationId,
      scene: isCreation ? 'article_generation' : undefined,
      context: { page: '/mobile/chat', platform: 'mobile', resumeAi: opts?.resumeAi || undefined }
    };
    const attempt = async () => {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...this.getAuthHeaders() },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      if (!response.ok) {
        let errorMessage = `API Error: ${response.status}`;
        try {
          const errorData = await response.json();
          if (errorData.details) errorMessage = errorData.details;
          else if (errorData.error) errorMessage = errorData.error;
        } catch (e) {}
        throw new Error(errorMessage);
      }
      return await response.json();
    };
    try {
      const start = performance.now();
      const res = await attempt();
      const dur = performance.now() - start;
      console.log(`[API] /api/chat responded in ${Math.round(dur)}ms`);
      clearTimeout(timeoutId);
      return res;
    } catch (err) {
      if (!isCreation) {
        await new Promise(r => setTimeout(r, 200));
        try {
          const res2 = await attempt();
          clearTimeout(timeoutId);
          return res2;
        } catch (err2) {
          clearTimeout(timeoutId);
          console.error('Chat API Error:', err2);
          throw err2;
        }
      } else {
        clearTimeout(timeoutId);
        console.error('Chat API Error:', err);
        throw err;
      }
    }
  },

  async getSettings(): Promise<any> {
    try {
      const response = await fetch('/api/settings');
      if (!response.ok) return null;
      return await response.json();
    } catch (error) {
      console.error('Settings API Error:', error);
      return null;
    }
  },

  async getContent(): Promise<any> {
    try {
      const response = await fetch('/api/content');
      if (!response.ok) return null;
      return await response.json();
    } catch (error) {
      console.error('Content API Error:', error);
      return null;
    }
  },

  token: null as string | null,

  setToken(token: string) {
    this.token = token;
    if (typeof window !== 'undefined') {
        localStorage.setItem('app_token', token);
    }
  },

  getToken() {
    if (!this.token && typeof window !== 'undefined') {
      this.token = localStorage.getItem('app_token');
    }
    return this.token;
  },

  getAuthHeaders(): Record<string, string> {
    const token = this.getToken();
    return token ? { 'Authorization': `Bearer ${token}` } : {};
  },

  async appLogin(username: string, password: string): Promise<AuthResponse | null> {
    try {
      const response = await fetch('/api/app/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      if (response.ok) {
        const data = await response.json();
        this.setToken(data.token);
        return data;
      }
      return null;
    } catch (e) {
      return null;
    }
  },

  async appLogout() {
    this.token = null;
    localStorage.removeItem('app_token');
    return true;
  },

  async getMe(): Promise<AuthResponse | null> {
    try {
      const response = await fetch('/api/app/user/me', {
        headers: this.getAuthHeaders()
      });
      if (response.ok) return await response.json();
      return null;
    } catch (e) {
      return null;
    }
  },

  async getHistory(): Promise<Article[]> {
    try {
      const response = await fetch('/api/app/user/history', {
        headers: this.getAuthHeaders()
      });
      if (response.ok) return await response.json();
      return [];
    } catch (e) { return []; }
  },

  async addToHistory(articleId: string | number, title: string, type = 'article') {
    try {
      await fetch('/api/app/user/history', {
        method: 'POST',
        headers: { ...this.getAuthHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ articleId, title, type })
      });
    } catch (e) {}
  },

  async getFavorites(): Promise<Article[]> {
    try {
      const response = await fetch('/api/app/user/favorites', {
        headers: this.getAuthHeaders()
      });
      if (response.ok) return await response.json();
      return [];
    } catch (e) { return []; }
  },

  async toggleFavorite(articleId: string | number, title: string, cover?: string, type = 'article') {
    try {
      const response = await fetch('/api/app/user/favorites', {
        method: 'POST',
        headers: { ...this.getAuthHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ articleId, title, cover, type })
      });
      if (response.ok) return await response.json();
      return { isFavorite: false };
    } catch (e) { return { isFavorite: false }; }
  },

  async getNotifications(): Promise<Notification[]> {
    try {
      const response = await fetch('/api/app/user/notifications', {
        headers: this.getAuthHeaders()
      });
      if (response.ok) return await response.json();
      return [];
    } catch (e) { return []; }
  },

  async markNotificationRead(id?: string | number, markAll = false) {
    try {
      await fetch('/api/app/user/notifications', {
        method: 'POST',
        headers: { ...this.getAuthHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, markAll })
      });
    } catch (e) {}
  },

  async createPost(title: string, content: string, categoryId?: string, coverImage?: string) {
    try {
      const response = await fetch('/api/app/user/posts', {
        method: 'POST',
        headers: { ...this.getAuthHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content, categoryId, coverImage })
      });
      
      const data = await response.json();
      if (response.ok) return data;
      throw new Error(data.error || '发布失败');
    } catch (e: any) { 
      console.error('Create Post Error:', e);
      throw e; 
    }
  },

  async getUserPosts(): Promise<Article[]> {
    try {
      const response = await fetch('/api/app/user/posts', {
        headers: this.getAuthHeaders()
      });
      if (response.ok) return await response.json();
      return [];
    } catch (e) {
      console.error('Get User Posts Error:', e);
      return [];
    }
  },

  async getAdminPosts(): Promise<Article[]> {
    try {
      const response = await fetch('/api/admin/posts?limit=100', {
        headers: this.getAuthHeaders()
      });
      if (response.ok) {
        const data = await response.json();
        return data.posts || [];
      }
      return [];
    } catch (e) {
      console.error('Get Admin Posts Error:', e);
      return [];
    }
  },

  async getUsers(page = 1, limit = 20, search = ''): Promise<{ users: User[], total: number }> {
    try {
      let url = `/api/admin/users?page=${page}&limit=${limit}`;
      if (search) url += `&search=${encodeURIComponent(search)}`;
      
      const response = await fetch(url, { headers: this.getAuthHeaders() });
      
      if (response.ok) return await response.json();
      return { users: [], total: 0 };
    } catch (e) {
      console.error('Get Users Error:', e);
      return { users: [], total: 0 };
    }
  },

  async adminUpdateUser(id: string | number, data: Partial<User>) {
    try {
      const response = await fetch(`/api/admin/users/${id}`, {
        method: 'PUT',
        headers: { ...this.getAuthHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (response.ok) return await response.json();
      return null;
    } catch (e) {
      console.error('Admin Update User Error:', e);
      return null;
    }
  },

  async adminDeleteUser(id: string | number) {
    try {
      const response = await fetch(`/api/admin/users/${id}`, {
        method: 'DELETE',
        headers: this.getAuthHeaders()
      });
      return response.ok;
    } catch (e) {
      console.error('Admin Delete User Error:', e);
      return false;
    }
  },

  async updatePost(id: number | string, data: Partial<Article>) {
    try {
      const response = await fetch(`/api/app/user/posts/${id}`, {
        method: 'PUT',
        headers: { ...this.getAuthHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (response.ok) return await response.json();
      return null;
    } catch (e) {
      console.error('Update Post Error:', e);
      return null;
    }
  },

  async deletePost(id: number | string) {
    try {
      const response = await fetch(`/api/app/user/posts/${id}`, {
        method: 'DELETE',
        headers: this.getAuthHeaders()
      });
      return response.ok;
    } catch (e) {
      console.error('Delete Post Error:', e);
      return false;
    }
  },

  async uploadFile(file: File) {
    try {
      const formData = new FormData();
      formData.append('file', file);
      const response = await fetch('/api/upload', {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: formData
      });
      if (response.ok) {
          const data = await response.json();
          return data.url;
      }
      const errorText = await response.text();
      console.error('[API] Upload failed:', response.status, errorText);
      return null;
    } catch (e) { 
      console.error('[API] Upload network error:', e);
      return null; 
    }
  },

  async updateProfile(data: { nickname?: string; avatar?: string; email?: string }) {
    try {
      const response = await fetch('/api/app/user/me', {
        method: 'PUT',
        headers: { ...this.getAuthHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (response.ok) return await response.json();
      return null;
    } catch (e) { return null; }
  },

  async login(username: string, password: string): Promise<boolean> {
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      return response.ok;
    } catch (error) {
      console.error('Login Error:', error);
      return false;
    }
  },

  async logout(): Promise<boolean> {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      return true;
    } catch (error) {
      console.error('Logout Error:', error);
      return false;
    }
  },

  async checkAuth(): Promise<AuthResponse | null> {
    return this.getMe();
  },

  async tts(text: string): Promise<ArrayBuffer | null> {
    try {
      const response = await fetch('/api/doubao/voice/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });

      if (!response.ok) {
        console.error('TTS API Error:', response.status);
        return null;
      }
      return await response.arrayBuffer();
    } catch (error) {
      console.error('TTS Network Error:', error);
      return null;
    }
  },

  async getHotArticles(page = 1, limit = 20, tag?: string, categoryId?: string, search?: string, signal?: AbortSignal): Promise<Article[]> {
    try {
      let url = `/api/hot-articles?page=${page}&limit=${limit}`;
      if (tag) url += `&tag=${encodeURIComponent(tag)}`;
      if (categoryId && categoryId !== 'hot') url += `&categoryId=${encodeURIComponent(categoryId)}`;
      if (search) url += `&search=${encodeURIComponent(search)}`;
      
      const response = await fetch(url, { signal });
      if (!response.ok) {
        console.error(`[API] Hot Articles Error: ${response.status}`);
        return [];
      }
      const data = await response.json();
      return Array.isArray(data) ? data : [];
    } catch (error: any) {
      if (error.name === 'AbortError') return [];
      console.error('Fetch Hot Articles Error:', error);
      return [];
    }
  },

  async getUpdates(page = 1, limit = 20, tag?: string, search?: string, signal?: AbortSignal): Promise<Article[]> {
    try {
      let url = `/api/updates?page=${page}&limit=${limit}`;
      if (tag) url += `&tag=${encodeURIComponent(tag)}`;
      if (search) url += `&search=${encodeURIComponent(search)}`;
      
      const response = await fetch(url, { signal });
      if (!response.ok) {
        console.error(`[API] Updates Error: ${response.status}`);
        return [];
      }
      const data = await response.json();
      return Array.isArray(data) ? data : [];
    } catch (error: any) {
      if (error.name === 'AbortError') return [];
      console.error('Fetch Updates Error:', error);
      return [];
    }
  },

  async getThoughts(page = 1, limit = 20, tag?: string, search?: string, signal?: AbortSignal): Promise<Article[]> {
    try {
      let url = `/api/thoughts?page=${page}&limit=${limit}`;
      if (tag) url += `&tag=${encodeURIComponent(tag)}`;
      if (search) url += `&search=${encodeURIComponent(search)}`;
      
      const response = await fetch(url, { signal });
      if (!response.ok) {
        console.error(`[API] Thoughts Error: ${response.status}`);
        return [];
      }
      const data = await response.json();
      return Array.isArray(data) ? data : [];
    } catch (error: any) {
      if (error.name === 'AbortError') return [];
      console.error('Fetch Thoughts Error:', error);
      return [];
    }
  },

  async getSinglePage(slug: string): Promise<SinglePage | null> {
    try {
      const response = await fetch(`/api/single-pages/${slug}`);
      if (!response.ok) {
        console.error(`[API] Single Page ${slug} Error: ${response.status}`);
        return null;
      }
      return await response.json();
    } catch (error) {
      console.error(`Fetch Single Page ${slug} Error:`, error);
      return null;
    }
  },

  async getHotTags(): Promise<string[]> {
    try {
      const response = await fetch('/api/tags/hot');
      if (!response.ok) return [];
      const data = await response.json();
      return Array.isArray(data) ? data : [];
    } catch (error) {
      console.error('Fetch Hot Tags Error:', error);
      return [];
    }
  }
};
