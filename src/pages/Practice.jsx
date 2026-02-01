import { useEffect, useMemo, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import "./practice.css";

export default function Practice() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const concept = state?.concept || "로그의 성질";

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [problems, setProblems] = useState([]);
  const [conceptSummary, setConceptSummary] = useState("");
  const [checkpoints, setCheckpoints] = useState([]);
  const [tips, setTips] = useState([]);

  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");

  const title = "연관 문제 풀이";
  const subtitle = "부족 개념 기반 추천 문제";

  const score = useMemo(() => {
    if (!submitted) return null;
    let correct = 0;
    for (const p of problems) {
      const a = (answers[p.id] ?? "").trim();
      const b = (p.answer ?? "").trim();
      if (a === b) correct += 1;
    }
    return { correct, total: problems.length };
  }, [submitted, answers, problems]);

  const setAnswer = (id, value) =>
    setAnswers((prev) => ({ ...prev, [id]: value }));

  const resetAnswers = (ps) => {
    setAnswers(Object.fromEntries((ps || []).map((p) => [p.id, ""])));
    setSubmitted(false);
    setSaveMsg("");
  };

  useEffect(() => {
    const run = async () => {
      setLoading(true);
      setErrorMsg("");
      setProblems([]);
      setConceptSummary("");
      setCheckpoints([]);
      setTips([]);
      setAnswers({});
      setSubmitted(false);
      setSaving(false);
      setSaveMsg("");

      try {
        const res = await fetch("http://localhost:4000/api/related", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ concept }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok)
          throw new Error(data?.error || `서버 오류 (${res.status})`);

        const ps = Array.isArray(data.problems) ? data.problems : [];
        const normalized = ps
          .filter((p) => p && p.id && p.type && p.question && p.answer)
          .map((p) => ({
            id: String(p.id),
            type: String(p.type),
            concept,
            question: String(p.question),
            choices: Array.isArray(p.choices)
              ? p.choices.map(String)
              : undefined,
            answer: String(p.answer),
          }));

        setProblems(normalized);
        setAnswers(Object.fromEntries(normalized.map((p) => [p.id, ""])));

        setConceptSummary(String(data.concept_summary || ""));
        setCheckpoints(
          Array.isArray(data.checkpoints)
            ? data.checkpoints.map(String).slice(0, 3)
            : [],
        );
        setTips(
          Array.isArray(data.tips) ? data.tips.map(String).slice(0, 2) : [],
        );
      } catch (e) {
        setErrorMsg(e?.message || String(e));
      } finally {
        setLoading(false);
      }
    };

    run();
  }, [concept]);

  const submitAndSave = async () => {
    if (loading || problems.length === 0 || saving) return;

    const total = problems.length;
    let correct = 0;
    for (const p of problems) {
      const a = (answers[p.id] ?? "").trim();
      const b = (p.answer ?? "").trim();
      if (a === b) correct += 1;
    }

    setSubmitted(true);
    setSaving(true);
    setSaveMsg("");

    try {
      const res = await fetch("http://localhost:4000/api/practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ concept, correct, total }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok)
        throw new Error(data?.error || `서버 오류 (${res.status})`);

      const p = typeof data.progress === "number" ? data.progress : null;
      const st = data.status ? String(data.status) : "";
      setSaveMsg(
        p === null
          ? "기록이 반영되었습니다."
          : `기록 반영 완료 · 진행률 ${p}% · ${st}`,
      );
    } catch (e) {
      setSaveMsg(`기록 반영 실패: ${e?.message || String(e)}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="prPage">
      <div className="prTop">
        <div
          className="prBrand"
          onClick={() => navigate("/")}
          role="button"
          tabIndex={0}
        >
          <div className="prBrandName">MATH</div>
        </div>

        <div className="prRight">
          <button className="btn btnGhost" onClick={() => navigate("/upload")}>
            문제 분석으로
          </button>
          <button className="btn btnGhost" onClick={() => navigate("/")}>
            대시보드
          </button>
          <button className="btn btnGhost" onClick={() => navigate("/history")}>
            학습기록
          </button>
        </div>
      </div>

      <div className="prContainer">
        <header className="prHeader">
          <div>
            <h1 className="prTitle">{title}</h1>
            <p className="prSub">{subtitle}</p>
          </div>

          <div className="prFocus">
            <div className="pill">집중 개념</div>
            <div className="focusConcept">{concept}</div>
          </div>
        </header>

        <section className="grid">
          <div className="left">
            <div className="block card">
              <div className="blockHead">
                <div className="blockTitle">추천 문제</div>
                <div className="blockSub">
                  {loading ? (
                    <span className="mutedSmall">문제 생성 중...</span>
                  ) : submitted ? (
                    <span
                      className={
                        score?.correct === score?.total ? "score ok" : "score"
                      }
                    >
                      점수: {score?.correct}/{score?.total}
                    </span>
                  ) : (
                    <span className="mutedSmall">
                      답을 입력하고 제출해보세요
                    </span>
                  )}
                </div>
              </div>

              {errorMsg ? (
                <div className="errorBox">
                  오류: {errorMsg}
                  <div className="btnRow" style={{ marginTop: 10 }}>
                    <button
                      className="btn btnGhost"
                      onClick={() => navigate("/upload")}
                    >
                      돌아가기
                    </button>
                  </div>
                </div>
              ) : null}

              {!errorMsg && !loading && problems.length === 0 ? (
                <div className="emptyBox">생성된 문제가 없습니다.</div>
              ) : null}

              <div className="list">
                {problems.map((p, idx) => {
                  const given = answers[p.id] ?? "";
                  const isCorrect =
                    submitted && given.trim() === (p.answer ?? "").trim();

                  return (
                    <div
                      key={p.id}
                      className={`qCard ${submitted ? (isCorrect ? "qOk" : "qBad") : ""}`}
                    >
                      <div className="qTop">
                        <div className="qIndex">문제 {idx + 1}</div>
                        <div className="qMeta">
                          <span className="badge">{p.type}</span>
                          <span className="tag">{concept}</span>
                        </div>
                      </div>

                      <div className="qText">{p.question}</div>

                      {p.choices?.length ? (
                        <div className="choices">
                          {p.choices.map((c) => {
                            const active = given === c;
                            return (
                              <button
                                key={c}
                                className={`choice ${active ? "choiceActive" : ""}`}
                                onClick={() => setAnswer(p.id, c)}
                                disabled={submitted || saving}
                              >
                                {c}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="answerRow">
                          <input
                            className="input"
                            value={given}
                            onChange={(e) => setAnswer(p.id, e.target.value)}
                            placeholder="답을 입력하세요"
                            disabled={submitted || saving}
                          />
                        </div>
                      )}

                      {submitted ? (
                        <div className="feedbackRow">
                          <div
                            className={`fbBadge ${isCorrect ? "fbOk" : "fbBad"}`}
                          >
                            {isCorrect ? "정답" : "오답"}
                          </div>
                          <div className="fbText">
                            정답: <b>{p.answer}</b>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              <div className="btnRow">
                {!submitted ? (
                  <button
                    className="btn btnPrimary"
                    onClick={submitAndSave}
                    disabled={loading || problems.length === 0 || saving}
                  >
                    {saving ? "저장 중..." : "제출하기"}
                  </button>
                ) : (
                  <button
                    className="btn btnPrimary"
                    onClick={() => resetAnswers(problems)}
                    disabled={loading || saving}
                  >
                    다시 풀기
                  </button>
                )}

                <button
                  className="btn btnGhost"
                  onClick={() => navigate("/upload")}
                  disabled={loading || saving}
                >
                  다른 문제 분석하기
                </button>

                <button
                  className="btn btnGhost"
                  onClick={() => navigate("/history")}
                  disabled={loading || saving}
                >
                  학습기록 보기
                </button>
              </div>

              {saveMsg ? (
                <div className="mutedSmall" style={{ marginTop: 10 }}>
                  {saveMsg}
                </div>
              ) : null}
            </div>
          </div>

          <aside className="right">
            <div className="card side">
              <div className="sideTitle">개념 요약</div>
              <div className="sideConcept">{concept}</div>

              <div className="sideText">
                {loading
                  ? "요약 생성 중..."
                  : conceptSummary || "요약을 생성하지 못했습니다."}
              </div>

              <div className="sideList">
                <div className="sideItem">
                  <div className="sideItemTitle">체크포인트</div>
                  <ul>
                    {(checkpoints.length
                      ? checkpoints
                      : ["(체크포인트 없음)"]
                    ).map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </div>

                <div className="sideItem">
                  <div className="sideItemTitle">풀이 팁</div>
                  <ul>
                    {(tips.length ? tips : ["(팁 없음)"]).map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </aside>
        </section>

        <footer className="footer">
          <span>© 2026. All rights reserved.</span>
          <span className="footerLinks">
            이용약관 · 개인정보처리방침 · 쿠키 정책
          </span>
        </footer>
      </div>
    </div>
  );
}
