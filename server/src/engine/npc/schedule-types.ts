/** 居民日程的共享类型（content/schedules.ts 与 engine/npc/presence.ts 共用，避免循环依赖） */

export type PlaceTag =
  | "home"
  | "work"
  | "hangout"
  | "class"
  | "canteen"
  | "convenience"
  | "road"
  | "gate"
  | "street"
  | "alley"
  | "trash"
  | "building"
  | "dorm"
  | "none";

export type ScheduleKind =
  | "univ_student"
  | "campus_service"
  | "campus_teacher"
  | "campus_security"
  | "rider"
  | "commuter"
  | "k12_student"
  | "college_live_home"
  | "service"
  | "worker"
  | "retiree"
  | "homemaker"
  | "freelancer"
  | "generic"
  | "office_worker"
  | "day_worker"
  | "school_student"
  | "lin";

/** 一个时间块：在若干抽象场所中按权重抽一个 */
export interface TimeSegment {
  from: number;
  to: number;
  choices: Array<[PlaceTag, number]>;
}

export interface DaySchedule {
  weekday: TimeSegment[];
  weekend: TimeSegment[];
}
