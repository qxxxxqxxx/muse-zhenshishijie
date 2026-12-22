/**
 * Wave 14 手机新 App：工作技能 / Boss直聘 / 小红书 / 创业。
 * 数据全走服务端 actions（数值代码结算），本文件只渲染与触发。
 */
import { useCallback, useEffect, useState } from "react";
import { api, type ApiResponse } from "../api";
import { HowTo, fmtDateOfDay } from "../life";

type SkillsView = ApiResponse<typeof api, "getSkills">;
type JobBoardView = ApiResponse<typeof api, "getJobBoard">;
type AgencyView = ApiResponse<typeof api, "getAgencyJobs">;
type BossView = ApiResponse<typeof api, "getBossJobs">;
type FeedView = ApiResponse<typeof api, "getFeedPosts">;
type BusinessView = ApiResponse<typeof api, "getBusiness">;
type CoursesView = ApiResponse<typeof api, "getCourses">;
type Job = BossView["jobs"][number];

/** 剥掉数据里带的 emoji 前缀，列表只留文字（Wave 19 图标一致性） */
const plain = (t: string) => t.replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, "");

export interface WorkAppProps {
  saveId: number;
  busy: boolean;
  act: (fn: () => Promise<string>) => Promise<void>;
}

function JobRow({ job, actionLabel, onAction, busy }: { job: Job; actionLabel: string; onAction: () => void; busy: boolean }) {
  return (
    <div className="meal-row">
      <span className="meal-info">
        <b>
          {job.professionName} · {job.tier}档{job.partTime ? " · 可兼职" : ""}
        </b>
        <em>
          {job.skillName} 需{job.reqSkillLevel}级（你{job.playerSkillLevel}级{job.eligible ? " ✓" : " ✗未达标"}）· 日结 ¥{job.dailyPayMin}–{job.dailyPayMax} · {job.sceneName}
        </em>
      </span>
      <button className="btn-gold small" disabled={busy || !job.eligible} onClick={onAction}>
        {actionLabel}
      </button>
    </div>
  );
}

export function WorkApp({ saveId, busy, act }: WorkAppProps) {
  const [skills, setSkills] = useState<SkillsView | null>(null);
  const [board, setBoard] = useState<JobBoardView | null>(null);
  const [agency, setAgency] = useState<AgencyView | null>(null);
  const [courses, setCourses] = useState<CoursesView | null>(null);
  const [showAllSkills, setShowAllSkills] = useState(false);

  const load = useCallback(async () => {
    const [s, b, a, c] = await Promise.all([
      api.getSkills({ saveId }),
      api.getJobBoard({ saveId }),
      api.getAgencyJobs({ saveId }),
      api.getCourses({ saveId }),
    ]);
    setSkills(s);
    setBoard(b);
    setAgency(a);
    setCourses(c);
  }, [saveId]);

  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  const run = (fn: () => Promise<string>) =>
    act(async () => {
      const msg = await fn();
      await load();
      return msg;
    });

  const emp = skills?.employment ?? null;
  const sortedSkills = [...(skills?.skills ?? [])].sort((a, b) => b.level - a.level || b.exp - a.exp);
  const visibleSkills = showAllSkills ? sortedSkills : sortedSkills.slice(0, 8);

  return (
    <>
      <section className="phone-card">
        <div className="phone-card-title">我的工作</div>
        {!skills && <div className="empty-state">载入中…</div>}
        {skills && !emp && !skills.business && (
          <div className="phone-card-sub">还没有全职工作。在公司/店铺场景挨个问岗、付中介费看单，或去 Boss 直聘投递；也可以先做兼职日结。</div>
        )}
        {emp && (
          <>
            <div className="phone-card-sub">
              {emp.icon} {emp.professionName}（{emp.tier}档）· {emp.sceneName} · 日结 ¥{emp.dailyPayMin}–{emp.dailyPayMax} · 已上岗 {emp.workDays} 天
              {emp.absentStreak > 0 ? ` · 连续缺勤 ${emp.absentStreak} 天（3天开除）` : ""}
            </div>
            <div className="phone-card-sub">{emp.promotionHint}</div>
            <div className="life-btn-row">
              <button
                className="btn-gold"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const r = await api.startShift({ saveId, mode: "employment" });
                    return [r.message, ...r.notifications].join("；");
                  })
                }
              >
                上岗（8小时·日结）
              </button>
              <button
                className="btn-ghost"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const r = await api.resignJob({ saveId });
                    return [r.message, ...r.notifications].join("；");
                  })
                }
              >
                辞职
              </button>
            </div>
          </>
        )}
        {skills?.business && (
          <div className="phone-card-sub">
            正在创业：{skills.business.icon} {skills.business.name}（规模{skills.business.scale} · 员工{skills.business.employees.length}人），去「创业」App 经营。
          </div>
        )}
      </section>

      <section className="phone-card">
        <div className="phone-card-title">当前地点问岗{board ? ` · ${board.sceneName}` : ""}</div>
        <div className="phone-card-sub">{board?.message ?? "正在看…"}</div>
        {board?.jobs.map((job) => (
          <JobRow
            key={job.id}
            job={job}
            busy={busy}
            actionLabel="应聘"
            onAction={() =>
              run(async () => {
                const r = await api.askForJob({ saveId, professionId: job.professionId });
                return [r.message, ...r.notifications].join("；");
              })
            }
          />
        ))}
        {board && board.jobs.some((j) => j.partTime) && (
          <div className="phone-card-sub">可兼职岗位也能直接干一班日结（不入职）：</div>
        )}
        {board?.jobs
          .filter((j) => j.partTime)
          .map((job) => (
            <div key={`pt-${job.id}`} className="meal-row">
              <span className="meal-info">
                <b>兼职 · {job.professionName}</b>
                <em>日结 ¥{job.dailyPayMin}–{job.dailyPayMax} · {job.skillName}熟练度+</em>
              </span>
              <button
                className="btn-ghost small"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const r = await api.startShift({ saveId, mode: "parttime", professionId: job.professionId });
                    return [r.message, ...r.notifications].join("；");
                  })
                }
              >
                干一班
              </button>
            </div>
          ))}
      </section>

      <section className="phone-card">
        <div className="phone-card-title">中介单</div>
        <div className="phone-card-sub">{agency?.message ?? "正在看…"}</div>
        {agency && agency.jobs.length === 0 && (
          <div className="life-btn-row">
            <button
              className="btn-gold"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const r = await api.getAgencyJobs({ saveId, pay: true });
                  setAgency(r);
                  return r.message;
                })
              }
            >
              付 ¥{agency.fee} 解锁今日中介单
            </button>
          </div>
        )}
        {agency?.jobs.map((job) => (
          <JobRow
            key={job.id}
            job={job}
            busy={busy}
            actionLabel="应聘"
            onAction={() =>
              run(async () => {
                const r = await api.askForJob({ saveId, professionId: job.professionId });
                return [r.message, ...r.notifications].join("；");
              })
            }
          />
        ))}
      </section>

      <section className="phone-card">
        <div className="phone-card-title">技能树（36条）</div>
        {visibleSkills.map((s) => (
          <div key={s.id} className="skill-row">
            <div className="skill-head">
              <b>
                {plain(s.name)} Lv{s.level}
              </b>
              <span>
                {s.title}
                {s.nextTitle ? ` → ${s.nextTitle}` : "（满级）"} · {s.professionCount}个职业 · 关联{s.stat}
              </span>
            </div>
            <div className="need-track">
              <span
                className="need-fill"
                style={{ width: `${s.expNext > 0 ? Math.min(100, Math.round((s.exp / s.expNext) * 100)) : 100}%` }}
              />
            </div>
            <div className="phone-card-sub">
              熟练度 {s.exp}/{s.expNext > 0 ? s.expNext : "—"}
            </div>
          </div>
        ))}
        <div className="life-btn-row">
          <button className="chip" onClick={() => setShowAllSkills(!showAllSkills)}>
            {showAllSkills ? "收起" : "展开全部36条"}
          </button>
        </div>
      </section>

      <section className="phone-card">
        <div className="phone-card-title">上课进修</div>
        <div className="phone-card-sub">{courses?.message ?? "正在看…"}</div>
        {courses?.courses.map((c) => (
          <div key={c.id} className="meal-row">
            <span className="meal-info">
              <b>{c.name}</b>
              <em>
                {c.skillName}熟练度 +{c.expGain} · {c.minutes}分钟 · ¥{c.fee}
              </em>
            </span>
            <button
              className="btn-gold small"
              disabled={busy || !courses.atUniversity}
              onClick={() =>
                run(async () => {
                  const r = await api.attendClass({ saveId, courseId: c.id });
                  return [r.message, ...r.notifications].join("；");
                })
              }
            >
              上课
            </button>
          </div>
        ))}
      </section>
    </>
  );
}

export function BossApp({ saveId, busy, act }: WorkAppProps) {
  const [boss, setBoss] = useState<BossView | null>(null);
  const load = useCallback(async () => setBoss(await api.getBossJobs({ saveId })), [saveId]);
  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);
  return (
    <section className="phone-card">
      <div className="phone-card-title">Boss直聘 · 今日岗位{boss ? `（${fmtDateOfDay(boss.day, true)}刷新）` : ""}</div>
      <HowTo>技能达标才能投递；面试看魅力与五维，没过可能收到面试邀约，次日再投成功率更高。</HowTo>
      {!boss && <div className="empty-state">刷新中…</div>}
      {boss?.jobs.map((job) => (
        <JobRow
          key={job.id}
          job={job}
          busy={busy}
          actionLabel="投递"
          onAction={() =>
            act(async () => {
              const r = await api.applyBossJob({ saveId, jobId: job.id });
              await load();
              return [r.message, ...r.notifications].join("；");
            })
          }
        />
      ))}
    </section>
  );
}

const FEED_KIND_LABEL: Record<string, string> = { job: "招工", rent: "招租", roommate: "合租", life: "生活" };

export function FeedApp({ saveId, busy, act }: WorkAppProps) {
  const [feed, setFeed] = useState<FeedView | null>(null);
  useEffect(() => {
    void api
      .getFeedPosts({ saveId })
      .then(setFeed)
      .catch(() => undefined);
  }, [saveId]);
  return (
    <>
      <HowTo>小红书 · 今日帖子{feed ? `（${fmtDateOfDay(feed.day, true)}）` : ""}，招租/合租帖是真实房源，点看房去房门、满意签约。</HowTo>
      {!feed && <div className="empty-state">刷新中…</div>}
      {feed?.posts.map((post) => (
        <section key={post.id} className="phone-card feed-post">
          <div className="phone-card-title">
            <span className={`feed-kind k-${post.kind}`}>{FEED_KIND_LABEL[post.kind] ?? post.kind}</span> {post.title}
          </div>
          <div className="phone-card-sub">{post.text}</div>
          <div className="phone-card-sub">
            {post.author}
            {post.sceneName ? ` · ${post.sceneName}` : ""}
            {post.price ? ` · ¥${post.price}` : ""}
          </div>
          {post.listingId && (
            <div className="life-btn-row">
              <button
                className="btn-gold small"
                disabled={busy}
                onClick={() =>
                  act(async () => {
                    const r = await api.viewRental({ saveId, listingId: post.listingId });
                    return [r.message, ...r.notifications].join("；");
                  })
                }
              >
                去看房
              </button>
              <button
                className="btn-ghost small"
                disabled={busy}
                onClick={() =>
                  act(async () => {
                    const r = await api.signLease({ saveId, listingId: post.listingId, months: 1 });
                    return [r.message, ...r.notifications].join("；");
                  })
                }
              >
                押一付一签约（须在房门前）
              </button>
            </div>
          )}
        </section>
      ))}
    </>
  );
}

export function BusinessApp({ saveId, busy, act }: WorkAppProps) {
  const [data, setData] = useState<BusinessView | null>(null);
  const [skillId, setSkillId] = useState<string>("");
  const load = useCallback(
    async (sid?: string) => setData(await api.getBusiness({ saveId, ...(sid ? { skillId: sid } : {}) })),
    [saveId],
  );
  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  const run = (fn: () => Promise<string>) =>
    act(async () => {
      const msg = await fn();
      await load(skillId || undefined);
      return msg;
    });

  const biz = data?.business ?? null;
  return (
    <>
      {biz && (
        <section className="phone-card">
          <div className="phone-card-title">
            {biz.icon} {biz.name} · {biz.scaleName}
          </div>
          <div className="phone-card-sub">
            {biz.sceneName} · 规模{biz.scale} · 分店{biz.branches} · 品类{biz.categories} · {biz.online ? "已开线上渠道" : "未开线上"} · 口碑{biz.reputation}
          </div>
          <div className="phone-card-sub">
            昨日营收 ¥{biz.lastRevenue} · 利润 ¥{biz.lastProfit} · 累计利润 ¥{biz.totalProfit} · 每日固定成本 ¥{biz.dailyCost}
            {biz.lossStreak > 0 ? ` · 连续亏损 ${biz.lossStreak} 天（7天倒闭）` : ""}
          </div>
          <div className="phone-card-sub">
            员工 {biz.employees.length} 人
            {biz.employees.map((e) => ` · ${e.name}（${e.professionName} ¥${e.dailyWage}/天）`).join("")}
          </div>
          <div className="life-btn-row">
            <button
              className="btn-gold"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const r = await api.startShift({ saveId, mode: "business" });
                  return [r.message, ...r.notifications].join("；");
                })
              }
            >
              亲自经营一班
            </button>
            <button
              className="btn-ghost"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const r = await api.hireEmployee({ saveId });
                  return [r.message, ...r.notifications].join("；");
                })
              }
            >
              招聘员工
            </button>
          </div>
          <div className="life-btn-row">
            {(
              [
                ["scale", `扩规模 ¥${biz.expandCosts.scale}`],
                ["branch", `开分店 ¥${biz.expandCosts.branch}`],
                ["category", `上新品类 ¥${biz.expandCosts.category}`],
                ["online", `线上渠道 ¥${biz.expandCosts.online}`],
              ] as const
            ).map(([kind, label]) => (
              <button
                key={kind}
                className="chip"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const r = await api.expandBusiness({ saveId, kind });
                    return [r.message, ...r.notifications].join("；");
                  })
                }
              >
                {label}
              </button>
            ))}
            <button
              className="chip danger"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const r = await api.closeBusiness({ saveId });
                  return [r.message, ...r.notifications].join("；");
                })
              }
            >
              关店清算
            </button>
          </div>
        </section>
      )}

      {!biz && (
        <>
          <section className="phone-card">
            <div className="phone-card-title">选技能树</div>
            <HowTo>352个职业都能创业：摆摊只要三轮车+设备+熟练度，电商要办公室/住房+电脑，开店要租金装修证照。条件不满足的会标明去哪补。</HowTo>
            <div className="skill-chip-wrap">
              <button
                className={`chip ${skillId === "" ? "on" : ""}`}
                onClick={() => {
                  setSkillId("");
                  void load().catch(() => undefined);
                }}
              >
                全部入门项目
              </button>
              {data?.skills.map((s) => (
                <button
                  key={s.id}
                  className={`chip ${skillId === s.id ? "on" : ""}`}
                  onClick={() => {
                    setSkillId(s.id);
                    void load(s.id).catch(() => undefined);
                  }}
                >
                  {s.icon} {s.name} Lv{s.level}
                </button>
              ))}
            </div>
          </section>

          {data && data.shopItems.length > 0 && (
            <section className="phone-card">
              <div className="phone-card-title">创业物资（买了进背包）</div>
              {data.shopItems.map((item) => (
                <div key={item.itemId} className="meal-row">
                  <span className="meal-info">
                    <b>
                      {item.name} ¥{item.price}
                      {item.owned ? "（已有）" : ""}
                    </b>
                    <em>{item.hint}</em>
                  </span>
                  <button
                    className="btn-gold small"
                    disabled={busy || item.owned}
                    onClick={() =>
                      run(async () => {
                        const r = await api.buyItem({ saveId, itemId: item.itemId });
                        return [r.message, ...r.notifications].join("；");
                      })
                    }
                  >
                    买
                  </button>
                </div>
              ))}
            </section>
          )}

          {!data && <div className="empty-state">载入中…</div>}
          {data?.projects.map((proj) => (
            <section key={proj.professionId} className="phone-card">
              <div className="phone-card-title">
                {proj.name} · {proj.tier}档 · 启动金 ¥{proj.startupCost}
              </div>
              <div className="phone-card-sub">
                {proj.desc} 预期日营收 ¥{proj.expectedDailyMin}–{proj.expectedDailyMax}（有亏损概率）
              </div>
              {proj.requirements.map((req) => (
                <div key={req.key} className={`req-row ${req.met ? "met" : "unmet"}`}>
                  <span>{req.met ? "✓" : "✗"}</span>
                  <span>
                    {req.label}
                    {!req.met && <em> — {req.hint}</em>}
                  </span>
                </div>
              ))}
              <div className="life-btn-row">
                <button
                  className="btn-gold"
                  disabled={busy || !proj.eligible}
                  onClick={() =>
                    run(async () => {
                      const r = await api.startBusiness({ saveId, professionId: proj.professionId });
                      return [r.message, ...r.notifications].join("；");
                    })
                  }
                >
                  {proj.eligible ? "开始创业" : "条件未满足"}
                </button>
              </div>
            </section>
          ))}
        </>
      )}
    </>
  );
}
