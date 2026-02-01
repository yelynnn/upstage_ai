// src/pages/Dashboard.jsx
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./dashboard.css";

export default function Dashboard() {
  const navigate = useNavigate();

  const user = useMemo(
    () => ({
      name: "김예린님",
      grade: "고1",
      course: "공통수학(현행)",
      streakDays: 5,
      streakProgress: 5,
      todaySolved: 45,
      gapConceptsToday: 4,
      studyMinutes: 135,
      goalRate: 83,
    }),
    [],
  );

  const contents = useMemo(
    () => [
      {
        id: "c1",
        tag: "AI 학습 진단 기반",
        title: "지수함수의 그래프",
        count: 10,
        eta: 25,
        level: 3,
      },
      {
        id: "c2",
        tag: "공백 개념 학습",
        title: "로그의 성질",
        count: 8,
        eta: 20,
        level: 2,
      },
      {
        id: "c3",
        tag: "디지털 학습",
        title: "함수의 최대·최소(기초)",
        count: 6,
        eta: 15,
        level: 2,
      },
      {
        id: "c4",
        tag: "AI 추천",
        title: "연립방정식과 치환",
        count: 10,
        eta: 25,
        level: 3,
      },
    ],
    [],
  );

  const gaps = useMemo(
    () => [
      {
        id: "g1",
        concept: "로그의 성질",
        learned: 3,
        totalMin: 42,
        accuracy: 97,
        score: 100,
        tone: "purple",
      },
      {
        id: "g2",
        concept: "함수의 그래프 해석",
        learned: 1,
        totalMin: 22,
        accuracy: 79,
        score: 50,
        tone: "yellow",
      },
      {
        id: "g3",
        concept: "지수법칙",
        learned: 2,
        totalMin: 32,
        accuracy: 97,
        score: 100,
        tone: "purple",
      },
      {
        id: "g4",
        concept: "최대·최소(기초)",
        learned: 3,
        totalMin: 42,
        accuracy: 97,
        score: 85,
        tone: "green",
      },
      {
        id: "g5",
        concept: "합성함수/역함수(기초)",
        learned: 1,
        totalMin: 15,
        accuracy: 88,
        score: 10,
        tone: "red",
      },
      {
        id: "g6",
        concept: "경우의 수(기초)",
        learned: 2,
        totalMin: 28,
        accuracy: 90,
        score: 50,
        tone: "yellow",
      },
    ],
    [],
  );

  const [selectedConcept, setSelectedConcept] = useState(
    gaps[1]?.concept ?? gaps[0]?.concept ?? "",
  );

  return (
    <div className="page">
      <nav className="nav">
        <div className="navInner">
          <button className="brand" onClick={() => navigate("/")}>
            {/* <span className="logo">C</span> */}
            <span className="brandName">MATH</span>
          </button>

          <div className="tabs">
            <button className="tab tabActive" onClick={() => navigate("/")}>
              내 학습
            </button>
            <button className="tab" onClick={() => navigate("/upload")}>
              학습하기
            </button>
            <button className="tab" onClick={() => navigate("/history")}>
              학습기록
            </button>
          </div>

          <div className="user">
            <span className="avatar">{user.name?.[0] ?? "U"}</span>
            <span className="userMeta">
              <b className="userName">{user.name}</b>
              <span className="userGrade">{user.grade}</span>
            </span>
          </div>
        </div>
      </nav>

      <main className="container">
        <header className="hero">
          <div>
            <div className="heroTitle">
              안녕하세요, <span className="accent">{user.name}</span>
            </div>
            <div className="heroSub">
              {user.grade} · {user.course} · 오늘도 차근차근 학습해볼까요?
            </div>
          </div>

          <button
            className="btn btnPrimary"
            onClick={() => navigate("/upload")}
          >
            학습하기
          </button>
        </header>

        <section className="kpis">
          <div className="card kpi">
            <div className="kpiLabel">연속 학습</div>
            <div className="kpiValue">
              <b>{user.streakDays}</b>일차
            </div>
            <div className="streak">
              {Array.from({ length: 7 }).map((_, i) => (
                <span
                  key={i}
                  className={i < user.streakProgress ? "stDot on" : "stDot"}
                />
              ))}
            </div>
          </div>

          <div className="card kpi">
            <div className="kpiLabel">오늘 완료한 문제</div>
            <div className="kpiValue">
              <b>{user.todaySolved}</b>문제
            </div>
            <div className="kpiHint">목표 대비 진행</div>
          </div>

          <div className="card kpi">
            <div className="kpiLabel">오늘 학습한 공백 개념</div>
            <div className="kpiValue">
              <b>{user.gapConceptsToday}</b>개념
            </div>
            <div className="kpiHint">오늘 보완 추천</div>
          </div>

          <div className="card kpi">
            <div className="kpiLabel">학습 시간</div>
            <div className="kpiValue">
              <b>{formatMinutes(user.studyMinutes)}</b>
            </div>
            <div className="kpiHint">집중 학습</div>
          </div>

          <div className="card kpi">
            <div className="kpiLabel">일일 목표 달성률</div>
            <div className="kpiValue">
              <b>{user.goalRate}</b>%
            </div>
            <div className="bar">
              <div className="barFill" style={{ width: `${user.goalRate}%` }} />
            </div>
          </div>
        </section>

        <section className="section">
          <div className="sectionTitle">오늘 준비된 학습 콘텐츠</div>
          <div className="sectionSub">
            AI 진단/공백 개념 기반 추천(목데이터)
          </div>

          <div className="contentGrid">
            {contents.map((c) => (
              <div key={c.id} className="card content">
                <div className="contentHead">
                  <div className="contentIcon">📘</div>
                  <div className="pill">{c.tag}</div>
                </div>

                <div className="contentName">{c.title}</div>

                <div className="contentMeta">
                  <span>문제 {c.count}개</span>
                  <span>예상 {c.eta}분</span>
                </div>

                <div className="contentFoot">
                  <div className="stars">{renderStarsText(c.level)}</div>
                  <button
                    className="btn btnSmall btnPrimary"
                    onClick={() => navigate("/upload")}
                  >
                    학습하기
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="section" style={{ marginTop: 18 }}>
          <div className="sectionTitle">공백 개념 해소율</div>
          <div className="sectionSub">
            오답 기반 공백 개념을 하나씩 채워나가요
          </div>

          <div className="gapGrid">
            {gaps.map((g) => (
              <button
                key={g.id}
                className={`card gap ${g.concept === selectedConcept ? "gapActive" : ""}`}
                onClick={() => setSelectedConcept(g.concept)}
              >
                <div className="gapHead">
                  <div className="gapConcept">{g.concept}</div>
                  <ProgressRing value={g.score} tone={g.tone} />
                </div>

                <div className="gapMeta">
                  <div className="row">
                    <span>개념학습</span>
                    <b>{g.learned}회</b>
                  </div>
                  <div className="row">
                    <span>학습시간</span>
                    <b>{g.totalMin}분</b>
                  </div>
                  <div className="row">
                    <span>정답률</span>
                    <b>{g.accuracy}%</b>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>

        <footer className="footer">
          <span>© 2026. All rights reserved.</span>
          <span className="footerLinks">
            이용약관 · 개인정보처리방침 · 쿠키 정책
          </span>
        </footer>
      </main>
    </div>
  );
}

function ProgressRing({ value = 0, tone = "purple" }) {
  const size = 90;
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = clamp(value, 0, 100);
  const dash = (v / 100) * c;

  return (
    <div className={`ring ring_${tone}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          className="ringTrack"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          strokeDasharray={`${dash} ${c - dash}`}
          className="ringValue"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        <text x="50%" y="56%" textAnchor="middle" className="ringText">
          {Math.round(v)}
        </text>
      </svg>
    </div>
  );
}

function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

function formatMinutes(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}시간 ${m}분` : `${m}분`;
}

function renderStarsText(level) {
  const full = clamp(level, 0, 5);
  return Array.from({ length: 5 })
    .map((_, i) => (i < full ? "★" : "☆"))
    .join("");
}
