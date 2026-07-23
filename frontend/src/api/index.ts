import axios from 'axios';
export const api=axios.create({baseURL:import.meta.env.VITE_API_BASE_URL||'/api/v1',timeout:15000});
api.interceptors.request.use(c=>{const t=localStorage.getItem('token');if(t)c.headers.Authorization=`Bearer ${t}`;return c});
api.interceptors.response.use(r=>r.data,e=>{
  if(e.response?.status===401){
    const hadToken=Boolean(localStorage.getItem('token'));
    localStorage.removeItem('token');
    // 登录接口返回 401 时交给登录页显示错误，不要刷新页面清掉提示。
    if(hadToken&&location.pathname!=='/login')location.href='/login';
  }
  return Promise.reject(e)
});
