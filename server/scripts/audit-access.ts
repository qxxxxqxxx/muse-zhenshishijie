/** Wave 39 覆盖审计：地点类型门禁 + 身份分类覆盖率 */
import { SCENES } from "../src/content/world.ts";
import { ACCESS_RULES } from "../src/content/access.ts";
import { IDENTITY_CATEGORIES, SKILL_CATEGORY, categoryOfTitle } from "../src/content/interactions.ts";
import { PROFESSIONS } from "../src/content/professions.generated.ts";

const types = new Set(Object.values(SCENES).map((s) => s.type));
const coveredTypes = [...types].filter((t) => ACCESS_RULES[t]);
console.log(`地点类型 ${coveredTypes.length}/${types.size} 有门禁规则`);
const skills = new Set(PROFESSIONS.map((p) => p.skill));
const coveredSkills = [...skills].filter((s) => SKILL_CATEGORY[s]);
console.log(`职业技能 ${coveredSkills.length}/${skills.size}（${PROFESSIONS.length} 职业）有身份分类`);
const titles = ["保安","门卫","校门门卫","小区保安","巡逻保安","停车场保安","宿管","医生","急诊医生","护士","导诊","药师",
"教师","大学讲师","辅导老师","中学教师","小学生","初中生","高中生","中专生","大学生","研究生","公务员","工作人员",
"村委会工作人员","银行职员","图书管理员","物业管家","物业前台","前台","夜班前台","厨师","服务员","咖啡师","调酒师",
"食堂员工","奶茶店店员","店员","导购","收银员","便利店店员","店主","菜摊摊主","网管","夜班网管","保洁","小区保洁",
"农户","工厂职工","物流员工","外卖骑手","场馆工作人员","上班族","公司职员","职工","自由职业者","住户","独居租客",
"全职主妇","退休老人","退休职工"];
const coveredTitles = titles.filter((t) => categoryOfTitle(t));
console.log(`固定岗位标题 ${coveredTitles.length}/${titles.length} 命中专属分类（${IDENTITY_CATEGORIES.length} 类），其余通用兜底`);
if (coveredTypes.length !== types.size || coveredSkills.length !== skills.size) process.exit(1);
