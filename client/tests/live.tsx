// Test-only transport: every request, including auth, goes to the disposable local API.
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import axios, { AxiosHeaders, type AxiosAdapter } from 'axios';
import App from '../src/App';
import { store } from '../src/stores/store';
import apiClient from '../src/services/api';
import '../src/index.css';

async function start() {
  const localApi = 'http://127.0.0.1:5017';
  const response = await fetch(`${localApi}/test/session`);
  if (!response.ok) throw new Error('Local preview session is unavailable.');
  const { token, user } = await response.json();
  const fetchAdapter = axios.getAdapter('fetch');
  const adapter: AxiosAdapter = config => {
    const url = new URL(config.url || '/', 'http://fixture.invalid');
    const headers = AxiosHeaders.from(config.headers);
    headers.set('Authorization', `Bearer ${token}`);
    return fetchAdapter({ ...config, baseURL: undefined, url: `${localApi}${url.pathname}${url.search}`, headers });
  };
  apiClient.defaults.adapter = adapter; axios.defaults.adapter = adapter;
  store.dispatch({ type: 'auth/getMe/fulfilled', payload: user });
  const page = new URLSearchParams(location.search).get('page') || '/recipes';
  createRoot(document.getElementById('root')!).render(<Provider store={store}><MemoryRouter initialEntries={[page]}><App /></MemoryRouter></Provider>);
}
start().catch(() => {
  document.getElementById('root')!.textContent = 'Start the disposable API with npm run preview:integration --prefix server, then reload this page. No production database is used.';
});
