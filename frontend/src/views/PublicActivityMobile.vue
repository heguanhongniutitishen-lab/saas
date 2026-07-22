<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { api } from '../api'

const route = useRoute()
const activity = ref<any>({})
const loading = ref(true)
const done = ref(false)
const submitting = ref(false)
const formAnchor = ref<HTMLElement>()
const form = ref({ parentName: '', phone: '', childName: '', childAge: undefined as number | undefined, englishLevel: '' })
const stageShort:any={PRIMARY:'小',JUNIOR:'初',SENIOR:'高'},stageLabel:any={PRIMARY:'小学英语',JUNIOR:'初中英语',SENIOR:'高中英语'}
const centerEntries=computed(()=>activity.value.assessmentCenter?[{key:'PRIMARY',stage:'PRIMARY_UPPER',title:'小学英语能力测评',description:'词汇、语法与阅读基础诊断'},{key:'JUNIOR',stage:'JUNIOR',title:'初中英语能力测评',description:'同步基础与中考能力诊断'},{key:'SENIOR',stage:'SENIOR',title:'高中英语能力测评',description:'核心语法与高考能力诊断'}]:[])

const advantages = computed(() => String(activity.value.advantages || '小班互动教学 · 系统拼读路径 · 阶段成长反馈')
  .split(/[·｜|、\n]/).map((item) => item.trim()).filter(Boolean).slice(0, 6))
const telHref = computed(() => `tel:${String(activity.value.contactPhone || '').replace(/[^\d+-]/g, '')}`)

onMounted(async () => {
  try { activity.value = await api.get(`/public/activities/${route.params.slug}`) }
  catch { ElMessage.error('活动暂时无法访问，请稍后重试') }
  finally { loading.value = false }
})

function goSignup() { formAnchor.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }

async function submit() {
  if (!form.value.parentName.trim() || !form.value.childName.trim()) return ElMessage.warning('请填写家长和学生姓名')
  if (!/^1\d{10}$/.test(form.value.phone)) return ElMessage.warning('请输入正确的11位手机号')
  if (!form.value.childAge) return ElMessage.warning('请选择学生年龄')
  submitting.value = true
  try {
    await api.post(`/public/activities/${route.params.slug}/leads`, form.value)
    done.value = true
    window.scrollTo({ top: 0, behavior: 'smooth' })
  } catch (error: any) { ElMessage.error(error.response?.data?.message || '提交失败，请稍后重试') }
  finally { submitting.value = false }
}
</script>

<template>
  <div class="activity-page">
    <div v-if="loading" class="loading"><b>E</b><span>活动加载中...</span></div>
    <main v-else class="phone-page">
      <section class="hero" :class="{ cover: activity.cover }" :style="activity.cover ? { backgroundImage: `linear-gradient(180deg,rgba(8,34,84,.14),rgba(7,34,89,.92)),url(${activity.cover})` } : {}">
        <i class="orb one"></i><i class="orb two"></i>
        <nav><div class="mini-brand"><b>E</b><span>启航英语<small>ENGLISH GROWTH</small></span></div><a v-if="activity.contactPhone" :href="telHref">电话咨询</a></nav>
        <div class="hero-copy">
          <em>限时开放 · 免费学情诊断</em>
          <h1>{{ activity.title }}</h1>
          <p>{{ activity.introduction }}</p>
          <button type="button" @click="goSignup">免费预约体验课 <span>→</span></button>
          <div class="hero-trust"><span>✓ 分层测评</span><span>✓ 专属方案</span><span>✓ 全程反馈</span></div>
        </div>
      </section>

      <section class="quick-facts">
        <div><i>01</i><strong>小学英语</strong><span>兴趣启蒙 · 夯实基础</span></div>
        <div><i>02</i><strong>初中英语</strong><span>同步培优 · 中考突破</span></div>
        <div><i>03</i><strong>高中英语</strong><span>能力提升 · 高考冲刺</span></div>
      </section>

      <section v-if="centerEntries.length||activity.assessments?.length" class="assessment-zone"><header><span>FREE LEVEL TEST</span><h2>选择对应学段，开始英语测评</h2><p>答题完成后自动进入专属测评报告，可直接预约试听</p></header><div v-if="centerEntries.length" class="assessment-list"><router-link v-for="item in centerEntries" :key="item.key" class="assessment-entry" :to="{path:`/english-assessment/${activity.assessmentCenter.activityCode}`,query:{stage:item.stage,from:route.params.slug}}"><div class="assessment-icon">{{stageShort[item.key]}}</div><div class="assessment-copy"><span>{{stageLabel[item.key]}}</span><h2>{{item.title}}</h2><p>{{item.description}} · 自动生成报告</p></div><i>→</i></router-link></div><div v-else class="assessment-list"><router-link v-for="item in activity.assessments" :key="item.publicSlug" class="assessment-entry" :to="`/assessment/${item.publicSlug}`"><div class="assessment-icon">{{stageShort[item.educationStage]}}</div><div class="assessment-copy"><span>{{stageLabel[item.educationStage]}}</span><h2>{{item.title}}</h2><p>{{item.durationMinutes}}分钟 · 自动生成测评报告</p></div><i>→</i></router-link></div></section>

      <section class="section pain">
        <header><span>ENGLISH LEARNING</span><h2>英语学习，是否遇到这些问题？</h2></header>
        <div class="pain-list">
          <div><i>01</i><span>单词记不牢，语法知识总是混淆</span></div>
          <div><i>02</i><span>阅读速度慢，完形和写作容易失分</span></div>
          <div><i>03</i><span>缺少系统方法，成绩提升遇到瓶颈</span></div>
        </div>
      </section>

      <section class="learning-path">
        <header class="center"><span>LEARNING PATH</span><h2>不只上一节课，更要找到提分路径</h2><p>先诊断、再规划、持续反馈，让每一步学习都有依据</p></header>
        <div class="path-line"><article><i>1</i><div><b>入学诊断</b><span>了解词汇、语法、阅读与表达基础</span></div></article><article><i>2</i><div><b>分层教学</b><span>匹配学段目标与个性化学习方案</span></div></article><article><i>3</i><div><b>阶段反馈</b><span>用测评和成长报告看见真实进步</span></div></article></div>
      </section>

      <section class="section highlights">
        <header class="center"><span>COURSE HIGHLIGHTS</span><h2>分学段教学，让进步看得见</h2><p>覆盖小学兴趣启蒙、初中同步培优与高中考点突破</p></header>
        <div class="advantage-grid">
          <article v-for="(item, index) in advantages" :key="item">
            <i>{{ ['Aa', 'Ph', 'Ab', '✓', '★', '↗'][index] }}</i>
            <strong>{{ item }}</strong>
            <p>{{ ['小学重兴趣，夯实词汇与语感', '初中同步学，突破语法和阅读', '高中抓考点，强化完形与写作', '阶段测评，学习成果更清晰', '专业教师，制定个性化方案', '查漏补缺，成绩稳步提升'][index] }}</p>
          </article>
        </div>
      </section>

      <section class="teacher-card">
        <label>专业师资</label><div class="avatar">T</div>
        <div><span>TEACHING TEAM</span><h2>懂学生，更懂升学英语</h2><p>{{ activity.teacherIntro || '专业英语教师团队，覆盖小学、初中、高中全学段教学与升学备考。' }}</p></div>
      </section>

      <section ref="formAnchor" class="signup">
        <div v-if="done" class="success">
          <i>✓</i><h2>预约成功</h2><p>课程顾问会尽快与您联系，请保持手机畅通。</p>
          <a v-if="activity.contactPhone" :href="telHref">有问题？立即联系机构</a>
        </div>
        <template v-else>
          <div class="signup-badge">FREE EXPERIENCE</div><header class="center"><h2>领取免费体验课</h2><p>提交后，课程顾问将在工作时间内联系您</p></header><div class="signup-benefits"><span>免费学情沟通</span><span>专属学习建议</span><span>无强制消费</span></div>
          <el-form label-position="top" @submit.prevent="submit">
            <el-form-item label="家长姓名"><el-input v-model="form.parentName" size="large" maxlength="20" placeholder="请输入家长姓名" autocomplete="name" /></el-form-item>
            <el-form-item label="手机号码"><el-input v-model="form.phone" size="large" maxlength="11" inputmode="numeric" placeholder="用于接收预约通知" autocomplete="tel" /></el-form-item>
            <div class="child-row">
              <el-form-item label="学生姓名"><el-input v-model="form.childName" size="large" maxlength="20" placeholder="学生姓名" /></el-form-item>
              <el-form-item label="学生年龄"><el-select v-model="form.childAge" size="large" placeholder="请选择"><el-option v-for="age in 13" :key="age + 5" :label="`${age + 5}岁`" :value="age + 5" /></el-select></el-form-item>
            </div>
            <el-form-item label="当前学习阶段（选填）"><el-select v-model="form.englishLevel" size="large" placeholder="请选择当前学习阶段"><el-option label="小学基础 / 同步提升" value="小学英语" /><el-option label="小升初衔接" value="小升初" /><el-option label="初中同步 / 培优" value="初中英语" /><el-option label="中考冲刺" value="中考英语" /><el-option label="高中同步 / 培优" value="高中英语" /><el-option label="高考冲刺" value="高考英语" /></el-select></el-form-item>
            <button class="submit" type="submit" :disabled="submitting">{{ submitting ? '正在提交...' : '确认预约免费体验课' }}</button>
            <p class="privacy">提交即表示同意机构使用以上信息与您联系，信息将严格保密</p>
          </el-form>
        </template>
      </section>

      <section class="campus"><div class="campus-pin">⌖</div><div><span>校区信息</span><h2>{{ activity.campusInfo || '欢迎到校了解课程详情' }}</h2><a v-if="activity.contactPhone" :href="telHref">{{ activity.contactPhone }} · 点击拨打</a></div></section>
      <footer><b>启航英语成长中心</b><span>小学 · 初中 · 高中英语一站式提升</span></footer>
      <div v-if="!done" class="action-bar"><a v-if="activity.contactPhone" :href="telHref"><small>课程咨询</small><b>电话沟通</b></a><button type="button" @click="goSignup"><small>名额有限</small><b>立即预约</b></button></div>
    </main>
  </div>
</template>

<style scoped>
.activity-page{min-height:100vh;background:#eaf0f8;color:#17233c}.phone-page{width:100%;max-width:520px;min-height:100vh;margin:auto;background:#f7f9fc;box-shadow:0 0 40px rgba(26,55,104,.13);overflow:hidden}.loading{min-height:100vh;display:grid;place-content:center;gap:12px;text-align:center;color:#6f7e96}.loading b{width:52px;height:52px;margin:auto;border-radius:16px;display:grid;place-items:center;background:#246bfd;color:#fff;font-size:26px}.hero{position:relative;min-height:510px;padding:22px 22px 42px;overflow:hidden;color:#fff;background:linear-gradient(155deg,#1756d4,#2879ff 56%,#70a8ff);background-size:cover;background-position:center}.hero:after{content:"";position:absolute;left:-10%;right:-10%;bottom:-39px;height:72px;background:#f7f9fc;border-radius:50% 50% 0 0}.orb{position:absolute;border-radius:50%;background:rgba(255,255,255,.1)}.orb.one{width:230px;height:230px;right:-105px;top:65px}.orb.two{width:115px;height:115px;left:-56px;bottom:75px}.hero nav{position:relative;z-index:1;display:flex;justify-content:space-between;align-items:center}.mini-brand{font-size:11px;font-weight:700;letter-spacing:1.2px}.mini-brand b{display:inline-grid;place-items:center;width:27px;height:27px;margin-right:7px;border-radius:9px;background:#fff;color:#246bfd;font-size:16px}.hero nav a{padding:7px 13px;border:1px solid #ffffff88;border-radius:20px;color:#fff;text-decoration:none;font-size:13px}.hero-copy{position:relative;z-index:1;margin-top:76px}.hero-copy em{display:inline-flex;padding:6px 12px;border-radius:99px;background:#ffdf68;color:#6f4b00;font-size:12px;font-style:normal;font-weight:700}.hero h1{margin:18px 0 12px;font-size:35px;line-height:1.22;letter-spacing:-1px}.hero p{margin:0;color:#ffffffdd;font-size:16px;line-height:1.75}.hero-copy button,.submit{width:100%;border:0;border-radius:13px;cursor:pointer;font-weight:700}.hero-copy button{margin-top:28px;padding:15px;background:#ffcf3f;color:#5a4100;font-size:17px;box-shadow:0 9px 22px #583e0033}.hero small{display:block;margin-top:11px;text-align:center;color:#ffffffb8}.quick-facts{position:relative;z-index:2;display:grid;grid-template-columns:repeat(3,1fr);margin:-15px 18px 0;padding:16px 4px;background:#fff;border-radius:16px;box-shadow:0 8px 30px #1f41771c}.quick-facts div{text-align:center;border-right:1px solid #edf1f7}.quick-facts div:last-child{border:0}.quick-facts strong,.quick-facts span{display:block}.quick-facts strong{font-size:18px;color:#1f65ed}.quick-facts span{margin-top:4px;font-size:11px;color:#8591a4}.section{padding:46px 20px}.section header>span,.teacher-card div>span,.signup header>span{color:#246bfd;font-size:10px;font-weight:800;letter-spacing:1.5px}.section h2,.teacher-card h2,.signup h2{margin:8px 0 0;font-size:23px;line-height:1.35}.center{text-align:center}.center p{color:#7c899d;line-height:1.65;font-size:13px}.pain{padding-bottom:24px}.pain-list{display:grid;gap:12px;margin-top:24px}.pain-list div{display:flex;gap:13px;padding:16px;background:#fff;border:1px solid #edf1f7;border-radius:14px;box-shadow:0 6px 18px #1f41770a;font-size:14px}.pain-list i{font-style:normal;font-size:11px;font-weight:800;color:#246bfd}.highlights{padding-top:36px;background:#fff}.advantage-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:26px}.advantage-grid article{min-height:160px;padding:17px;border-radius:15px;background:#f5f8ff}.advantage-grid article>i{width:40px;height:40px;margin-bottom:14px;border-radius:12px;display:grid;place-items:center;background:#dfeaff;color:#246bfd;font-style:normal;font-weight:800}.advantage-grid strong{font-size:14px}.advantage-grid p{margin:7px 0 0;color:#7c899d;font-size:11px;line-height:1.55}.teacher-card{position:relative;margin:20px;padding:27px 20px;display:grid;grid-template-columns:68px 1fr;align-items:center;gap:16px;border-radius:20px;background:linear-gradient(145deg,#153665,#1f5fbf);color:#fff;overflow:hidden}.teacher-card label{position:absolute;right:14px;top:13px;padding:4px 8px;border-radius:10px;background:#ffcf3f;color:#664900;font-size:10px}.avatar{width:68px;height:68px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(135deg,#fff,#bcd3ff);color:#215ec2;font-size:30px;font-weight:800;border:3px solid #ffffff47}.teacher-card h2{font-size:18px}.teacher-card p{margin:8px 0 0;color:#ffffffbf;font-size:12px;line-height:1.6}.signup{scroll-margin-top:12px;margin:36px 16px 20px;padding:28px 20px;background:#fff;border-radius:20px;box-shadow:0 10px 35px #1f41771a}.signup header{margin-bottom:24px}.child-row{display:grid;grid-template-columns:1.25fr .75fr;gap:12px}.signup :deep(.el-form-item__label){font-weight:600;color:#35445c}.signup :deep(.el-input__wrapper),.signup :deep(.el-select__wrapper){min-height:45px;border-radius:10px;box-shadow:0 0 0 1px #e1e7f0 inset}.submit{padding:15px;background:linear-gradient(100deg,#2267ed,#3986ff);color:#fff;font-size:16px;box-shadow:0 9px 22px #246bfd3d}.submit:disabled{opacity:.65}.privacy{text-align:center;color:#a1a9b6;font-size:10px;line-height:1.5}.success{text-align:center;padding:22px 0}.success>i{width:66px;height:66px;margin:auto;border-radius:50%;display:grid;place-items:center;background:#e3f8ec;color:#1ea65a;font-size:30px;font-style:normal}.success p{color:#7c899d}.success a,.campus a{color:#246bfd;text-decoration:none}.campus{margin:0 16px 20px;padding:22px;border-radius:18px;background:#e9f1ff}.campus>span{font-size:11px;color:#246bfd}.campus h2{font-size:15px;line-height:1.6;margin:8px 0}.campus a{font-size:13px}footer{padding:10px 20px 94px;text-align:center;color:#a1a9b6;font-size:11px}.action-bar{position:fixed;z-index:20;left:50%;bottom:0;transform:translateX(-50%);width:100%;max-width:520px;display:grid;grid-template-columns:34% 66%;padding:10px 14px calc(10px + env(safe-area-inset-bottom));background:#fffffff5;border-top:1px solid #edf1f7;box-shadow:0 -5px 22px #1c356119;backdrop-filter:blur(12px)}.action-bar a,.action-bar button{height:45px;border:0;border-radius:11px;display:flex;align-items:center;justify-content:center;text-decoration:none;font-weight:700;font-size:14px}.action-bar a{color:#246bfd}.action-bar button{background:#246bfd;color:#fff;cursor:pointer}@media(min-width:700px){.activity-page{padding:28px 0}.phone-page{border-radius:24px}.action-bar{bottom:18px;border-radius:16px;max-width:490px}.hero{border-radius:24px 24px 0 0}}@media(max-width:360px){.hero{min-height:490px;padding-left:18px;padding-right:18px}.hero h1{font-size:30px}.quick-facts{margin-left:12px;margin-right:12px}.section{padding-left:16px;padding-right:16px}.child-row{grid-template-columns:1fr}}
/* Professional mobile refresh */
.assessment-zone{position:relative;z-index:3;margin:24px 16px 0;padding:22px 14px 14px;border-radius:20px;background:#fff;box-shadow:0 10px 30px rgba(23,52,101,.08)}.assessment-zone>header{text-align:center;padding:0 8px 14px}.assessment-zone>header span{color:#a87300;font-size:8px;font-weight:900;letter-spacing:1.5px}.assessment-zone>header h2{margin:6px 0 5px;color:#14213a;font-size:18px}.assessment-zone>header p{margin:0;color:#8b96a8;font-size:10px}.assessment-list{display:grid;gap:9px}.assessment-entry{display:grid;grid-template-columns:43px 1fr 20px;align-items:center;gap:11px;padding:13px;border-radius:14px;background:linear-gradient(120deg,#fff8e2,#fffdf7);border:1px solid #f5e6ae;text-decoration:none;color:#14213a}.assessment-icon{width:43px;height:43px;display:grid;place-items:center;border-radius:12px;background:linear-gradient(145deg,#ffd96b,#ffbd2f);color:#5a3f00;font-size:15px;font-weight:900;box-shadow:0 6px 14px rgba(255,190,43,.2)}.assessment-copy span{color:#a87300;font-size:8px;font-weight:900;letter-spacing:1px}.assessment-copy h2{margin:3px 0;font-size:13px;line-height:1.35}.assessment-copy p{margin:0;color:#89764c;font-size:9px}.assessment-entry>i{color:#b98200;font-size:18px;font-style:normal;font-weight:700}
.activity-page{background:#e9eef6;color:#14213a}.phone-page{background:#f5f7fa}.hero{min-height:550px;padding:24px 24px 54px;background:radial-gradient(circle at 86% 16%,rgba(91,154,255,.72),transparent 32%),linear-gradient(150deg,#09285d,#1451b9 65%,#2879ee)}.hero:before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 40%,rgba(3,18,51,.24));pointer-events:none}.hero:after{height:62px;bottom:-36px}.mini-brand{display:flex;align-items:center}.mini-brand span{display:flex;flex-direction:column;font-size:13px;letter-spacing:.4px}.mini-brand small{margin-top:3px;color:#bfd2f3;font-size:7px;letter-spacing:1.25px}.hero nav a{background:rgba(255,255,255,.1);backdrop-filter:blur(8px)}.hero-copy{margin-top:82px}.hero-copy em{background:rgba(255,255,255,.13);border:1px solid rgba(255,255,255,.22);color:#dceaff;backdrop-filter:blur(8px)}.hero h1{font-size:38px;line-height:1.18;margin:19px 0 15px;letter-spacing:-1.4px}.hero p{font-size:15px;line-height:1.8;color:#d9e6fa}.hero-copy button{display:flex;justify-content:center;align-items:center;gap:12px;margin-top:30px;padding:16px;background:linear-gradient(100deg,#ffd86b,#ffc83d);color:#4d3600;border-radius:14px;box-shadow:0 12px 30px rgba(255,198,54,.25)}.hero-copy button span{font-size:21px}.hero-trust{display:flex;justify-content:center;gap:16px;margin-top:14px;color:#bfd2f3;font-size:10px}
.quick-facts{margin:-17px 16px 0;padding:0;border:1px solid #edf0f5;overflow:hidden}.quick-facts div{padding:18px 6px;border-color:#edf0f5}.quick-facts i{display:block;margin-bottom:8px;color:#b1bfd5;font-size:9px;font-style:normal;font-weight:800;letter-spacing:1px}.quick-facts strong{font-size:15px;color:#153e89}.quick-facts span{font-size:9px}.section{padding:50px 22px}.section header>span,.teacher-card div>span,.signup header>span,.learning-path header>span{color:#2563eb;font-size:9px;letter-spacing:1.8px}.section h2,.teacher-card h2,.signup h2,.learning-path h2{color:#14213a;font-size:24px;letter-spacing:-.5px}.pain-list div{align-items:center;padding:17px 16px;border:0;box-shadow:0 8px 24px rgba(23,52,101,.06)}.pain-list i{display:grid;place-items:center;flex:0 0 28px;height:28px;border-radius:8px;background:#eef4ff}.pain-list span{color:#42526b;line-height:1.5}
.learning-path{padding:48px 24px;background:#102c5c;color:#fff}.learning-path h2{color:#fff;margin:8px 0 0;font-size:24px}.learning-path .center p{color:#9fb4d3;line-height:1.65;font-size:13px}.path-line{position:relative;display:grid;gap:0;margin-top:28px}.path-line:before{content:"";position:absolute;left:18px;top:20px;bottom:20px;width:1px;background:#335786}.path-line article{position:relative;display:flex;gap:16px;padding:12px 0}.path-line i{position:relative;z-index:1;flex:0 0 37px;height:37px;display:grid;place-items:center;border-radius:50%;background:#2563eb;border:5px solid #102c5c;color:#fff;font-size:11px;font-style:normal;font-weight:800}.path-line b,.path-line span{display:block}.path-line b{font-size:14px}.path-line span{margin-top:6px;color:#9fb4d3;font-size:11px;line-height:1.5}
.highlights{background:#fff}.advantage-grid article{background:#f7f9fc;border:1px solid #eef1f5}.advantage-grid article>i{background:#eaf2ff}.teacher-card{margin:24px 18px;padding:30px 21px;background:radial-gradient(circle at 10% 10%,#2d6dca,transparent 38%),linear-gradient(145deg,#102c5c,#153f7c);box-shadow:0 14px 30px rgba(16,44,92,.18)}
.signup{position:relative;margin:42px 15px 24px;padding:30px 21px;border:1px solid #e8edf5;box-shadow:0 16px 45px rgba(23,52,101,.11)}.signup-badge{width:max-content;margin:-45px auto 14px;padding:7px 13px;border-radius:99px;background:#2563eb;color:#fff;font-size:9px;font-weight:800;letter-spacing:1.5px;box-shadow:0 7px 18px rgba(37,99,235,.25)}.signup-benefits{display:flex;justify-content:center;gap:8px;margin:-8px 0 23px}.signup-benefits span{padding:5px 8px;border-radius:99px;background:#f2f6fd;color:#52709e;font-size:9px}.signup :deep(.el-form-item){margin-bottom:18px}.signup :deep(.el-form-item__label){padding-bottom:7px;font-size:12px}.signup :deep(.el-input__wrapper),.signup :deep(.el-select__wrapper){min-height:48px;background:#fafbfc;border-radius:11px;box-shadow:0 0 0 1px #e4e8ef inset}.submit{min-height:51px;border-radius:12px;background:linear-gradient(100deg,#1d5ed8,#337bef);box-shadow:0 10px 24px rgba(37,99,235,.28)}
.campus{display:grid;grid-template-columns:46px 1fr;gap:13px;align-items:center;padding:20px;background:#edf4ff;border:1px solid #dbe8fb}.campus-pin{width:46px;height:46px;display:grid;place-items:center;border-radius:13px;background:#fff;color:#2563eb;font-size:22px;box-shadow:0 6px 15px rgba(23,52,101,.08)}.campus h2{margin:5px 0}.campus a{font-weight:650}footer{display:flex;flex-direction:column;gap:6px;padding-bottom:106px}footer b{color:#61708a;font-size:12px}footer span{font-size:10px}.action-bar{grid-template-columns:36% 64%;padding:9px 12px calc(9px + env(safe-area-inset-bottom));border-top:0;box-shadow:0 -10px 30px rgba(19,41,78,.12)}.action-bar a,.action-bar button{height:50px;display:flex;flex-direction:column;gap:2px}.action-bar small{font-size:9px;font-weight:500;opacity:.7}.action-bar b{font-size:14px}.action-bar button{border-radius:12px;background:linear-gradient(100deg,#1f62df,#337bf0)}
@media(max-width:360px){.hero{min-height:520px}.hero h1{font-size:32px}.hero-trust{gap:9px}.signup-benefits{gap:4px}}
.action-bar button:only-child{grid-column:1/-1}.success h2{color:#14213a}.success a{display:inline-flex;margin-top:8px;padding:10px 14px;border-radius:10px;background:#eef4ff;font-weight:650}
/* Balanced assessment entry layout */
.assessment-zone{margin:28px 16px 0;padding:26px 18px 18px;border:1px solid #edf0f5;border-radius:22px;box-shadow:0 12px 34px rgba(23,52,101,.08)}.assessment-zone>header{padding:0 8px 20px}.assessment-zone>header span{font-size:9px;letter-spacing:1.7px}.assessment-zone>header h2{margin:8px 0 7px;font-size:20px;line-height:1.4}.assessment-zone>header p{max-width:360px;margin:0 auto;font-size:11px;line-height:1.6}.assessment-list{gap:12px}.assessment-entry{grid-template-columns:48px minmax(0,1fr) 24px;gap:14px;min-height:80px;padding:14px 15px;border-radius:16px;border-color:#f2e0a4;transition:transform .18s ease,box-shadow .18s ease}.assessment-entry:active{transform:scale(.985)}.assessment-icon{width:48px;height:48px;border-radius:14px;font-size:16px}.assessment-copy{min-width:0}.assessment-copy span{font-size:9px}.assessment-copy h2{margin:4px 0;font-size:14px;line-height:1.4}.assessment-copy p{font-size:10px;line-height:1.45}.assessment-entry>i{display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:#fff3c8;font-size:16px}.quick-facts{align-items:stretch;padding:0}.quick-facts div{display:flex;min-height:92px;flex-direction:column;align-items:center;justify-content:center;padding:14px 5px}.advantage-grid{align-items:stretch}.advantage-grid article{height:100%}.child-row{grid-template-columns:1fr 1fr}@media(max-width:360px){.assessment-zone{margin-left:12px;margin-right:12px;padding:22px 14px 14px}.assessment-entry{grid-template-columns:44px minmax(0,1fr) 22px;gap:11px;padding:12px}.assessment-icon{width:44px;height:44px}}
</style>
