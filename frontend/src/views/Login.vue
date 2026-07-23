<script setup lang="ts">
import {computed,onMounted,reactive,ref} from 'vue';import {useRoute,useRouter} from 'vue-router';import {ElMessage} from 'element-plus';import {api} from '../api';import {useAuthStore} from '../stores/auth';
const form=reactive({phone:'13800000000',password:'Admin123!'}),loading=ref(false),auth=useAuthStore(),route=useRoute(),router=useRouter(),brand=ref<any>({name:'EduFlow',logo:''}),brandLogoBroken=ref(false);
const brandInitial=computed(()=>String(brand.value.name||'E').slice(0,1).toUpperCase())
onMounted(async()=>{const organizationId=Number(route.query.org);if(!Number.isInteger(organizationId)||organizationId<=0)return;try{brand.value=await api.get(`/organizations/brand/${organizationId}`)}catch{ElMessage.warning('机构品牌信息不可用，已显示平台默认标识')}})
async function submit(){
  if(!form.phone.trim())return ElMessage.warning('请输入登录手机号');
  if(!form.password)return ElMessage.warning('请输入登录密码');
  loading.value=true;
  try{
    await auth.login(form);
    router.push(auth.user?.role==='PLATFORM_ADMIN'?'/platform-organizations':'/dashboard')
  }catch(e:any){
    const status=e.response?.status;
    const serverMessage=e.response?.data?.message;
    if(status===401)ElMessage.error(serverMessage||'账号或密码错误，请重新输入');
    else if(!e.response)ElMessage.error('无法连接服务器，请检查网络后重试');
    else ElMessage.error(serverMessage||'登录失败，请稍后重试')
  }finally{loading.value=false}
}
</script>
<template><div class="login"><section class="login-art"><div class="brand"><div class="brand-mark"><img v-if="brand.logo&&!brandLogoBroken" :src="brand.logo" alt="机构 Logo" @error="brandLogoBroken=true"><span v-else>{{brandInitial}}</span></div><span class="brand-copy"><span>{{brand.name}}</span><small>{{brand.id?'INSTITUTION OPS':'ENGLISH OPS'}}</small></span></div><h1>让招生有节奏，<br>让成长被看见</h1><p>专为英语培训机构打造的数字化运营工作台，从获客、试听、转化到教学反馈，团队协作始终清晰有序。</p><div class="login-proof"><div><b>招生一体化</b><span>活动、线索、试听闭环</span></div><div><b>教学可追踪</b><span>测评、档案、报告沉淀</span></div><div><b>多机构隔离</b><span>数据安全独立管理</span></div></div></section><section class="login-panel"><el-form class="login-box" @submit.prevent="submit"><span class="login-eyebrow">{{brand.id?'INSTITUTION WORKSPACE':'EDUFLOW WORKSPACE'}}</span><h2>欢迎回来</h2><p>登录{{brand.id?brand.name:'英语机构数字化运营平台'}}</p><el-form-item label="手机号"><el-input v-model="form.phone" size="large" maxlength="11" inputmode="numeric" placeholder="请输入登录手机号" autocomplete="username"/></el-form-item><el-form-item label="密码"><el-input v-model="form.password" size="large" type="password" show-password placeholder="请输入登录密码" autocomplete="current-password" @keyup.enter="submit"/></el-form-item><el-button type="primary" size="large" style="width:100%" :loading="loading" @click="submit">进入工作台</el-button></el-form></section></div></template>
