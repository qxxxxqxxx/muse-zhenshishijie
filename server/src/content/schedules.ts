/**
 * 居民日程模板（§6.1 随机系统 / §6.2 轨迹模拟）：抽象场所权重表。
 * 每个时间块在合理候选地点里按权重做确定性抽签（seed + npcId + day + 块序号），
 * 同一天重复查询结果一致，每天/每时段自然变化；不合理的场所不会出现。
 * 事件里的固定名单（本班教室、宿舍寝室、当班岗位）由 content/presence.ts 的名单负责，
 * 这里的模板只描述「其余时间在片区里可能去哪」。
 */
import type { PlaceTag, TimeSegment, DaySchedule, ScheduleKind } from "../engine/npc/schedule-types.ts";

export type { PlaceTag, TimeSegment, DaySchedule, ScheduleKind };

const hm = (h: number, m = 0): number => h * 60 + m;
const seg = (from: number, to: number, ...choices: Array<[PlaceTag, number]>): TimeSegment => ({
  from,
  to,
  choices,
});

// ---------------------------------------------------------------------------
// 大学城
// ---------------------------------------------------------------------------

const UNIV_STUDENT_WEEKDAY: TimeSegment[] = [
  seg(hm(0), hm(6, 30), ["none", 100]),
  seg(hm(6, 30), hm(7, 30), ["canteen", 45], ["convenience", 25], ["road", 20], ["none", 10]),
  seg(hm(7, 30), hm(8), ["road", 45], ["gate", 25], ["convenience", 20], ["none", 10]),
  // 上课时间：随机居民在各自没配置的教室/教学楼（不出现在已开放场景）；302 班名单由固定名单负责
  seg(hm(8), hm(9, 40), ["none", 100]),
  seg(hm(9, 40), hm(10), ["convenience", 30], ["road", 30], ["canteen", 25], ["gate", 15]),
  seg(hm(10), hm(11, 40), ["none", 100]),
  seg(hm(11, 40), hm(13), ["canteen", 60], ["convenience", 15], ["road", 15], ["gate", 10]),
  seg(hm(13), hm(14), ["canteen", 20], ["convenience", 15], ["road", 25], ["none", 40]),
  seg(hm(14), hm(15, 40), ["none", 100]),
  seg(hm(15, 40), hm(16), ["road", 35], ["convenience", 35], ["canteen", 20], ["gate", 10]),
  seg(hm(16), hm(17, 40), ["none", 100]),
  seg(hm(17, 40), hm(19), ["canteen", 45], ["convenience", 20], ["road", 20], ["gate", 15]),
  seg(hm(19), hm(21, 30), ["road", 30], ["convenience", 25], ["canteen", 20], ["gate", 10], ["none", 15]),
  seg(hm(21, 30), hm(22, 30), ["road", 30], ["convenience", 20], ["dorm", 20], ["gate", 10], ["canteen", 10], ["none", 10]),
  seg(hm(22, 30), hm(24), ["none", 100]),
];

const UNIV_STUDENT_WEEKEND: TimeSegment[] = [
  seg(hm(0), hm(8), ["none", 100]),
  seg(hm(8), hm(9, 30), ["canteen", 40], ["convenience", 30], ["road", 20], ["none", 10]),
  seg(hm(9, 30), hm(12), ["road", 30], ["convenience", 25], ["gate", 15], ["canteen", 15], ["none", 15]),
  seg(hm(12), hm(14), ["canteen", 45], ["convenience", 20], ["road", 20], ["none", 15]),
  seg(hm(14), hm(18), ["road", 30], ["convenience", 20], ["gate", 20], ["canteen", 10], ["none", 20]),
  seg(hm(18), hm(19, 30), ["canteen", 40], ["convenience", 25], ["road", 20], ["gate", 15]),
  seg(hm(19, 30), hm(22, 30), ["road", 30], ["convenience", 25], ["gate", 15], ["canteen", 10], ["none", 20]),
  seg(hm(22, 30), hm(24), ["none", 100]),
];

const CAMPUS_SERVICE_WEEKDAY: TimeSegment[] = [
  seg(hm(0), hm(7), ["none", 100]),
  seg(hm(7), hm(9), ["canteen", 50], ["convenience", 30], ["road", 20]),
  seg(hm(9), hm(12), ["work", 80], ["hangout", 10], ["none", 10]),
  seg(hm(12), hm(14), ["canteen", 40], ["convenience", 30], ["road", 20], ["work", 10]),
  seg(hm(14), hm(17), ["work", 85], ["hangout", 15]),
  seg(hm(17), hm(19), ["work", 80], ["hangout", 20]),
  seg(hm(19), hm(21, 30), ["work", 70], ["hangout", 20], ["none", 10]),
  seg(hm(21, 30), hm(22, 30), ["work", 20], ["road", 25], ["convenience", 25], ["canteen", 20], ["gate", 10]),
  seg(hm(22, 30), hm(24), ["none", 100]),
];

const CAMPUS_SERVICE_WEEKEND: TimeSegment[] = [
  seg(hm(0), hm(8), ["none", 100]),
  seg(hm(8), hm(9, 30), ["canteen", 40], ["convenience", 40], ["road", 20]),
  seg(hm(9, 30), hm(12), ["work", 70], ["hangout", 20], ["none", 10]),
  seg(hm(12), hm(14), ["canteen", 35], ["convenience", 30], ["road", 20], ["work", 15]),
  seg(hm(14), hm(19), ["work", 70], ["hangout", 20], ["none", 10]),
  seg(hm(19), hm(21, 30), ["work", 60], ["hangout", 25], ["none", 15]),
  seg(hm(21, 30), hm(22, 30), ["road", 30], ["convenience", 30], ["canteen", 20], ["none", 20]),
  seg(hm(22, 30), hm(24), ["none", 100]),
];

const CAMPUS_TEACHER_WEEKDAY: TimeSegment[] = [
  seg(hm(0), hm(7), ["none", 100]),
  seg(hm(7), hm(8), ["canteen", 40], ["road", 30], ["convenience", 30]),
  seg(hm(8), hm(12), ["work", 70], ["none", 30]),
  seg(hm(12), hm(13), ["canteen", 50], ["convenience", 25], ["road", 25]),
  seg(hm(13), hm(14), ["road", 40], ["convenience", 30], ["canteen", 20], ["none", 10]),
  seg(hm(14), hm(17), ["work", 75], ["none", 25]),
  seg(hm(17), hm(19), ["work", 70], ["road", 20], ["none", 10]),
  seg(hm(19), hm(22), ["gate", 25], ["road", 25], ["convenience", 25], ["hangout", 25]),
  seg(hm(22), hm(24), ["none", 100]),
];

const CAMPUS_TEACHER_WEEKEND: TimeSegment[] = [
  seg(hm(0), hm(8), ["none", 100]),
  seg(hm(8), hm(9, 30), ["canteen", 35], ["convenience", 30], ["road", 25], ["none", 10]),
  seg(hm(9, 30), hm(12), ["road", 30], ["convenience", 25], ["gate", 20], ["hangout", 15], ["none", 10]),
  seg(hm(12), hm(14), ["canteen", 40], ["convenience", 25], ["road", 20], ["none", 15]),
  seg(hm(14), hm(18), ["road", 30], ["convenience", 20], ["gate", 20], ["hangout", 15], ["none", 15]),
  seg(hm(18), hm(19, 30), ["canteen", 40], ["convenience", 25], ["road", 20], ["gate", 15]),
  seg(hm(19, 30), hm(22, 30), ["road", 30], ["convenience", 25], ["gate", 15], ["none", 30]),
  seg(hm(22, 30), hm(24), ["none", 100]),
];

const CAMPUS_SECURITY_DAILY: TimeSegment[] = [
  seg(hm(0), hm(7), ["work", 100]),
  seg(hm(7), hm(8), ["canteen", 60], ["work", 40]),
  seg(hm(8), hm(12), ["work", 90], ["road", 10]),
  seg(hm(12), hm(13, 30), ["canteen", 60], ["work", 40]),
  seg(hm(13, 30), hm(19), ["work", 90], ["road", 10]),
  seg(hm(19), hm(21), ["canteen", 50], ["work", 50]),
  seg(hm(21), hm(24), ["work", 95], ["road", 5]),
];

// ---------------------------------------------------------------------------
// 老城 / 通用
// ---------------------------------------------------------------------------

const COMMUTER_WEEKDAY: TimeSegment[] = [
  seg(hm(0), hm(6, 30), ["none", 100]),
  seg(hm(6, 30), hm(8), ["gate", 35], ["street", 30], ["convenience", 15], ["road", 10], ["canteen", 10]),
  seg(hm(8), hm(18, 30), ["none", 100]),
  seg(hm(18, 30), hm(19, 30), ["gate", 30], ["street", 30], ["convenience", 15], ["road", 15], ["canteen", 10]),
  seg(hm(19, 30), hm(21, 30), ["street", 35], ["gate", 20], ["hangout", 20], ["convenience", 15], ["none", 10]),
  seg(hm(21, 30), hm(22, 30), ["home", 20], ["street", 15], ["none", 65]),
  seg(hm(22, 30), hm(24), ["none", 100]),
];

const COMMUTER_WEEKEND: TimeSegment[] = [
  seg(hm(0), hm(8), ["none", 100]),
  seg(hm(8), hm(9, 30), ["gate", 30], ["street", 25], ["canteen", 25], ["convenience", 20]),
  seg(hm(9, 30), hm(12), ["street", 35], ["gate", 25], ["hangout", 20], ["road", 10], ["none", 10]),
  seg(hm(12), hm(14), ["street", 30], ["canteen", 30], ["convenience", 20], ["gate", 20]),
  seg(hm(14), hm(19, 30), ["street", 35], ["gate", 25], ["hangout", 20], ["canteen", 10], ["convenience", 10]),
  seg(hm(19, 30), hm(22), ["street", 35], ["gate", 20], ["hangout", 20], ["convenience", 15], ["none", 10]),
  seg(hm(22), hm(24), ["none", 100]),
];

const K12_STUDENT_WEEKDAY: TimeSegment[] = [
  seg(hm(0), hm(7), ["none", 100]),
  seg(hm(7), hm(8), ["gate", 40], ["street", 35], ["alley", 5], ["none", 20]),
  seg(hm(8), hm(17, 30), ["none", 100]),
  seg(hm(17, 30), hm(19), ["street", 45], ["gate", 30], ["convenience", 10], ["alley", 10], ["none", 5]),
  seg(hm(19), hm(22), ["none", 100]),
  seg(hm(22), hm(24), ["none", 100]),
];

const K12_STUDENT_WEEKEND: TimeSegment[] = [
  seg(hm(0), hm(8), ["none", 100]),
  seg(hm(8), hm(9, 30), ["gate", 40], ["street", 35], ["none", 25]),
  seg(hm(9, 30), hm(12), ["street", 35], ["gate", 25], ["alley", 10], ["none", 30]),
  seg(hm(12), hm(14), ["street", 35], ["gate", 20], ["none", 45]),
  seg(hm(14), hm(18), ["street", 30], ["gate", 25], ["alley", 15], ["none", 30]),
  seg(hm(18), hm(19, 30), ["street", 35], ["gate", 30], ["none", 35]),
  seg(hm(19, 30), hm(22), ["street", 25], ["gate", 20], ["none", 55]),
  seg(hm(22), hm(24), ["none", 100]),
];

const COLLEGE_LIVE_HOME_WEEKDAY: TimeSegment[] = [
  seg(hm(0), hm(7), ["none", 100]),
  seg(hm(7), hm(8), ["gate", 35], ["street", 35], ["none", 30]),
  seg(hm(8), hm(18, 30), ["none", 100]),
  seg(hm(18, 30), hm(20, 30), ["street", 40], ["gate", 25], ["alley", 10], ["convenience", 15], ["none", 10]),
  seg(hm(20, 30), hm(22, 30), ["street", 20], ["gate", 10], ["none", 70]),
  seg(hm(22, 30), hm(24), ["none", 100]),
];

const SERVICE_WEEKDAY: TimeSegment[] = [
  seg(hm(0), hm(8), ["none", 100]),
  seg(hm(8), hm(15), ["work", 85], ["hangout", 10], ["none", 5]),
  seg(hm(15), hm(17), ["work", 80], ["street", 10], ["hangout", 10]),
  seg(hm(17), hm(22), ["work", 85], ["hangout", 15]),
  seg(hm(22), hm(23), ["work", 40], ["street", 30], ["gate", 15], ["none", 15]),
  seg(hm(23), hm(24), ["none", 100]),
];

const SERVICE_WEEKEND: TimeSegment[] = [
  seg(hm(0), hm(9), ["none", 100]),
  seg(hm(9), hm(15), ["work", 80], ["hangout", 10], ["none", 10]),
  seg(hm(15), hm(17), ["work", 75], ["street", 15], ["hangout", 10]),
  seg(hm(17), hm(22), ["work", 80], ["hangout", 20]),
  seg(hm(22), hm(23), ["work", 30], ["street", 35], ["gate", 15], ["none", 20]),
  seg(hm(23), hm(24), ["none", 100]),
];

const WORKER_WEEKDAY: TimeSegment[] = [
  seg(hm(0), hm(7), ["none", 100]),
  seg(hm(7), hm(8), ["gate", 40], ["street", 35], ["none", 25]),
  seg(hm(8), hm(18), ["none", 100]),
  seg(hm(18), hm(20), ["street", 40], ["gate", 20], ["alley", 10], ["none", 30]),
  seg(hm(20), hm(22), ["street", 15], ["none", 85]),
  seg(hm(22), hm(24), ["none", 100]),
];

const RIDER_WEEKDAY: TimeSegment[] = [
  seg(hm(0), hm(10), ["none", 100]),
  seg(hm(10), hm(15), ["street", 50], ["gate", 20], ["alley", 15], ["convenience", 15]),
  seg(hm(15), hm(17), ["street", 40], ["gate", 20], ["alley", 15], ["none", 25]),
  seg(hm(17), hm(21), ["street", 55], ["gate", 20], ["alley", 15], ["convenience", 10]),
  seg(hm(21), hm(23), ["street", 40], ["alley", 20], ["gate", 10], ["none", 30]),
  seg(hm(23), hm(24), ["none", 100]),
];

const RIDER_WEEKEND: TimeSegment[] = [
  seg(hm(0), hm(9), ["none", 100]),
  seg(hm(9), hm(14), ["street", 50], ["gate", 20], ["alley", 15], ["convenience", 15]),
  seg(hm(14), hm(17), ["street", 45], ["gate", 20], ["alley", 15], ["none", 20]),
  seg(hm(17), hm(22), ["street", 55], ["gate", 20], ["alley", 15], ["convenience", 10]),
  seg(hm(22), hm(23, 30), ["street", 40], ["alley", 20], ["none", 40]),
  seg(hm(23, 30), hm(24), ["none", 100]),
];

const RETIREE_WEEKDAY: TimeSegment[] = [
  seg(hm(0), hm(6), ["none", 100]),
  seg(hm(6), hm(9), ["gate", 35], ["street", 30], ["alley", 10], ["hangout", 25]),
  seg(hm(9), hm(11, 30), ["gate", 30], ["street", 25], ["alley", 10], ["none", 35]),
  seg(hm(11, 30), hm(14, 30), ["none", 100]),
  seg(hm(14, 30), hm(17, 30), ["gate", 30], ["street", 25], ["trash", 10], ["none", 35]),
  seg(hm(17, 30), hm(19, 30), ["gate", 25], ["street", 25], ["trash", 10], ["none", 40]),
  seg(hm(19, 30), hm(21), ["street", 25], ["gate", 20], ["none", 55]),
  seg(hm(21), hm(24), ["none", 100]),
];

const RETIREE_WEEKEND: TimeSegment[] = [
  seg(hm(0), hm(6), ["none", 100]),
  seg(hm(6), hm(9), ["gate", 30], ["street", 30], ["alley", 10], ["hangout", 20], ["none", 10]),
  seg(hm(9), hm(11, 30), ["street", 30], ["gate", 25], ["alley", 10], ["none", 35]),
  seg(hm(11, 30), hm(14, 30), ["none", 100]),
  seg(hm(14, 30), hm(17, 30), ["street", 30], ["gate", 25], ["hangout", 10], ["none", 35]),
  seg(hm(17, 30), hm(21), ["street", 30], ["gate", 20], ["none", 50]),
  seg(hm(21), hm(24), ["none", 100]),
];

const HOMEMAKER_WEEKDAY: TimeSegment[] = [
  seg(hm(0), hm(7), ["none", 100]),
  seg(hm(7), hm(9), ["gate", 30], ["street", 25], ["alley", 10], ["trash", 15], ["none", 20]),
  seg(hm(9), hm(11), ["none", 100]),
  seg(hm(11), hm(12, 30), ["street", 25], ["gate", 20], ["none", 55]),
  seg(hm(12, 30), hm(15), ["none", 100]),
  seg(hm(15), hm(17, 30), ["gate", 30], ["street", 25], ["trash", 15], ["none", 30]),
  seg(hm(17, 30), hm(19, 30), ["street", 30], ["gate", 25], ["alley", 10], ["none", 35]),
  seg(hm(19, 30), hm(21), ["street", 20], ["gate", 15], ["none", 65]),
  seg(hm(21), hm(24), ["none", 100]),
];

const HOMEMAKER_WEEKEND: TimeSegment[] = [
  seg(hm(0), hm(7, 30), ["none", 100]),
  seg(hm(7, 30), hm(10), ["gate", 30], ["street", 30], ["trash", 10], ["none", 30]),
  seg(hm(10), hm(12), ["street", 30], ["gate", 25], ["none", 45]),
  seg(hm(12), hm(15), ["street", 25], ["gate", 20], ["none", 55]),
  seg(hm(15), hm(18), ["street", 30], ["gate", 25], ["trash", 10], ["none", 35]),
  seg(hm(18), hm(21), ["street", 30], ["gate", 20], ["none", 50]),
  seg(hm(21), hm(24), ["none", 100]),
];

const FREELANCER_WEEKDAY: TimeSegment[] = [
  seg(hm(0), hm(9), ["none", 100]),
  seg(hm(9), hm(12), ["street", 30], ["hangout", 20], ["gate", 10], ["none", 40]),
  seg(hm(12), hm(14), ["street", 30], ["canteen", 20], ["gate", 10], ["none", 40]),
  seg(hm(14), hm(18), ["street", 30], ["hangout", 20], ["gate", 10], ["none", 40]),
  seg(hm(18), hm(22), ["street", 35], ["alley", 15], ["hangout", 20], ["gate", 10], ["none", 20]),
  seg(hm(22), hm(23), ["alley", 20], ["street", 15], ["none", 65]),
  seg(hm(23), hm(24), ["none", 100]),
];

const FREELANCER_WEEKEND: TimeSegment[] = [
  seg(hm(0), hm(8), ["none", 100]),
  seg(hm(8), hm(12), ["street", 30], ["hangout", 20], ["gate", 15], ["none", 35]),
  seg(hm(12), hm(14), ["street", 30], ["canteen", 20], ["gate", 10], ["none", 40]),
  seg(hm(14), hm(18), ["street", 35], ["hangout", 20], ["gate", 10], ["none", 35]),
  seg(hm(18), hm(23), ["street", 35], ["alley", 15], ["hangout", 20], ["gate", 10], ["none", 20]),
  seg(hm(23), hm(24), ["none", 100]),
];

const GENERIC_WEEKDAY: TimeSegment[] = [
  seg(hm(0), hm(8), ["none", 100]),
  seg(hm(8), hm(12), ["street", 25], ["gate", 20], ["hangout", 10], ["none", 45]),
  seg(hm(12), hm(14), ["street", 25], ["canteen", 15], ["gate", 15], ["none", 45]),
  seg(hm(14), hm(18), ["street", 25], ["gate", 20], ["hangout", 10], ["none", 45]),
  seg(hm(18), hm(21), ["street", 30], ["gate", 20], ["hangout", 15], ["none", 35]),
  seg(hm(21), hm(24), ["none", 100]),
];

const GENERIC_WEEKEND: TimeSegment[] = [
  seg(hm(0), hm(8), ["none", 100]),
  seg(hm(8), hm(12), ["street", 30], ["gate", 20], ["hangout", 15], ["none", 35]),
  seg(hm(12), hm(14), ["street", 30], ["canteen", 15], ["gate", 15], ["none", 40]),
  seg(hm(14), hm(18), ["street", 30], ["gate", 20], ["hangout", 15], ["none", 35]),
  seg(hm(18), hm(22), ["street", 35], ["gate", 20], ["hangout", 15], ["none", 30]),
  seg(hm(22), hm(24), ["none", 100]),
];

// 林晓雨（作者人物，独居 502）：19:30–08:30 在家；周末白天偶尔在小区/商业街
const LIN_WEEKDAY: TimeSegment[] = [
  seg(hm(0), hm(8), ["home", 100]),
  seg(hm(8), hm(19), ["none", 100]),
  seg(hm(19), hm(19, 30), ["street", 50], ["gate", 50]),
  seg(hm(19, 30), hm(24), ["home", 100]),
];

const LIN_WEEKEND: TimeSegment[] = [
  seg(hm(0), hm(9), ["home", 100]),
  seg(hm(9), hm(11), ["gate", 40], ["street", 40], ["none", 20]),
  seg(hm(11), hm(13), ["home", 40], ["gate", 20], ["none", 40]),
  seg(hm(13), hm(18), ["street", 40], ["gate", 30], ["none", 30]),
  seg(hm(18), hm(19, 30), ["street", 40], ["gate", 30], ["none", 30]),
  seg(hm(19, 30), hm(24), ["home", 100]),
];


// Wave 6 新片区复用模板：白天去已分配的工作/学校场景，晚上回到街区生活。
const OFFICE_WORKER_WEEKDAY: TimeSegment[] = [
  seg(hm(0), hm(7), ["none", 100]),
  seg(hm(7), hm(9), ["gate", 30], ["street", 25], ["convenience", 20], ["road", 15], ["none", 10]),
  seg(hm(9), hm(12), ["work", 90], ["hangout", 10]),
  seg(hm(12), hm(13, 30), ["canteen", 40], ["convenience", 25], ["street", 20], ["work", 15]),
  seg(hm(13, 30), hm(18), ["work", 90], ["hangout", 10]),
  seg(hm(18), hm(20), ["street", 35], ["gate", 20], ["hangout", 25], ["convenience", 20]),
  seg(hm(20), hm(22, 30), ["hangout", 30], ["street", 25], ["home", 20], ["none", 25]),
  seg(hm(22, 30), hm(24), ["none", 100]),
];
const DAY_WORKER_WEEKDAY: TimeSegment[] = [
  seg(hm(0), hm(6, 30), ["none", 100]),
  seg(hm(6, 30), hm(8), ["gate", 35], ["street", 30], ["convenience", 15], ["road", 20]),
  seg(hm(8), hm(12), ["work", 95], ["hangout", 5]),
  seg(hm(12), hm(13, 30), ["canteen", 45], ["street", 25], ["convenience", 15], ["work", 15]),
  seg(hm(13, 30), hm(17, 30), ["work", 95], ["hangout", 5]),
  seg(hm(17, 30), hm(20), ["street", 35], ["gate", 25], ["hangout", 20], ["convenience", 20]),
  seg(hm(20), hm(22), ["home", 25], ["street", 20], ["hangout", 20], ["none", 35]),
  seg(hm(22), hm(24), ["none", 100]),
];
const SCHOOL_STUDENT_WEEKDAY: TimeSegment[] = [
  seg(hm(0), hm(7), ["none", 100]),
  seg(hm(7), hm(8), ["gate", 45], ["street", 30], ["convenience", 10], ["road", 15]),
  seg(hm(8), hm(11, 40), ["class", 100]),
  seg(hm(11, 40), hm(14), ["canteen", 45], ["street", 25], ["gate", 15], ["convenience", 15]),
  seg(hm(14), hm(17, 30), ["class", 100]),
  seg(hm(17, 30), hm(19, 30), ["street", 40], ["gate", 25], ["convenience", 15], ["hangout", 20]),
  seg(hm(19, 30), hm(22), ["home", 35], ["street", 15], ["none", 50]),
  seg(hm(22), hm(24), ["none", 100]),
];
const SCHOOL_STUDENT_WEEKEND: TimeSegment[] = [
  seg(hm(0), hm(8), ["none", 100]),
  seg(hm(8), hm(12), ["street", 35], ["gate", 25], ["hangout", 20], ["none", 20]),
  seg(hm(12), hm(14), ["canteen", 35], ["street", 30], ["gate", 15], ["none", 20]),
  seg(hm(14), hm(18, 30), ["street", 35], ["hangout", 30], ["gate", 20], ["none", 15]),
  seg(hm(18, 30), hm(21, 30), ["street", 30], ["gate", 20], ["home", 20], ["none", 30]),
  seg(hm(21, 30), hm(24), ["none", 100]),
];

const PHASES: Record<string, [TimeSegment[], TimeSegment[]]> = {
  univ_student: [UNIV_STUDENT_WEEKDAY, UNIV_STUDENT_WEEKEND],
  campus_service: [CAMPUS_SERVICE_WEEKDAY, CAMPUS_SERVICE_WEEKEND],
  campus_teacher: [CAMPUS_TEACHER_WEEKDAY, CAMPUS_TEACHER_WEEKEND],
  campus_security: [CAMPUS_SECURITY_DAILY, CAMPUS_SECURITY_DAILY],
  rider: [RIDER_WEEKDAY, RIDER_WEEKEND],
  commuter: [COMMUTER_WEEKDAY, COMMUTER_WEEKEND],
  k12_student: [K12_STUDENT_WEEKDAY, K12_STUDENT_WEEKEND],
  college_live_home: [COLLEGE_LIVE_HOME_WEEKDAY, COMMUTER_WEEKEND],
  service: [SERVICE_WEEKDAY, SERVICE_WEEKEND],
  worker: [WORKER_WEEKDAY, COMMUTER_WEEKEND],
  retiree: [RETIREE_WEEKDAY, RETIREE_WEEKEND],
  homemaker: [HOMEMAKER_WEEKDAY, HOMEMAKER_WEEKEND],
  freelancer: [FREELANCER_WEEKDAY, FREELANCER_WEEKEND],
  generic: [GENERIC_WEEKDAY, GENERIC_WEEKEND],
  office_worker: [OFFICE_WORKER_WEEKDAY, COMMUTER_WEEKEND],
  day_worker: [DAY_WORKER_WEEKDAY, COMMUTER_WEEKEND],
  school_student: [SCHOOL_STUDENT_WEEKDAY, SCHOOL_STUDENT_WEEKEND],
  lin: [LIN_WEEKDAY, LIN_WEEKEND],
};

export const SCHEDULE_TEMPLATES: Record<ScheduleKind, DaySchedule> = Object.fromEntries(
  Object.entries(PHASES).map(([kind, [weekday, weekend]]) => [kind, { weekday, weekend }]),
) as Record<ScheduleKind, DaySchedule>;

/** 时间段查找：返回命中的时间段下标（未命中 -1） */
export function segmentIndexAt(segments: TimeSegment[], minuteOfDay: number): number {
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i]!;
    const hit = seg.from < seg.to ? minuteOfDay >= seg.from && minuteOfDay < seg.to : minuteOfDay >= seg.from || minuteOfDay < seg.to;
    if (hit) return i;
  }
  return -1;
}
