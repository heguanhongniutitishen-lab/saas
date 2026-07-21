<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { api } from '../api'
import { ElMessage, ElMessageBox } from 'element-plus'

const rows=ref<any[]>([]),loading=ref(false),visible=ref(false),editing=ref<any>()
const form=reactive<any>({title:'',cover:'',introduction:'',advantages:'',teacherIntro:'',campusInfo:'',contactPhone:'',status:'DRAFT'})
async function load(){loading.value=true;try{rows.value=await api.get('/activities') as any[]}finally{loading.value=false}}
function open(row?:any){editing.value=row;Object.assign(form,{title:'',cover:'',introduction:'',advantages:'',teacherIntro:'',campusInfo:'',contactPhone:'',status:'DRAFT'},row||{});visible.value=true}
async function save(){if(!form.title)return ElMessage.warning('请填写活动标题');if(editing.value)await api.patch(`/activities/${editing.value.id}`,form);else await api.post('/activities',form);ElMessage.success('活动已保存');visible.value=false;load()}
function link(row:any){return `${location.origin}/activity/${row.publicSlug}`}
async function copy(row:any){await navigator.clipboard.writeText(link(row));ElMessage.success('活动链接已复制')}
function preview(row:any){window.open(link(row),'_blank')}
async function uploadCover(option:any){const body=new FormData();body.append('file',option.file);const result:any=await api.post('/uploads/images',body);form.cover=result.url;ElMessage.success('封面上传成功')}
async function remove(row:any){await ElMessageBox.confirm('删除后公开链接将失效，确定删除？','删除活动');await api.delete(`/activities/${row.id}`);load()}
onMounted(load)
</script>
<template><div class="page-head"><div><h1>招生活动</h1><p>创建手机招生页，家长提交后自动进入客户 CRM</p></div><el-button type="primary" @click="open()">创建活动</el-button></div>
<div class="panel"><el-table :data="rows" v-loading="loading"><el-table-column prop="title" label="活动标题" min-width="230"/><el-table-column label="状态" width="100"><template #default="s"><el-tag :type="s.row.status==='PUBLISHED'?'success':'info'">{{s.row.status==='PUBLISHED'?'已发布':'草稿'}}</el-tag></template></el-table-column><el-table-column prop="contactPhone" label="联系电话" width="150"/><el-table-column prop="createdAt" label="创建时间" width="190"/><el-table-column label="操作" width="260" fixed="right"><template #default="s"><el-button link type="primary" @click="open(s.row)">编辑</el-button><el-button link type="success" :disabled="s.row.status!=='PUBLISHED'" @click="copy(s.row)">复制链接</el-button><el-button link :disabled="s.row.status!=='PUBLISHED'" @click="preview(s.row)">预览</el-button><el-button link type="danger" @click="remove(s.row)">删除</el-button></template></el-table-column></el-table></div>
<el-dialog v-model="visible" :title="editing?'编辑招生活动':'创建招生活动'" width="min(680px,94vw)"><el-form label-position="top"><el-form-item label="活动标题"><el-input v-model="form.title"/></el-form-item><el-form-item label="活动介绍"><el-input v-model="form.introduction" type="textarea" :rows="3"/></el-form-item><el-form-item label="课程优势（使用 · 分隔）"><el-input v-model="form.advantages" type="textarea" :rows="3"/></el-form-item><el-form-item label="教师介绍"><el-input v-model="form.teacherIntro" type="textarea" :rows="3"/></el-form-item><div class="form-grid"><el-form-item label="联系电话"><el-input v-model="form.contactPhone"/></el-form-item><el-form-item label="发布状态"><el-select v-model="form.status" style="width:100%"><el-option label="草稿" value="DRAFT"/><el-option label="立即发布" value="PUBLISHED"/></el-select></el-form-item></div><el-form-item label="校区信息"><el-input v-model="form.campusInfo"/></el-form-item><el-form-item label="活动封面"><el-upload :show-file-list="false" accept="image/jpeg,image/png,image/webp,image/gif" :http-request="uploadCover"><el-button>上传图片</el-button></el-upload><el-input v-model="form.cover" style="margin-top:8px" placeholder="上传后自动生成地址，也可填写外部图片地址"/></el-form-item></el-form><template #footer><el-button @click="visible=false">取消</el-button><el-button type="primary" @click="save">保存活动</el-button></template></el-dialog></template>
