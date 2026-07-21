import axios from 'axios';
export const api=axios.create({baseURL:import.meta.env.VITE_API_BASE_URL||'/api/v1',timeout:15000});
api.interceptors.request.use(c=>{const t=localStorage.getItem('token');if(t)c.headers.Authorization=`Bearer ${t}`;return c});
api.interceptors.response.use(r=>r.data,e=>{if(e.response?.status===401){localStorage.removeItem('token');if(!location.pathname.startsWith('/public'))location.href='/login'}return Promise.reject(e)});
