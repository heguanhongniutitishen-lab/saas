const STAGES:any={PRIMARY:{label:'小学',courses:['小学英语启蒙基础班','小学英语同步巩固班','小学英语综合提升班','小学高阶阅读表达班']},JUNIOR:{label:'初中',courses:['初中英语基础衔接班','初中英语同步巩固班','中考能力提升班','中考高阶冲刺班']},SENIOR:{label:'高中',courses:['高中英语基础重建班','高中英语同步巩固班','高考能力提升班','高考高分冲刺班']}}
const CATEGORIES:any={LETTERS:'字母基础',PHONICS:'自然拼读',VOCABULARY:'词汇语法',READING:'阅读理解'}

export function buildAssessmentReport(stage:string,questions:any[],answers:any={}){
  const config=STAGES[stage]||STAGES.PRIMARY
  let score=0,maxScore=0
  const buckets:any={}
  for(const q of questions){const point=Number(q.score)||0;maxScore+=point;if(!buckets[q.category])buckets[q.category]={key:q.category,label:CATEGORIES[q.category]||q.category,score:0,maxScore:0};buckets[q.category].maxScore+=point;if(String(answers?.[q.id]??'')===String(q.correctAnswer)){score+=point;buckets[q.category].score+=point}}
  const percentage=maxScore?Math.round(score/maxScore*100):0
  const tier=percentage>=85?3:percentage>=70?2:percentage>=50?1:0
  const tierNames=['基础待提升','基础达标','能力良好','能力优秀']
  const summaries=[`目前${config.label}英语基础仍有提升空间，建议从核心知识点开始系统巩固。`,`已掌握部分${config.label}阶段基础知识，持续强化薄弱项可以稳步进阶。`,`整体达到${config.label}阶段良好水平，具备继续提升综合运用能力的基础。`,`当前${config.label}英语能力表现优秀，可进一步挑战高阶阅读与综合表达。`]
  const dimensions=Object.values(buckets).map((x:any)=>({...x,percentage:x.maxScore?Math.round(x.score/x.maxScore*100):0,status:(x.maxScore?x.score/x.maxScore:0)>=.75?'优势项':(x.maxScore?x.score/x.maxScore:0)>=.5?'基础项':'待提升'}))
  const strengths=dimensions.filter((x:any)=>x.percentage>=75).map((x:any)=>x.label)
  const improvements=dimensions.filter((x:any)=>x.percentage<75).sort((a:any,b:any)=>a.percentage-b.percentage).map((x:any)=>x.label)
  return{stage,stageLabel:config.label,score,maxScore,percentage,level:`${config.label}·${tierNames[tier]}`,summary:summaries[tier],dimensions,strengths:strengths.length?strengths:['学习态度与成长潜力'],improvements:improvements.length?improvements:['综合运用与拓展表达'],recommendedCourse:config.courses[tier],studyPlan:[`优先巩固${improvements[0]||'核心基础'}，建立稳定知识框架`,'每周安排定量练习，及时整理错题与薄弱知识点','4至6周后进行阶段复测，根据结果调整学习方案']}
}
