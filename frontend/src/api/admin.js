import api from './client';
export const adminGet = async (path, params = {}) => (await api.get(`/admin/${path}`, { params })).data;
export const adminAction = async (path, body = {}, method = 'post') => (await api[method](`/admin/${path}`, body)).data;
export async function downloadFile(path, filename, view = false) {
  // Reserve the window during the user gesture, before awaiting the authenticated request.
  const preview = view ? window.open('about:blank', '_blank') : null;
  if (view && !preview) throw new Error('Preview was blocked. Allow popups or use Download.');
  if (preview) { preview.opener = null; preview.document.title = 'Loading document'; }
  let url;
  try {
    const { data } = await api.get(path, { responseType: 'blob' });
    if (view && !['application/pdf', 'image/jpeg', 'image/png'].includes(data.type.split(';')[0])) {
      throw new Error('Preview is not supported for this file. Use Download.');
    }
    if (preview?.closed) return;
    url = URL.createObjectURL(data);
    if (preview) {
      preview.location.replace(url);
      const cleanup = () => { URL.revokeObjectURL(url); clearInterval(timer); window.removeEventListener('pagehide', cleanup); };
      const timer = setInterval(() => { if (preview.closed) cleanup(); }, 1000);
      window.addEventListener('pagehide', cleanup, { once: true });
    } else {
      const a = document.createElement('a');
      a.href = url; a.download = filename || 'document';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
  } catch (error) {
    preview?.close();
    if (url) URL.revokeObjectURL(url);
    if (error.response?.data instanceof Blob) {
      try { error.response.data = JSON.parse(await error.response.data.text()); } catch { /* Preserve HTTP status. */ }
    }
    const status = error.response?.status;
    const message = status === 401 ? 'Your session expired. Please sign in again.'
      : status === 403 ? 'You do not have permission to access this document.'
      : error.response?.data?.message || (status === 404 ? 'The document is unavailable. Ask the doctor to upload it again.' : null);
    if (message) error.message = message;
    throw error;
  }
}
