import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./history.css";

export default function History() {
  const navigate = useNavigate();

  const [user] = useState({
    name: "김예린님",
    grade: "고1",
    course: "공통수학(현행)",
  });
  const [concepts, setConcepts] = useState([]);
  const [related, setRelated] = useState([]);
  const [roadmap, setRoadmap] = useState([]);
  const [rmOpen, setRmOpen] = useState({});
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const tabs = useMemo(
    () => [
      { key: "dashboard", label: "내 학습", path: "/" },
      { key: "upload", label: "학습하기", path: "/upload" },
      { key: "history", label: "학습기록", path: "/history" },
    ],
    [],
  );

  const statusFromProgress = (p) =>
    p >= 100 ? "완료" : p > 0 ? "진행중" : "예정";

  const makeCard = (c) => ({
    id: c.name,
    concept: c.name,
    unit: c.unit || "기타",
    status: statusFromProgress(Number(c.progress || 0)),
    progress: Number(c.progress || 0),
    last: c.last || "-",
  });

  const buildRoadmap = (all) => {
    const unitMap = new Map();
    all.forEach((x) => {
      const unit = x.unit || "기타";
      if (!unitMap.has(unit)) unitMap.set(unit, []);
      unitMap.get(unit).push(x);
    });

    const items = Array.from(unitMap.entries()).map(([unit, arr]) => {
      const avg = arr.length
        ? Math.round(
            arr.reduce((a, v) => a + (v.progress || 0), 0) / arr.length,
          )
        : 0;
      const status = statusFromProgress(avg);
      const children = arr
        .slice()
        .sort((a, b) => (b.progress || 0) - (a.progress || 0))
        .map((x) => x.concept);

      return {
        id: unit,
        title: unit,
        status,
        open: status !== "예정",
        children,
      };
    });

    items.sort((a, b) => {
      const w = (s) => (s === "완료" ? 0 : s === "진행중" ? 1 : 2);
      const aw = w(a.status);
      const bw = w(b.status);
      if (aw !== bw) return aw - bw;
      return a.title.localeCompare(b.title);
    });

    return items;
  };

  useEffect(() => {
    const run = async () => {
      setLoading(true);
      setErrorMsg("");
      try {
        const res = await fetch("http://localhost:4000/api/history");
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok)
          throw new Error(data?.error || `서버 오류 (${res.status})`);

        const current = Array.isArray(data.current) ? data.current : [];
        const rel = Array.isArray(data.related) ? data.related : [];

        const currentCards = current.map(makeCard);
        const relatedCards = rel.map(makeCard);

        setConcepts(currentCards);
        setRelated(relatedCards);

        const rm = buildRoadmap([...currentCards, ...relatedCards]);
        setRoadmap(rm);
        setRmOpen(Object.fromEntries(rm.map((x) => [x.id, !!x.open])));
      } catch (e) {
        setErrorMsg(e?.message || String(e));
      } finally {
        setLoading(false);
      }
    };
    run();
  }, []);

  const toggle = (id) => setRmOpen((p) => ({ ...p, [id]: !p[id] }));

  const onConceptClick = (c) =>
    navigate("/practice", { state: { concept: c.concept } });

  return (
    <div className="page">
      <div className="nav">
        <div className="navInner">
          <div
            className="brand"
            onClick={() => navigate("/")}
            role="button"
            tabIndex={0}
          >
            <div className="brandName">MATH</div>
          </div>

          <div className="menu">
            {tabs.map((t) => (
              <button
                key={t.key}
                className={`menuItem ${t.key === "history" ? "active" : ""}`}
                onClick={() => navigate(t.path)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="user">
            <div className="avatar">{user.name?.[0] ?? "U"}</div>
            <div className="userText">
              <div className="userName">{user.name}</div>
              <div className="userMeta">{user.grade}</div>
            </div>
          </div>
        </div>
      </div>

      <main className="container">
        <header className="head">
          <div>
            <h1 className="title">나의 학습 기록</h1>
            <div className="sub">
              {user.grade} · {user.course}
            </div>
          </div>
        </header>

        {loading ? <div className="empty">불러오는 중...</div> : null}
        {errorMsg ? <div className="empty">오류: {errorMsg}</div> : null}

        {!loading && !errorMsg ? (
          <section className="grid">
            <div className="col">
              <div className="card">
                <div className="cardHead">
                  <div className="cardTitle">현행 개념</div>
                  <div className="legend">
                    <span className="dot ok" /> 완료
                    <span className="dot mid" /> 진행중
                    <span className="dot todo" /> 예정
                  </div>
                </div>
                <div className="list">
                  {concepts.map((x) => (
                    <ConceptCard
                      key={x.id}
                      item={x}
                      onClick={() => onConceptClick(x)}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="col">
              <div className="card">
                <div className="cardHead">
                  <div className="cardTitle">연계 개념</div>
                  <div className="pill">단원 · 개념</div>
                </div>
                <div className="list">
                  {related.map((x) => (
                    <ConceptCard
                      key={x.id}
                      item={x}
                      onClick={() => onConceptClick(x)}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="col right">
              <div className="card">
                <div className="cardHead">
                  <div className="cardTitle">학습 로드맵</div>
                </div>

                <div className="roadWrap">
                  {roadmap.map((r) => (
                    <div key={r.id} className="roadItem">
                      <button className="roadTop" onClick={() => toggle(r.id)}>
                        <div className="roadLeft">
                          <span
                            className={`statusDot ${statusClass(r.status)}`}
                          />
                          <div className="roadTitle">{r.title}</div>
                          <span
                            className={`statusPill ${statusClass(r.status)}`}
                          >
                            {r.status}
                          </span>
                        </div>
                        <div className={`chev ${rmOpen[r.id] ? "open" : ""}`}>
                          ⌄
                        </div>
                      </button>

                      {rmOpen[r.id] ? (
                        <ul className="roadList">
                          {r.children.map((c) => (
                            <li
                              key={c}
                              onClick={() =>
                                navigate("/practice", { state: { concept: c } })
                              }
                            >
                              {c}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        ) : null}

        <footer className="footer">
          <span>© 2026 CONNEPT. All rights reserved.</span>
          <span className="footerLinks">
            이용약관 · 개인정보처리방침 · 쿠키 정책
          </span>
        </footer>
      </main>
    </div>
  );
}

function ConceptCard({ item, onClick }) {
  return (
    <div className="conceptCard" onClick={onClick} role="button" tabIndex={0}>
      <div className="conceptTop">
        <div className="conceptName">{item.concept}</div>
        <span className={`pillSmall ${statusClass(item.status)}`}>
          {item.status}
        </span>
      </div>

      <div className="conceptMeta">
        <div className="metaRow">
          <span className="metaLabel">{item.unit}</span>
        </div>

        <div className="progressRow">
          <div className="bar">
            <div className="barFill" style={{ width: `${item.progress}%` }} />
          </div>
          <div className="pct">{item.progress}%</div>
        </div>

        <div className="lastRow">
          <span className="metaLabel">최근 학습:</span>
          <span className="metaValue">{item.last}</span>
        </div>
      </div>
    </div>
  );
}

function statusClass(status) {
  if (status === "완료") return "ok";
  if (status === "진행중") return "mid";
  return "todo";
}
