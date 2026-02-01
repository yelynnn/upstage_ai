import express from "express";
import cors from "cors";
import multer from "multer";
import dotenv from "dotenv";
import { promises as fs } from "fs";
import path from "path";

const DATA_PATH = path.join(process.cwd(), "data", "data.json");

let writeQueue = Promise.resolve();

async function readDB() {
  const raw = await fs.readFile(DATA_PATH, "utf-8");
  return JSON.parse(raw);
}

async function writeDB(next) {
  writeQueue = writeQueue.then(async () => {
    await fs.writeFile(DATA_PATH, JSON.stringify(next, null, 2), "utf-8");
  });
  return writeQueue;
}

function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}.${m}.${dd}`;
}

function statusFromProgress(p) {
  if (p >= 100) return "완료";
  if (p > 0) return "진행중";
  return "예정";
}

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const upload = multer({ storage: multer.memoryStorage() });

app.get("/health", (req, res) => res.json({ ok: true }));

app.get("/api/ping-solar", async (req, res) => {
  try {
    const apiKey = process.env.UPSTAGE_API_KEY;
    const solarModel = process.env.SOLAR_MODEL || "solar-pro3-260126";
    const url = "https://api.upstage.ai/v1/solar/chat/completions";

    const body = {
      model: solarModel,
      messages: [{ role: "user", content: "ping" }],
      temperature: 0.0,
    };

    const resp = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const text = await resp.text();
    res.status(resp.status).send(text);
  } catch (e) {
    res.status(500).json({ ok: false, error: e?.message || String(e) });
  }
});

app.post("/api/related", async (req, res) => {
  try {
    const apiKey = process.env.UPSTAGE_API_KEY;
    const solarModel = process.env.SOLAR_MODEL || "solar-pro3-260126";
    const { concept } = req.body || {};

    if (!apiKey)
      return res
        .status(500)
        .json({ ok: false, error: "UPSTAGE_API_KEY missing" });
    if (!concept)
      return res.status(400).json({ ok: false, error: "concept required" });

    const url = "https://api.upstage.ai/v1/solar/chat/completions";

    const prompt = `
반드시 유효한 JSON만 출력해라. 다른 글/마크다운/번호/별표/백틱 금지.
스키마:
{
  "concept": "string",
  "concept_summary": "string",
  "checkpoints": ["string","string","string"],
  "tips": ["string","string"],
  "problems": [
    {"id":"p1","type":"단답형","question":"string","answer":"string"},
    {"id":"p2","type":"선다형","question":"string","choices":["string","string","string","string"],"answer":"string"}
  ]
}

규칙:
- 고1 수준, 기초~중간 난이도
- problems는 반드시 2개(단답형 1개 + 선다형 1개)
- checkpoints는 반드시 3개
- tips는 반드시 2개
- answer는 정확히 1개 값(선다형은 choices 중 하나)
- question은 너무 길지 않게
- concept, concept_summary, checkpoints, tips, question, choices, answer 모두 한국어로만 작성.
- 영어 사용 금지.
- 수식/기호(log₂ 등)는 허용.

개념: ${concept}
`;

    const body = {
      model: solarModel,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.4,
    };

    const resp = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const text = await resp.text().catch(() => "");
    if (!resp.ok) throw new Error(`related failed: ${resp.status} ${text}`);

    const outer = JSON.parse(text);
    const content = outer?.choices?.[0]?.message?.content || "{}";

    let json;
    try {
      json = JSON.parse(content);
    } catch {
      throw new Error(`related invalid json: ${content}`);
    }

    const normalized = {
      concept: String(json.concept || concept),
      concept_summary: String(json.concept_summary || ""),
      checkpoints: Array.isArray(json.checkpoints)
        ? json.checkpoints.map(String).slice(0, 3)
        : [],
      tips: Array.isArray(json.tips) ? json.tips.map(String).slice(0, 2) : [],
      problems: Array.isArray(json.problems) ? json.problems : [],
    };

    res.json({ ok: true, ...normalized });
  } catch (e) {
    res.status(500).json({ ok: false, error: e?.message || String(e) });
  }
});

app.post("/api/attempt", async (req, res) => {
  try {
    const apiKey = process.env.UPSTAGE_API_KEY;
    const solarModel = process.env.SOLAR_MODEL || "solar-pro3-260126";

    const { isCorrect, oneLine, unitHint, linkedConcepts, roadmap } =
      req.body || {};
    const linked = Array.isArray(linkedConcepts)
      ? linkedConcepts.map(String).filter(Boolean)
      : [];

    const db = await readDB();

    const attempt = {
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      date: todayStr(),
      isCorrect: !!isCorrect,
      oneLine: String(oneLine || ""),
      unitHint: String(unitHint || "지수함수와 로그함수"),
      linkedConcepts: linked,
      roadmap: Array.isArray(roadmap)
        ? roadmap.map(String).filter(Boolean)
        : [],
    };

    db.attempts.unshift(attempt);
    db.attempts = db.attempts.slice(0, 50);

    for (const c of linked) {
      if (!db.concepts[c]) {
        const meta = await classifyConcept(apiKey, solarModel, c);
        db.concepts[c] = {
          name: c,
          unit: String(meta?.unit || attempt.unitHint),
          kind: String(meta?.kind || "연계"),
          prerequisites: Array.isArray(meta?.prerequisites)
            ? meta.prerequisites.map(String).slice(0, 2)
            : [],
          progress: 0,
          last: "-",
          timesPracticed: 0,
        };
      }
    }

    await writeDB(db);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ ok: false, error: e?.message || String(e) });
  }
});

app.post("/api/practice", async (req, res) => {
  try {
    const apiKey = process.env.UPSTAGE_API_KEY;
    const solarModel = process.env.SOLAR_MODEL || "solar-pro3-260126";

    const { concept, correct, total } = req.body || {};
    const name = String(concept || "").trim();
    const cNum = Number(correct || 0);
    const tNum = Number(total || 0);

    if (!name)
      return res.status(400).json({ ok: false, error: "concept required" });

    const db = await readDB();

    if (!db.concepts[name]) {
      const meta = await classifyConcept(apiKey, solarModel, name);
      db.concepts[name] = {
        name,
        unit: String(meta?.unit || "기타"),
        kind: "연계",
        prerequisites: Array.isArray(meta?.prerequisites)
          ? meta.prerequisites.map(String).slice(0, 2)
          : [],
        progress: 0,
        last: "-",
        timesPracticed: 0,
      };
    }

    const item = db.concepts[name];
    item.last = todayStr();
    item.timesPracticed = (item.timesPracticed || 0) + 1;

    const ratio = tNum > 0 ? cNum / tNum : 0;
    let delta = 8;
    if (ratio >= 1) delta = 40;
    else if (ratio >= 0.67) delta = 25;
    else if (ratio >= 0.34) delta = 15;

    item.progress = Math.min(100, (item.progress || 0) + delta);

    db.practiceLogs.unshift({
      id: crypto.randomUUID(),
      date: todayStr(),
      createdAt: Date.now(),
      concept: name,
      correct: cNum,
      total: tNum,
      progressAfter: item.progress,
    });
    db.practiceLogs = db.practiceLogs.slice(0, 100);

    await writeDB(db);
    res.json({
      ok: true,
      progress: item.progress,
      status: statusFromProgress(item.progress),
    });
  } catch (e) {
    res.status(500).json({ ok: false, error: e?.message || String(e) });
  }
});

app.get("/api/history", async (req, res) => {
  try {
    const db = await readDB();
    const concepts = Object.values(db.concepts || {}).map((x) => ({
      ...x,
      status: statusFromProgress(x.progress || 0),
    }));

    const current = concepts.filter((x) => x.kind === "현행").sort(sortConcept);
    const related = concepts.filter((x) => x.kind !== "현행").sort(sortConcept);

    res.json({
      ok: true,
      attempts: db.attempts || [],
      practiceLogs: db.practiceLogs || [],
      current,
      related,
    });
  } catch (e) {
    res.status(500).json({ ok: false, error: e?.message || String(e) });
  }
});

function sortConcept(a, b) {
  const w = (s) => (s === "완료" ? 0 : s === "진행중" ? 1 : 2);
  const aw = w(a.status);
  const bw = w(b.status);
  if (aw !== bw) return aw - bw;
  return (b.progress || 0) - (a.progress || 0);
}

app.post("/api/roadmap", async (req, res) => {
  try {
    const apiKey = process.env.UPSTAGE_API_KEY;
    const solarModel = process.env.SOLAR_MODEL || "solar-pro3-260126";

    const db = await readDB();
    const concepts = Object.values(db.concepts || {}).map((c) => ({
      name: c.name,
      unit: c.unit,
      kind: c.kind,
      progress: c.progress || 0,
    }));

    const url = "https://api.upstage.ai/v1/solar/chat/completions";
    const prompt = `
반드시 유효한 JSON만 출력. 다른 글 금지.
{
  "roadmap": [
    {"unit":"string","status":"완료|진행중|예정","open":boolean,"children":["string","string","string"]}
  ]
}
입력 concepts:
${JSON.stringify(concepts, null, 2)}
규칙:
- 고1 현행 기준 단원 중심으로 묶기
- children은 우선순위 순(다음에 할 것 먼저)
- status는 해당 단원 children의 progress를 종합해 결정
`;

    const body = {
      model: solarModel,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.2,
    };

    const resp = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const text = await resp.text().catch(() => "");
    if (!resp.ok) throw new Error(`roadmap failed: ${resp.status} ${text}`);

    const outer = JSON.parse(text);
    const content = outer?.choices?.[0]?.message?.content || "{}";
    const json = JSON.parse(content);

    res.json({ ok: true, roadmap: json.roadmap || [] });
  } catch (e) {
    res.status(500).json({ ok: false, error: e?.message || String(e) });
  }
});

app.post(
  "/api/analyze",
  upload.fields([
    { name: "problem", maxCount: 1 },
    { name: "solution", maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const apiKey = process.env.UPSTAGE_API_KEY;
      const solarModel = process.env.SOLAR_MODEL || "solar-pro3-260126";
      if (!apiKey)
        return res
          .status(500)
          .json({ ok: false, error: "UPSTAGE_API_KEY missing" });

      const correctAnswer = (req.body.correctAnswer || "").trim();
      const studentAnswer = (req.body.studentAnswer || "").trim();

      const problemFile = req.files?.problem?.[0];
      const solutionFile = req.files?.solution?.[0];

      if (!problemFile || !correctAnswer || !studentAnswer) {
        return res.status(400).json({
          ok: false,
          error: "problem + correctAnswer + studentAnswer required",
        });
      }

      const problemTextRaw = await documentParse(apiKey, problemFile);
      const solutionTextRaw = solutionFile
        ? await documentParse(apiKey, solutionFile)
        : "";

      const problemText = clip(String(problemTextRaw || ""), 12000);
      const solutionText = clip(String(solutionTextRaw || ""), 8000);

      const extracted = await informationExtract(
        apiKey,
        solarModel,
        problemText,
      );
      const analysis_json = await solarAnalyze(apiKey, solarModel, {
        problemText,
        solutionText,
        extracted,
        correctAnswer,
        studentAnswer,
      });

      res.json({
        ok: true,
        parsed: { problemText, solutionText },
        extracted,
        analysis_json,
        isCorrect: normalize(studentAnswer) === normalize(correctAnswer),
      });
    } catch (e) {
      const msg = e?.message || String(e);
      const status = msg.includes("429")
        ? 429
        : msg.includes("401")
          ? 401
          : msg.includes("403")
            ? 403
            : msg.includes("413")
              ? 413
              : 500;

      console.error("[/api/analyze] error:", msg);
      res.status(status).json({ ok: false, error: msg });
    }
  },
);

const PORT = 4000;
app.listen(PORT, () => {
  console.log(`API server running on http://localhost:${PORT}`);
});

function clip(s, n) {
  return s.length > n ? s.slice(0, n) : s;
}

function normalize(s) {
  return String(s || "")
    .replace(/\s+/g, "")
    .trim();
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function documentParse(apiKey, file) {
  const url = "https://api.upstage.ai/v1/document-ai/document-parse";

  for (let attempt = 0; attempt < 4; attempt++) {
    const form = new FormData();
    form.append("document", new Blob([file.buffer]), file.originalname);
    form.append("output_format", "text");

    const resp = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
    });

    if (resp.status === 429) {
      await sleep(1000 * Math.pow(2, attempt));
      continue;
    }

    const text = await resp.text().catch(() => "");
    if (!resp.ok)
      throw new Error(`Document Parse failed: ${resp.status} ${text}`);

    try {
      const data = JSON.parse(text);
      return data.text || data.content || text;
    } catch {
      return text;
    }
  }

  throw new Error("Document Parse failed: 429");
}

async function informationExtract(apiKey, solarModel, problemText) {
  const url = "https://api.upstage.ai/v1/solar/chat/completions";

  const prompt = `아래 수학 문항 텍스트를 분석해 JSON만 출력해라. 다른 글은 절대 쓰지 마라.
JSON:
{
  "grade_band": "string",
  "curriculum_unit": "string",
  "problem_type": "string",
  "core_concepts": ["string"],
  "related_concepts": ["string"],
  "required_skills": ["string"],
  "common_mistakes": ["string"]
}`;

  const body = {
    model: solarModel,
    messages: [
      {
        role: "system",
        content:
          "너는 수학 문항을 분석해 구조화 JSON으로 추출한다. JSON만 출력한다.",
      },
      { role: "user", content: `${prompt}\n\n[문항]\n${problemText}` },
    ],
    temperature: 0.0,
  };

  const resp = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const text = await resp.text().catch(() => "");
  if (!resp.ok)
    throw new Error(`Information Extract failed: ${resp.status} ${text}`);

  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { _raw: text };
  }

  const content = data?.choices?.[0]?.message?.content ?? "{}";
  try {
    return JSON.parse(content);
  } catch {
    return { _raw: content };
  }
}

async function classifyConcept(apiKey, solarModel, concept) {
  const url = "https://api.upstage.ai/v1/solar/chat/completions";

  const prompt = `
반드시 유효한 JSON만 출력. 다른 글 금지.
{
  "unit": "string",
  "kind": "현행|연계|예정",
  "prerequisites": ["string","string"]
}
개념: ${concept}
학년: 고1(현행)
규칙:
- unit은 가능한 한 고1 단원명(예: 지수함수와 로그함수/함수/방정식과 부등식/삼각함수 등)
- prerequisites는 최대 2개
- 입력 개념이 linked_concepts로 들어온 경우 kind는 반드시 연계
`;

  const body = {
    model: solarModel,
    messages: [{ role: "user", content: prompt }],
    temperature: 0.2,
  };

  const resp = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const text = await resp.text().catch(() => "");
  if (!resp.ok)
    throw new Error(`classifyConcept failed: ${resp.status} ${text}`);

  const outer = JSON.parse(text);
  const content = outer?.choices?.[0]?.message?.content || "{}";
  return JSON.parse(content);
}

async function solarAnalyze(apiKey, solarModel, payload) {
  const url = "https://api.upstage.ai/v1/solar/chat/completions";

  const { problemText, solutionText, extracted, correctAnswer, studentAnswer } =
    payload;

  const isCorrect = normalize(studentAnswer) === normalize(correctAnswer);

  const prompt = `
너는 고등학교 수학 학습 코치다. 아래 입력을 바탕으로 반드시 "유효한 JSON"만 출력해라. 다른 글(설명/마크다운/번호/별표/백틱) 절대 금지.

[문제 텍스트]
${problemText}

[풀이과정 텍스트(있으면)]
${solutionText || ""}

[추출 JSON]
${JSON.stringify(extracted, null, 2)}

[정답]
${correctAnswer}

[학생 답]
${studentAnswer}

[채점 결과]
${isCorrect ? "정답" : "오답"}

출력 JSON 스키마(키 이름 그대로):
{
  "is_correct": boolean,
  "score_text": string,
  "one_line_summary": string,
  "problem_brief": string,
  "what_it_asks": string,
  "what_you_did_well": string,
  "likely_gap": string,
  "linked_concepts": [string, string, string],
  "roadmap_20min": [string, string, string, string]
}

작성 규칙:
- one_line_summary: 1문장, 아주 짧게
- problem_brief: 이 문제 내용/맥락 1~2문장
- what_it_asks: "무엇을 구하라/판단하라"를 1문장
- what_you_did_well: 정답이면 '잘한 점' 1문장, 오답이면 '좋았던 시도' 1문장
- likely_gap: 오답이면 가장 가능성 큰 원인 1문장, 정답이면 "다음에 실수 방지 포인트" 1문장
- linked_concepts: 반드시 3개 채우기(없으면 extracted의 core/related/skills에서 뽑아서 3개 구성)
- roadmap_20min: 반드시 4개, 각 항목은 "X분: ..." 형태
- 모든 텍스트는 한국어로만 작성.
- linked_concepts는 반드시 한국어 개념명(영어 금지). 예: "연산 순서" (O) / "order of operations" (X)
- 영어/로마자 단어가 필요한 경우에도 한국어로 풀어써라.
- 개념명은 고1 현행 교육과정에서 통용되는 표현으로 쓰고, 애매하면 가장 일반적인 한국어 용어로 바꿔라.
`;

  const body = {
    model: solarModel,
    messages: [{ role: "user", content: prompt }],
    temperature: 0.2,
  };

  const resp = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const text = await resp.text().catch(() => "");
  if (!resp.ok) throw new Error(`Solar analyze failed: ${resp.status} ${text}`);

  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { _raw: text };
  }

  const content = data?.choices?.[0]?.message?.content ?? "";
  try {
    return JSON.parse(content);
  } catch {
    return { _raw: content };
  }
}
