import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./upload.css";

export default function Upload() {
  const navigate = useNavigate();

  const [problemFile, setProblemFile] = useState(null);
  const [solutionFile, setSolutionFile] = useState(null);
  const [correctAnswer, setCorrectAnswer] = useState("");
  const [studentAnswer, setStudentAnswer] = useState("");

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const canAnalyze =
    !!problemFile &&
    correctAnswer.trim().length > 0 &&
    studentAnswer.trim().length > 0;

  const onAnalyze = async () => {
    if (!canAnalyze || loading) return;

    setLoading(true);
    setErrorMsg("");
    setResult(null);

    try {
      const fd = new FormData();
      fd.append("problem", problemFile);
      if (solutionFile) fd.append("solution", solutionFile);
      fd.append("correctAnswer", correctAnswer);
      fd.append("studentAnswer", studentAnswer);

      const res = await fetch("http://localhost:4000/api/analyze", {
        method: "POST",
        body: fd,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || `서버 오류 (${res.status})`);
      }

      const isCorrect = !!data.isCorrect;
      const aj = data.analysis_json || {};
      const extracted = data.extracted || {};

      const linked = Array.isArray(aj.linked_concepts)
        ? aj.linked_concepts
        : [];
      const roadmap = Array.isArray(aj.roadmap_20min) ? aj.roadmap_20min : [];

      const summaryLines = [
        aj.one_line_summary,
        aj.problem_brief,
        aj.what_it_asks ? `요구: ${aj.what_it_asks}` : "",
        aj.what_you_did_well ? `잘한 점: ${aj.what_you_did_well}` : "",
        aj.likely_gap ? `다음 학습 포인트: ${aj.likely_gap}` : "",
      ].filter(Boolean);

      const nextResult = {
        isCorrect,
        summary: summaryLines.join("\n"),
        weakConcepts: linked.length ? linked : ["연계 개념 생성 실패"],
        roadmap: roadmap.length ? roadmap : ["로드맵 생성 실패"],
      };

      setResult(nextResult);

      fetch("http://localhost:4000/api/attempt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isCorrect,
          oneLine: aj.one_line_summary || "",
          unitHint:
            extracted.curriculum_unit || extracted.grade_band || "unknown",
          linkedConcepts: linked,
          roadmap,
        }),
      }).catch(() => {});
    } catch (e) {
      setErrorMsg(e?.message || String(e));
    } finally {
      setLoading(false);
    }
  };

  const onReset = () => {
    setProblemFile(null);
    setSolutionFile(null);
    setCorrectAnswer("");
    setStudentAnswer("");
    setResult(null);
    setErrorMsg("");
    setLoading(false);
  };

  return (
    <div className="upPage">
      <div className="upHeader">
        <div>
          <h1 className="upTitle">문제 업로드 · 풀이 분석</h1>
          <p className="upSub">
            문제 파일과 정답/내답, (선택) 풀이과정 이미지를 올리면 분석 결과를
            제공합니다.
          </p>
        </div>
        <div className="upActions">
          <button className="btn btnGhost" onClick={() => navigate("/")}>
            대시보드로
          </button>
        </div>
      </div>

      <div className="upGrid">
        <section className="card upCard">
          <div className="cardTitle">입력</div>

          <div className="field">
            <label className="label">문제 파일 (PDF/이미지)</label>
            <input
              className="file"
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              onChange={(e) => setProblemFile(e.target.files?.[0] ?? null)}
            />
            <div className="hint">
              {problemFile
                ? `선택됨: ${problemFile.name}`
                : "문제 이미지는 선명할수록 좋아요."}
            </div>
          </div>

          <div className="field">
            <label className="label">정답</label>
            <input
              className="input"
              value={correctAnswer}
              onChange={(e) => setCorrectAnswer(e.target.value)}
              placeholder="예: ② 또는 7 또는 x=2"
            />
          </div>

          <div className="field">
            <label className="label">내 답</label>
            <input
              className="input"
              value={studentAnswer}
              onChange={(e) => setStudentAnswer(e.target.value)}
              placeholder="예: 0.866"
            />
          </div>

          <div className="field">
            <label className="label">풀이과정 이미지 (선택)</label>
            <input
              className="file"
              type="file"
              accept=".png,.jpg,.jpeg"
              onChange={(e) => setSolutionFile(e.target.files?.[0] ?? null)}
            />
            <div className="hint">
              {solutionFile
                ? `선택됨: ${solutionFile.name}`
                : "풀이과정을 올리면 분석 정확도가 올라갑니다."}
            </div>
          </div>

          <div className="btnRow">
            <button
              className="btn btnPrimary"
              disabled={!canAnalyze || loading}
              onClick={onAnalyze}
            >
              {loading ? "분석 중..." : "분석하기"}
            </button>
            <button
              className="btn btnGhost"
              onClick={onReset}
              disabled={loading}
            >
              초기화
            </button>
          </div>

          {!canAnalyze && (
            <div className="warn">* 문제 파일 + 정답 + 내 답은 필수입니다.</div>
          )}
          {errorMsg && <div className="warn">오류: {errorMsg}</div>}
        </section>

        <section className="card upCard">
          <div className="cardTitle">분석 결과(요약)</div>

          {!result ? (
            <div className="empty">
              아직 분석 전입니다. 입력 후 분석하기를 눌러주세요.
            </div>
          ) : (
            <>
              <div
                className={`resultBanner ${result.isCorrect ? "ok" : "bad"}`}
              >
                <div className="resultBadge">
                  {result.isCorrect ? "정답" : "오답"}
                </div>
                <div className="resultText">{result.summary}</div>
              </div>

              <div className="panel">
                <div className="panelTitle">이 문제의 연계 개념</div>
                <div className="chips">
                  {result.weakConcepts.map((c) => (
                    <button
                      key={c}
                      className="chip chipBtn"
                      onClick={() =>
                        navigate("/practice", { state: { concept: c } })
                      }
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div className="panel">
                <div className="panelTitle">추천 로드맵</div>
                <ol className="roadmap">
                  {result.roadmap.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </div>

              <div className="btnRow">
                <button
                  className="btn btnPrimary"
                  onClick={() => {
                    const c = result.weakConcepts?.[0];
                    if (c) navigate("/practice", { state: { concept: c } });
                    else navigate("/practice");
                  }}
                >
                  연관 문제 풀기
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
