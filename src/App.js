import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Scissors,
  Wrench,
  Package,
  Settings,
  Zap,
  CheckCircle,
  Flame,
  Send,
  ImagePlus,
  X,
  ChevronDown,
  ChevronRight,
  BookOpen,
  MessageSquare,
  Plus,
  AlertTriangle,
  PenLine,
  Check,
  Clock,
  Hammer,
  ToggleLeft,
  Trash2,
  Edit3,
  Calendar,
  Layers,
} from "lucide-react";

/* ── 발급받은 Gemini API 키를 아래에 입력하세요 ── */
const GEMINI_API_KEY = "여기에_발급받으신_키를_붙여넣으세요";

/* ── Colour palette ───────────────────────────────────────── */
const C = {
  bg1: "#FFFFFF",
  bg2: "#F5F5F7",
  bg3: "#FAFAFA",
  t1: "#1C1C1E",
  t2: "#48484A",
  t3: "#8E8E93",
  bd: "#E5E5EA",
  bdm: "#C7C7CC",
  iB: "#EBF4FF",
  iT: "#0055BB",
  iBd: "#B3D4FF",
  wB: "#FFF8ED",
  wT: "#A05000",
  wBd: "#FFD6A0",
  sB: "#F0FBF4",
  sT: "#1A7A3C",
  sBd: "#A8E6C0",
  dB: "#FFF0EE",
  dT: "#CC2200",
  dBd: "#FFBDB5",
};

/* ── Constants ────────────────────────────────────────────── */
const MATS = ["SUS", "삼화", "기타"];
const HEADS = ["렌치볼트", "접시머리", "둥근머리", "육각볼트", "기타"];
const SIZES = ["M3", "M4", "M5", "M6", "M8", "M10", "M12"];
const LENS = ["6", "8", "10", "12", "15", "20", "25", "30"];
const BLANK_BOLT = {
  mat: "",
  matC: "",
  head: "",
  headC: "",
  sz: "",
  szC: "",
  len: "",
  lenC: "",
  qty: 1,
  direct: false,
  directTxt: "",
};
const MODEL_COLORS = [
  "#185FA5",
  "#3B6D11",
  "#993C1D",
  "#534AB7",
  "#BA7517",
  "#0F6E56",
];
const STAGES = [
  { id: "laser_cutting", name: "레이저 커팅", Icon: Scissors, col: "#185FA5" },
  { id: "outsourcing", name: "외주", Icon: Wrench, col: "#534AB7" },
  { id: "parts_order", name: "부품 발주", Icon: Package, col: "#BA7517" },
  { id: "assembly", name: "조립", Icon: Settings, col: "#3B6D11" },
  { id: "electrical", name: "전기", Icon: Zap, col: "#A32D2D" },
  { id: "completion", name: "조립 완성", Icon: CheckCircle, col: "#0F6E56" },
  { id: "testing", name: "테스트", Icon: Flame, col: "#993C1D" },
];
const stageOf = (id) =>
  STAGES.find((s) => s.id === id) || { name: id, Icon: Settings, col: "#888" };

/* ── Helpers ──────────────────────────────────────────────── */
function uid() {
  return (
    "id" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)
  );
}
function today() {
  const d = new Date();
  return (
    d.getFullYear() +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0")
  );
}
function fmt(iso) {
  if (!iso) return "";
  const p = iso.split("-");
  return p[0] + "." + p[1] + "." + p[2];
}
function boltLabel(b) {
  if (b.direct) return b.directTxt;
  return [
    b.mat === "기타" ? b.matC : b.mat,
    b.sz === "기타" ? b.szC : b.sz,
    b.head === "기타" ? b.headC : b.head,
    (b.len === "기타" ? b.lenC : b.len)
      ? (b.len === "기타" ? b.lenC : b.len) + "mm"
      : "",
  ]
    .filter(Boolean)
    .join(" ");
}
function boltToPart(b) {
  const label = boltLabel(b);
  const material = b.mat === "기타" ? b.matC : b.mat;
  const head = b.head === "기타" ? b.headC : b.head;
  const size = b.sz === "기타" ? b.szC : b.sz;
  const length = (b.len === "기타" ? b.lenC : b.len) + "mm";
  return {
    name: label,
    quantity: Number(b.qty) || 1,
    unit: "개",
    spec: b.direct
      ? b.directTxt
      : [material, head, size, length].filter(Boolean).join(" / "),
    isBolt: true,
    bolt: b.direct ? null : { material, head, size, length },
  };
}

/* ── Storage (module-level, no async keyword) ─────────────── */
function getStorage() {
  if (typeof window === "undefined") return null;
  return window.storage || window.localStorage || null;
}
function storGet(key) {
  const s = getStorage();
  if (!s) return Promise.resolve(null);
  // localStorage 호환을 위한 분기 처리
  if (typeof s.getItem === "function") {
    return Promise.resolve({ value: s.getItem(key) });
  }
  return s
    .get(key)
    .then(function (r) {
      return r;
    })
    .catch(function () {
      return null;
    });
}
function storSet(key, val) {
  const s = getStorage();
  if (!s) return Promise.resolve(null);
  if (typeof s.setItem === "function") {
    s.setItem(key, val);
    return Promise.resolve();
  }
  return s.set(key, val).catch(function (e) {
    console.warn("storSet fail", key, e);
  });
}
function storDel(key) {
  const s = getStorage();
  if (!s) return Promise.resolve(null);
  if (typeof s.removeItem === "function") {
    s.removeItem(key);
    return Promise.resolve();
  }
  return s.delete(key).catch(function (e) {
    console.warn("storDel fail", key, e);
  });
}

/* ── System prompt ────────────────────────────────────────── */
const SYS =
  '당신은 커피로스터기 제조 매뉴얼 AI 비서입니다. 현장 기록을 분석해 구조화된 JSON으로만 응답합니다. 설명 없이 JSON만 출력하세요.\n\n공정분류: laser_cutting(레이저커팅/도면/판재/용접/도장), outsourcing(선반/밀링/외주용접), parts_order(부품발주), assembly(조립/체결), electrical(전기/배선/배전함), completion(완성/마무리), testing(테스트/가스)\n\n볼트 감지시 isBolt:true와 bolt:{material,head,size,length} 포함.\n후가공 감지시 machining_ops:[{order,name,description}] 포함.\n홀/치수/형상 변경시 drawing_revision:{part,change,description} 포함.\n\n수정/삭제 요청시 MANUAL_CONTEXT 참고해서 edit_op 반환.\n정보 부족시 질문 하나만.\n\n출력형식:\n신규: {type:"structured", stage:"string", section:{id:"string",name:"string",parts:[{name:"string",quantity:1,unit:"string",spec:"string",isBolt:true,bolt:{material:"string",head:"string",size:"string",length:"string"}}],steps:[{order:1,title:"string",description:"string",parameters:{},imageNote:"string",drawingRevisionId:"string"}],notes:[],machining_ops:[]}, drawing_revision:null}\n질문: {type:"question", question:"string", reason:"string"}\n수정: {type:"edit_op", op:"update", stageId:"string", sectionId:"string", itemType:"string", itemKey:"string", newValue:{}}\n삭제: {type:"edit_op", op:"delete", stageId:"string", sectionId:"string", itemType:"string", itemKey:"string"}';

/* ── LongPress hook ───────────────────────────────────────── */
function useLongPress(cb, ms) {
  ms = ms || 650;
  const t = useRef(null);
  const fired = useRef(false);
  const start = useCallback(
    function (e) {
      fired.current = false;
      t.current = setTimeout(function () {
        fired.current = true;
        cb(e);
      }, ms);
    },
    [cb, ms]
  );
  const cancel = useCallback(function () {
    clearTimeout(t.current);
  }, []);
  return {
    onMouseDown: start,
    onMouseUp: cancel,
    onMouseLeave: cancel,
    onTouchStart: start,
    onTouchEnd: cancel,
    onTouchMove: cancel,
  };
}

/* ── LPItem component ─────────────────────────────────────── */
function LPItem(props) {
  const lp = useLongPress(props.onLongPress || function () {});
  const fired = useRef(false);
  function handleMouseDown(e) {
    fired.current = false;
    lp.onMouseDown(e);
  }
  function handleMouseUp(e) {
    lp.onMouseUp(e);
    if (!fired.current && props.onClick) props.onClick(e);
  }
  function handleContextMenu(e) {
    e.preventDefault();
    if (props.onLongPress) props.onLongPress(e);
  }
  return (
    <div
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      onMouseLeave={lp.onMouseLeave}
      onTouchStart={lp.onTouchStart}
      onTouchEnd={function (e) {
        lp.onTouchEnd(e);
      }}
      onTouchMove={lp.onTouchMove}
      onContextMenu={handleContextMenu}
    >
      {props.children}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════ */
export default function App() {
  /* state */
  var [models, setModels] = useState([]);
  var [activeId, setActiveId] = useState(null);
  var [showMgr, setShowMgr] = useState(false);
  var [manual, setManual] = useState({});
  var [revs, setRevs] = useState([]);
  var [tab, setTab] = useState("input");
  var [workDate, setWorkDate] = useState(today());
  var [inputTxt, setInputTxt] = useState("");
  var [images, setImages] = useState([]);
  var [chat, setChat] = useState([]);
  var [apiHist, setApiHist] = useState([]);
  var [busy, setBusy] = useState(false);
  var [phase, setPhase] = useState("idle");
  var [pending, setPending] = useState(null);
  var [openStg, setOpenStg] = useState({});
  var [openSec, setOpenSec] = useState({});
  var [bolt, setBolt] = useState(null);
  var [ctx, setCtx] = useState(null);
  var [editMod, setEditMod] = useState(null);
  var [delConf, setDelConf] = useState(null);
  var [hasStorage, setHasStorage] = useState(true);

  var modLoadedRef = useRef(false);
  var manLoadingRef = useRef(false);
  var fileRef = useRef(null);
  var bottomRef = useRef(null);
  var importRef = useRef(null);
  var [showExport, setShowExport] = useState(false);
  var [toast, setToast] = useState("");
  var [memos, setMemos] = useState([]);
  var [isIOS, setIsIOS] = useState(false);
  var [photoModal, setPhotoModal] = useState(null);
  var [photoViewer, setPhotoViewer] = useState(null);
  var [showExportText, setShowExportText] = useState(false);
  var [exportText, setExportText] = useState("");
  var [printMode, setPrintMode] = useState(false);
  var [driveStatus, setDriveStatus] = useState("idle");
  var [driveMsg, setDriveMsg] = useState("");
  var [lastSync, setLastSync] = useState("");
  var [downloadLink, setDownloadLink] = useState(null);

  /* load models */
  useEffect(function () {
    var ua = navigator.userAgent || "";
    var ios =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    setIsIOS(ios);
    const s = getStorage();
    if (!s) {
      setHasStorage(false);
      return;
    }
    storGet("roaster_models_v1").then(function (r) {
      if (r && r.value) {
        try {
          const ms = JSON.parse(r.value);
          setModels(ms);
          if (ms.length > 0) setActiveId(ms[0].id);
        } catch (e) {
          console.warn(e);
        }
      }
      modLoadedRef.current = true;
    });
  }, []);

  /* load per-model data */
  useEffect(
    function () {
      if (!activeId) return;
      manLoadingRef.current = true;
      setManual({});
      setRevs([]);
      Promise.all([
        storGet("roaster_man_" + activeId),
        storGet("roaster_rev_" + activeId),
      ]).then(function (results) {
        const m = results[0];
        const d = results[1];
        if (m && m.value) {
          try {
            setManual(JSON.parse(m.value));
          } catch (e) {}
        }
        if (d && d.value) {
          try {
            setRevs(JSON.parse(d.value));
          } catch (e) {}
        }
        manLoadingRef.current = false;
      });
    },
    [activeId]
  );

  /* save models */
  useEffect(
    function () {
      if (!modLoadedRef.current) return;
      storSet("roaster_models_v1", JSON.stringify(models));
    },
    [models]
  );

  /* save manual */
  useEffect(
    function () {
      if (!activeId || manLoadingRef.current) return;
      storSet("roaster_man_" + activeId, JSON.stringify(manual));
    },
    [manual, activeId]
  );

  /* save revs */
  useEffect(
    function () {
      if (!activeId || manLoadingRef.current) return;
      storSet("roaster_rev_" + activeId, JSON.stringify(revs));
    },
    [revs, activeId]
  );

  useEffect(
    function () {
      if (!activeId || manLoadingRef.current) return;
      storSet("roaster_memos_" + activeId, JSON.stringify(memos));
    },
    [memos, activeId]
  );

  useEffect(
    function () {
      if (bottomRef.current)
        bottomRef.current.scrollIntoView({ behavior: "smooth" });
    },
    [chat]
  );

  /* derived */
  var totalSec = Object.values(manual).reduce(function (a, s) {
    return a + Object.keys(s.sections || {}).length;
  }, 0);
  var pendRevs = revs.filter(function (r) {
    return !r.checked;
  }).length;
  var activeModel = models.find(function (m) {
    return m.id === activeId;
  });

  /* model ops */
  function addModel(name) {
    if (!name.trim()) return;
    const id = uid();
    const color = MODEL_COLORS[models.length % MODEL_COLORS.length];
    const nm = [...models, { id, name: name.trim(), color }];
    setModels(nm);
    setActiveId(id);
    modLoadedRef.current = true;
  }
  function renameModel(id, name) {
    setModels(
      models.map(function (m) {
        return m.id === id ? { ...m, name } : m;
      })
    );
  }
  function deleteModel(id) {
    storDel("roaster_man_" + id);
    storDel("roaster_rev_" + id);
    const next = models.filter(function (m) {
      return m.id !== id;
    });
    setModels(next);
    if (activeId === id) setActiveId(next.length > 0 ? next[0].id : null);
  }
  function switchModel(id) {
    if (id === activeId) return;
    setChat([]);
    setApiHist([]);
    setPending(null);
    setPhase("idle");
    setInputTxt("");
    setImages([]);
    setActiveId(id);
  }

  /* manual summary */
  function manualSummary() {
    const lines = [];
    STAGES.forEach(function (st) {
      const sd = manual[st.id];
      if (!sd) return;
      Object.entries(sd.sections || {}).forEach(function (entry) {
        const sid = entry[0];
        const sec = entry[1];
        const parts = (sec.parts || [])
          .map(function (p) {
            return p.name + "x" + p.quantity;
          })
          .join(",");
        const steps = (sec.steps || [])
          .map(function (s) {
            return s.order + "." + s.title;
          })
          .join(",");
        lines.push(
          "[" +
            st.id +
            "/" +
            sid +
            "] [" +
            sec.name +
            "] | 부품:" +
            parts +
            " | 단계:" +
            steps
        );
      });
    });
    return lines.length > 0
      ? "MANUAL_CONTEXT:\n" + lines.join("\n")
      : "MANUAL_CONTEXT:(비어있음)";
  }

  /* 🧠 AI call (Gemini 1.5 Pro 교체 버전) */
  function handleSend() {
    if (!activeId) {
      alert("먼저 모델을 선택하세요.");
      return;
    }
    if (!GEMINI_API_KEY || GEMINI_API_KEY.includes("여기에")) {
      alert("코드 상단에 발급받은 Gemini API 키를 입력해주세요!");
      return;
    }

    const text = inputTxt.trim();
    if (!text && images.length === 0) return;

    const isEdit = /수정|변경|삭제|바꾸|지우|제거/.test(text);
    const fullTxt = text + (isEdit ? "\n\n" + manualSummary() : "");

    // Gemini API 포맷에 맞춘 데이터 가공
    const parts = images
      .map(function (img) {
        return { inlineData: { data: img.b64, mimeType: img.type } };
      })
      .concat(fullTxt ? [{ text: fullTxt }] : []);

    const userMsg = { role: "user", parts: parts };
    const hist = [...apiHist, userMsg];

    setChat(function (c) {
      return [
        ...c,
        {
          role: "user",
          text,
          previews: images.map(function (i) {
            return i.preview;
          }),
        },
      ];
    });
    setInputTxt("");
    setImages([]);
    setBusy(true);

    const reqBody = {
      systemInstruction: { parts: [{ text: SYS }] },
      contents: hist,
    };

    fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro:generateContent?key=" +
        GEMINI_API_KEY,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reqBody),
      }
    )
      .then(function (res) {
        return res.text().then(function (txt) {
          return { status: res.status, ok: res.ok, txt: txt };
        });
      })
      .then(function (result) {
        if (!result.ok) {
          var errMsg = "API " + result.status;
          try {
            var b = JSON.parse(result.txt);
            errMsg +=
              ": " + ((b.error && b.error.message) || result.txt.slice(0, 80));
          } catch (e) {
            errMsg += ": " + result.txt.slice(0, 80);
          }
          throw new Error(errMsg);
        }
        var data;
        try {
          data = JSON.parse(result.txt);
        } catch (e) {
          throw new Error("응답 파싱 실패: " + result.txt.slice(0, 80));
        }

        var raw =
          (data.candidates &&
            data.candidates[0].content &&
            data.candidates[0].content.parts &&
            data.candidates[0].content.parts[0].text) ||
          "";
        var bt3 = String.fromCharCode(96, 96, 96);
        var cleanRaw = raw
          .split(bt3 + "json\n")
          .join("")
          .split(bt3 + "json")
          .join("")
          .split(bt3 + "\n")
          .join("")
          .split(bt3)
          .join("")
          .trim();

        var parsed;
        try {
          parsed = JSON.parse(cleanRaw);
        } catch (e) {
          if (cleanRaw.length === 0) {
            parsed = {
              type: "question",
              question: "빈 응답입니다. 다시 시도해 주세요.",
              reason: "",
            };
          } else if (cleanRaw.startsWith("{") || cleanRaw.startsWith("[")) {
            parsed = {
              type: "question",
              question: "출력이 잘렸습니다. 내용을 짧게 나눠 입력해주세요.",
              reason: "",
            };
          } else {
            parsed = { type: "question", question: cleanRaw.slice(0, 300) };
          }
        }

        setApiHist([...hist, { role: "model", parts: [{ text: raw }] }]);

        if (parsed.type === "question") {
          setChat(function (c) {
            return [
              ...c,
              {
                role: "ai",
                kind: "question",
                text: parsed.question,
                reason: parsed.reason,
              },
            ];
          });
          setPhase("chat");
        } else if (parsed.type === "structured") {
          setPending(parsed);
          setChat(function (c) {
            return [...c, { role: "ai", kind: "preview", data: parsed }];
          });
          setPhase("done");
        } else if (parsed.type === "edit_op") {
          applyEditOp(parsed);
          setChat(function (c) {
            return [...c, { role: "ai", kind: "edit_done", op: parsed }];
          });
          setPhase("idle");
          setApiHist([]);
        } else {
          setChat(function (c) {
            return [...c, { role: "ai", kind: "question", text: raw }];
          });
          setPhase("chat");
        }
        setBusy(false);
      })
      .catch(function (e) {
        var msg = e && e.message ? e.message : String(e);
        var retryTxt = inputTxt || "";
        setChat(function (c) {
          return [
            ...c,
            {
              role: "ai",
              kind: "error",
              text: "오류: " + msg,
              retryText: retryTxt,
            },
          ];
        });
        setBusy(false);
      });
  }

  /* CRUD */
  function applyEditOp(op) {
    if (op.op === "delete") {
      if (op.itemType === "section") deleteSection(op.stageId, op.sectionId);
      else deleteItem(op.stageId, op.sectionId, op.itemType, op.itemKey);
    } else {
      updateItem(
        op.stageId,
        op.sectionId,
        op.itemType,
        op.itemKey,
        op.newValue
      );
    }
  }
  function mergeSection(stageId, section, dateStr) {
    setManual(function (prev) {
      const next = JSON.parse(JSON.stringify(prev));
      if (!next[stageId]) next[stageId] = { sections: {} };
      const ex = next[stageId].sections[section.id];
      if (ex) {
        const pm = {};
        (ex.parts || []).forEach(function (p) {
          pm[p.name] = p;
        });
        (section.parts || []).forEach(function (p) {
          pm[p.name] = { ...pm[p.name], ...p };
        });
        const sm = {};
        (ex.steps || []).forEach(function (s) {
          sm[s.order] = s;
        });
        (section.steps || []).forEach(function (s) {
          sm[s.order] = { ...sm[s.order], ...s };
        });
        const mops = [...(ex.machining_ops || [])];
        (section.machining_ops || []).forEach(function (op) {
          if (
            !mops.find(function (m) {
              return m.name === op.name;
            })
          )
            mops.push(op);
        });
        next[stageId].sections[section.id] = {
          ...ex,
          ...section,
          parts: Object.values(pm),
          steps: Object.values(sm).sort(function (a, b) {
            return a.order - b.order;
          }),
          notes: Array.from(
            new Set([...(ex.notes || []), ...(section.notes || [])])
          ),
          machining_ops: mops,
          updatedAt: fmt(dateStr),
        };
      } else {
        next[stageId].sections[section.id] = {
          ...section,
          updatedAt: fmt(dateStr),
        };
      }
      return next;
    });
  }
  function deleteSection(stageId, sectionId) {
    setManual(function (prev) {
      const next = JSON.parse(JSON.stringify(prev));
      if (next[stageId] && next[stageId].sections)
        delete next[stageId].sections[sectionId];
      return next;
    });
  }
  function deleteItem(stageId, sectionId, itemType, itemKey) {
    setManual(function (prev) {
      const next = JSON.parse(JSON.stringify(prev));
      const sec =
        next[stageId] &&
        next[stageId].sections &&
        next[stageId].sections[sectionId];
      if (!sec) return prev;
      if (itemType === "part" || itemType === "bolt")
        sec.parts = (sec.parts || []).filter(function (p) {
          return p.name !== itemKey;
        });
      else if (itemType === "step")
        sec.steps = (sec.steps || []).filter(function (s) {
          return String(s.order) !== String(itemKey);
        });
      else if (itemType === "machining_op")
        sec.machining_ops = (sec.machining_ops || []).filter(function (_, i) {
          return String(i) !== String(itemKey);
        });
      else if (itemType === "note")
        sec.notes = (sec.notes || []).filter(function (_, i) {
          return String(i) !== String(itemKey);
        });
      sec.updatedAt = fmt(workDate);
      return next;
    });
  }
  function updateItem(stageId, sectionId, itemType, itemKey, newValue) {
    setManual(function (prev) {
      const next = JSON.parse(JSON.stringify(prev));
      const stageData = next[stageId];
      if (!stageData || !stageData.sections) {
        showToast("오류: 공정을 찾을 수 없습니다");
        return prev;
      }
      const sec = stageData.sections[sectionId];
      if (!sec) {
        showToast("오류: 섹션을 찾을 수 없습니다 (" + sectionId + ")");
        return prev;
      }

      if (itemType === "section") {
        if (newValue.name) sec.name = newValue.name;
        if (newValue.updatedAt) sec.updatedAt = newValue.updatedAt;
        else sec.updatedAt = fmt(workDate);
      } else if (itemType === "part" || itemType === "bolt") {
        const idx = sec.parts.findIndex(function (p) {
          return p.name === itemKey;
        });
        if (idx >= 0) {
          sec.parts[idx] = { ...sec.parts[idx], ...newValue };
          sec.updatedAt = fmt(workDate);
        } else {
          showToast("오류: 부품을 찾을 수 없습니다 (" + itemKey + ")");
          return prev;
        }
      } else if (itemType === "step") {
        const idx = sec.steps.findIndex(function (s) {
          return String(s.order) === String(itemKey);
        });
        if (idx >= 0) {
          sec.steps[idx] = { ...sec.steps[idx], ...newValue };
          sec.updatedAt = fmt(workDate);
        } else {
          showToast("오류: 단계를 찾을 수 없습니다");
          return prev;
        }
      } else if (itemType === "machining_op") {
        const i = Number(itemKey);
        if (sec.machining_ops && sec.machining_ops[i]) {
          sec.machining_ops[i] = { ...sec.machining_ops[i], ...newValue };
          sec.updatedAt = fmt(workDate);
        }
      } else if (itemType === "note") {
        const i = Number(itemKey);
        if (sec.notes && sec.notes[i] != null) {
          sec.notes[i] = newValue.text;
          sec.updatedAt = fmt(workDate);
        }
      }
      return next;
    });
    showToast("저장됐습니다");
  }

  function handleSave() {
    if (!pending) return;
    const stage = pending.stage;
    const section = pending.section;
    const dr = pending.drawing_revision;
    let revId = null;
    if (dr) {
      revId = uid();
      setRevs(function (p) {
        return [
          {
            id: revId,
            date: fmt(workDate),
            ...dr,
            linkedStage: stage,
            linkedSection: section.id,
            checked: false,
            checkedAt: null,
          },
          ...p,
        ];
      });
    }
    const processed = {
      ...section,
      steps: (section.steps || []).map(function (s) {
        return {
          ...s,
          drawingRevisionId:
            s.drawingRevisionId === "__new__" ? revId : s.drawingRevisionId,
        };
      }),
    };
    mergeSection(stage, processed, workDate);
    setChat([]);
    setApiHist([]);
    setPending(null);
    setPhase("idle");
    setOpenStg(function (p) {
      return { ...p, [stage]: true };
    });
    setTab(dr ? "drawing" : "manual");
  }

  /* bolt picker */
  function addBolt() {
    if (!bolt) return;
    const label = boltLabel(bolt.b);
    if (!label.trim()) return;
    const part = boltToPart(bolt.b);
    setManual(function (prev) {
      const next = JSON.parse(JSON.stringify(prev));
      const sec =
        next[bolt.stageId] &&
        next[bolt.stageId].sections &&
        next[bolt.stageId].sections[bolt.secId];
      if (!sec) return prev;
      const ei = sec.parts.findIndex(function (p) {
        return p.name === part.name;
      });
      if (ei >= 0)
        sec.parts[ei].quantity =
          (Number(sec.parts[ei].quantity) || 0) + Number(part.quantity);
      else sec.parts.push(part);
      sec.updatedAt = fmt(workDate);
      return next;
    });
    setBolt(null);
  }
  function updBolt(field, val) {
    setBolt(function (p) {
      return p ? { ...p, b: { ...p.b, [field]: val } } : p;
    });
  }

  /* context menu */
  function openCtx(e, stageId, secId, itemType, item, index) {
    e.stopPropagation();
    const r = (e.currentTarget || e.target).getBoundingClientRect();
    setCtx({
      x: r.left,
      y: r.bottom + 4,
      stageId,
      secId,
      itemType,
      item,
      index,
    });
  }
  function ctxEdit() {
    if (!ctx) return;
    setEditMod({ ...ctx });
    setCtx(null);
  }
  function ctxDelete() {
    if (!ctx) return;
    if (ctx.itemType === "section") {
      setDelConf({ ...ctx });
      setCtx(null);
      return;
    }
    const key =
      ctx.itemType === "part" || ctx.itemType === "bolt"
        ? ctx.item.name
        : ctx.itemType === "step"
        ? ctx.item.order
        : ctx.index;
    deleteItem(ctx.stageId, ctx.secId, ctx.itemType, key);
    setCtx(null);
  }

  /* drawing revs */
  function toggleRev(id) {
    setRevs(function (prev) {
      return prev.map(function (r) {
        return r.id === id
          ? {
              ...r,
              checked: !r.checked,
              checkedAt: !r.checked ? fmt(today()) : null,
            }
          : r;
      });
    });
  }

  /* file upload */
  function handleFile(e) {
    const files = Array.from(e.target.files);
    Promise.all(
      files.map(function (f) {
        return new Promise(function (resolve) {
          const reader = new FileReader();
          reader.onload = function () {
            resolve({
              b64: reader.result.split(",")[1],
              type: f.type,
              preview: reader.result,
            });
          };
          reader.readAsDataURL(f);
        });
      })
    ).then(function (loaded) {
      setImages(function (p) {
        return [...p, ...loaded];
      });
    });
    e.target.value = "";
  }

  /* ── Export / Import / Print ─────────────────────────────── */
  function importJSON(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
      try {
        const payload = JSON.parse(ev.target.result);
        if (!payload.version || !payload.models) {
          alert("올바른 백업 파일이 아닙니다.");
          return;
        }
        setModels(payload.models);
        modLoadedRef.current = true;
        const promises = Object.entries(payload.manualData || {}).map(function (
          entry
        ) {
          const mid = entry[0];
          const data = entry[1];
          return Promise.all([
            storSet("roaster_man_" + mid, JSON.stringify(data.manual || {})),
            storSet("roaster_rev_" + mid, JSON.stringify(data.revs || [])),
          ]);
        });
        Promise.all(promises).then(function () {
          if (payload.models.length > 0) {
            const firstId = payload.models[0].id;
            setActiveId(firstId);
            const d = payload.manualData[firstId];
            if (d) {
              setManual(d.manual || {});
              setRevs(d.revs || []);
              setMemos(d.memos || []);
            }
          }
          alert(
            "불러오기 완료! 모델 " +
              payload.models.length +
              "개가 복원되었습니다."
          );
        });
      } catch (err) {
        alert("파일을 읽는 중 오류가 발생했습니다: " + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  function exportFullJSON() {
    const allIds = models.map(function (m) {
      return m.id;
    });
    const fetches = allIds.map(function (mid) {
      return Promise.all([
        storGet("roaster_man_" + mid),
        storGet("roaster_rev_" + mid),
        storGet("roaster_memos_" + mid),
      ]).then(function (results) {
        return {
          id: mid,
          manual:
            results[0] && results[0].value ? JSON.parse(results[0].value) : {},
          revs:
            results[1] && results[1].value ? JSON.parse(results[1].value) : [],
          memos:
            results[2] && results[2].value ? JSON.parse(results[2].value) : [],
        };
      });
    });
    Promise.all(fetches).then(function (allData) {
      const manualData = {};
      allData.forEach(function (d) {
        manualData[d.id] = {
          manual: d.manual,
          revs: d.revs,
          memos: d.memos || [],
        };
      });
      const payload = {
        version: 1,
        exportedAt: new Date().toISOString(),
        models,
        manualData,
      };
      const jsonStr = JSON.stringify(payload, null, 2);

      try {
        const dataUri =
          "data:application/json;charset=utf-8," + encodeURIComponent(jsonStr);
        const a = document.createElement("a");
        a.setAttribute("href", dataUri);
        a.setAttribute("download", "roaster-backup-" + today() + ".json");
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        showToast("파일 다운로드를 시도합니다...");
        setTimeout(function () {
          setExportText(jsonStr);
          setShowExportText(true);
        }, 800);
      } catch (e) {
        setExportText(jsonStr);
        setShowExportText(true);
      }
    });
  }

  function printManual() {
    setPrintMode(true);
  }

  function compressImage(file, cb) {
    var reader = new FileReader();
    reader.onload = function (e) {
      var img = new Image();
      img.onload = function () {
        var MAX = 1200;
        var w = img.width;
        var h = img.height;
        if (w > MAX) {
          h = Math.round((h * MAX) / w);
          w = MAX;
        }
        if (h > MAX) {
          w = Math.round((w * MAX) / h);
          h = MAX;
        }
        var canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        cb(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  function addPhotoToSection(stageId, secId, dataUrl, caption) {
    setManual(function (prev) {
      var next = JSON.parse(JSON.stringify(prev));
      var sec =
        next[stageId] &&
        next[stageId].sections &&
        next[stageId].sections[secId];
      if (!sec) return prev;
      if (!sec.photos) sec.photos = [];
      sec.photos.push({
        id: uid(),
        data: dataUrl,
        caption: caption || "",
        date: fmt(workDate),
      });
      sec.updatedAt = fmt(workDate);
      return next;
    });
    showToast("사진이 저장됐습니다");
  }

  function deletePhoto(stageId, secId, photoId) {
    setManual(function (prev) {
      var next = JSON.parse(JSON.stringify(prev));
      var sec =
        next[stageId] &&
        next[stageId].sections &&
        next[stageId].sections[secId];
      if (!sec || !sec.photos) return prev;
      sec.photos = sec.photos.filter(function (p) {
        return p.id !== photoId;
      });
      sec.updatedAt = fmt(workDate);
      return next;
    });
    showToast("사진을 삭제했습니다");
  }

  function updatePhotoCaption(stageId, secId, photoId, caption) {
    setManual(function (prev) {
      var next = JSON.parse(JSON.stringify(prev));
      var sec =
        next[stageId] &&
        next[stageId].sections &&
        next[stageId].sections[secId];
      if (!sec || !sec.photos) return prev;
      sec.photos = sec.photos.map(function (p) {
        return p.id === photoId ? { ...p, caption: caption } : p;
      });
      return next;
    });
  }

  function addPhotoToStep(stageId, secId, stepOrder, dataUrl, caption) {
    setManual(function (prev) {
      var next = JSON.parse(JSON.stringify(prev));
      var sec =
        next[stageId] &&
        next[stageId].sections &&
        next[stageId].sections[secId];
      if (!sec) return prev;
      var stepIdx = sec.steps.findIndex(function (s) {
        return s.order === stepOrder;
      });
      if (stepIdx < 0) return prev;
      if (!sec.steps[stepIdx].photos) sec.steps[stepIdx].photos = [];
      sec.steps[stepIdx].photos.push({
        id: uid(),
        data: dataUrl,
        caption: caption || "",
        date: fmt(workDate),
      });
      sec.updatedAt = fmt(workDate);
      return next;
    });
    showToast("사진이 저장됐습니다");
  }

  function deleteStepPhoto(stageId, secId, stepOrder, photoId) {
    setManual(function (prev) {
      var next = JSON.parse(JSON.stringify(prev));
      var sec =
        next[stageId] &&
        next[stageId].sections &&
        next[stageId].sections[secId];
      if (!sec) return prev;
      var stepIdx = sec.steps.findIndex(function (s) {
        return s.order === stepOrder;
      });
      if (stepIdx < 0) return prev;
      sec.steps[stepIdx].photos = (sec.steps[stepIdx].photos || []).filter(
        function (p) {
          return p.id !== photoId;
        }
      );
      sec.updatedAt = fmt(workDate);
      return next;
    });
    showToast("사진을 삭제했습니다");
  }

  function updateStepPhotoCaption(stageId, secId, stepOrder, photoId, caption) {
    setManual(function (prev) {
      var next = JSON.parse(JSON.stringify(prev));
      var sec =
        next[stageId] &&
        next[stageId].sections &&
        next[stageId].sections[secId];
      if (!sec) return prev;
      var stepIdx = sec.steps.findIndex(function (s) {
        return s.order === stepOrder;
      });
      if (stepIdx < 0) return prev;
      sec.steps[stepIdx].photos = (sec.steps[stepIdx].photos || []).map(
        function (p) {
          return p.id === photoId ? { ...p, caption: caption } : p;
        }
      );
      return next;
    });
  }

  function saveMemo(text) {
    if (!text.trim()) return;
    var memo = {
      id: uid(),
      text: text.trim(),
      date: fmt(workDate),
      modelName: activeModel ? activeModel.name : "",
      processed: false,
    };
    setMemos(function (p) {
      return [memo, ...p];
    });
    showToast("메모 저장됨 — PC에서 처리하세요");
  }
  function deleteMemo(id) {
    setMemos(function (p) {
      return p.filter(function (m) {
        return m.id !== id;
      });
    });
  }
  function markMemoProcessed(id) {
    setMemos(function (p) {
      return p.map(function (m) {
        return m.id === id ? { ...m, processed: true } : m;
      });
    });
  }

  function buildSyncPayload(includePhotos) {
    var allIds = models.map(function (m) {
      return m.id;
    });
    var fetches = allIds.map(function (mid) {
      return Promise.all([
        storGet("roaster_man_" + mid),
        storGet("roaster_rev_" + mid),
        storGet("roaster_memos_" + mid),
      ]).then(function (results) {
        var man = {};
        if (results[0] && results[0].value) {
          try {
            man = JSON.parse(results[0].value);
          } catch (e) {}
        }
        return {
          id: mid,
          manual: man,
          revs:
            results[1] && results[1].value ? JSON.parse(results[1].value) : [],
          memos:
            results[2] && results[2].value ? JSON.parse(results[2].value) : [],
        };
      });
    });
    return Promise.all(fetches).then(function (allData) {
      if (!includePhotos) {
        allData.forEach(function (d) {
          Object.keys(d.manual).forEach(function (stageId) {
            Object.keys(
              (d.manual[stageId] && d.manual[stageId].sections) || {}
            ).forEach(function (secId) {
              var sec = d.manual[stageId].sections[secId];
              delete sec.photos;
              (sec.steps || []).forEach(function (s) {
                delete s.photos;
              });
            });
          });
        });
      }
      var md = {};
      allData.forEach(function (d) {
        md[d.id] = { manual: d.manual, revs: d.revs, memos: d.memos };
      });
      return {
        version: 1,
        includesPhotos: !!includePhotos,
        syncedAt: new Date().toISOString(),
        models: models,
        manualData: md,
      };
    });
  }

  function saveToDrive(includePhotos) {
    setDriveStatus("saving");
    setDownloadLink(null);
    setDriveMsg(includePhotos ? "사진 압축 중..." : "데이터 준비 중...");
    buildSyncPayload(includePhotos).then(function (payload) {
      var json = JSON.stringify(payload, null, 2);
      var sizeKB = Math.round(json.length / 1024);
      try {
        var encoded = encodeURIComponent(json);
        var dataUri = "data:application/json;charset=utf-8," + encoded;
        var newTab = window.open(dataUri, "_blank");
        if (newTab) {
          setDriveStatus("ok");
          setDriveMsg("새 탭이 열렸습니다 · " + sizeKB + "KB");
          setDownloadLink({ json: json, sizeKB: sizeKB });
          showToast("새 탭에서 Ctrl+S → OneDrive 폴더에 저장하세요");
        } else {
          setDownloadLink({ json: json, sizeKB: sizeKB });
          setDriveStatus("ok");
          setDriveMsg("팝업이 차단됐습니다. 아래 복사 버튼을 사용하세요.");
        }
      } catch (e) {
        setDriveStatus("error");
        setDriveMsg("오류: 브라우저가 새 탭 열기를 지원하지 않습니다.");
      }
    });
  }

  function loadFromDrive() {
    importRef.current && importRef.current.click();
  }

  function showToast(msg) {
    setToast(msg);
    setTimeout(function () {
      setToast("");
    }, 2500);
  }

  function tabSty(t) {
    var active = tab === t;
    return {
      display: "flex",
      alignItems: "center",
      gap: 5,
      padding: "6px 12px",
      borderRadius: 20,
      cursor: "pointer",
      border: "1px solid",
      borderColor: active ? "#1C1C1E" : C.bd,
      background: active ? C.bg2 : "transparent",
      fontSize: 12,
      fontWeight: active ? 600 : 400,
      color: C.t1,
    };
  }

  /* ── NO MODELS SCREEN ─────────────────────────────────── */
  if (models.length === 0 && modLoadedRef.current) {
    return (
      <div
        style={{
          height: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: C.bg3,
          fontFamily: "-apple-system,sans-serif",
          padding: 32,
        }}
      >
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: "50%",
            background: C.bg2,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 16,
          }}
        >
          <Layers size={24} color={C.t2} />
        </div>
        <div
          style={{
            fontWeight: 600,
            fontSize: 17,
            color: C.t1,
            marginBottom: 8,
          }}
        >
          모델을 먼저 추가하세요
        </div>
        <div
          style={{
            fontSize: 13,
            color: C.t3,
            marginBottom: 32,
            textAlign: "center",
            lineHeight: 1.7,
          }}
        >
          제품 모델별로 매뉴얼이 분리 저장됩니다
        </div>
        <ModelAddForm onAdd={addModel} />
        {!hasStorage && (
          <div
            style={{
              marginTop: 16,
              fontSize: 12,
              color: C.wT,
              background: C.wB,
              padding: "8px 14px",
              borderRadius: 8,
            }}
          >
            저장 기능 미지원 환경 — 데이터는 세션 중에만 유지됩니다
          </div>
        )}
      </div>
    );
  }

  var pendingRevs = revs.filter(function (r) {
    return !r.checked;
  });
  var doneRevs = revs.filter(function (r) {
    return r.checked;
  });

  /* ── MAIN APP ──────────────────────────────────────────── */
  return (
    <div
      style={{
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",
        background: C.bg3,
        color: C.t1,
        position: "relative",
      }}
      onClick={function () {
        setCtx(null);
      }}
    >
      {/* Header */}
      <div
        style={{
          background: C.bg1,
          borderBottom: "1px solid " + C.bd,
          flexShrink: 0,
        }}
      >
        <div
          style={{
            padding: "10px 16px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <BookOpen size={16} color={C.t2} />
            <span style={{ fontWeight: 600, fontSize: 14, color: C.t1 }}>
              로스터 매뉴얼 (Gemini V)
            </span>
            <span style={{ fontSize: 11, color: C.t3 }}>{totalSec}개 섹션</span>
          </div>
          <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
            <button
              style={tabSty("input")}
              onClick={function () {
                setTab("input");
              }}
            >
              <MessageSquare size={12} /> 입력
            </button>
            <button
              style={tabSty("manual")}
              onClick={function () {
                setTab("manual");
              }}
            >
              <BookOpen size={12} /> 매뉴얼
            </button>
            <button
              style={tabSty("drawing")}
              onClick={function () {
                setTab("drawing");
              }}
            >
              <PenLine size={12} /> 도면
              {pendRevs.length > 0 && (
                <span
                  style={{
                    background: C.dB,
                    color: C.dT,
                    borderRadius: 20,
                    padding: "1px 5px",
                    fontSize: 10,
                    fontWeight: 600,
                  }}
                >
                  {pendRevs.length}
                </span>
              )}
            </button>
            <button
              onClick={function () {
                setShowExport(true);
              }}
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                border: "1px solid " + C.bd,
                background: C.bg2,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: C.t2,
                flexShrink: 0,
              }}
              title="내보내기 / 불러오기 / PDF"
            >
              <Layers size={15} />
            </button>
          </div>
        </div>
        {/* Model tabs */}
        <div
          style={{
            padding: "0 16px 10px",
            display: "flex",
            alignItems: "center",
            gap: 6,
            overflowX: "auto",
          }}
        >
          {models.map(function (m) {
            var active = activeId === m.id;
            return (
              <button
                key={m.id}
                onClick={function () {
                  switchModel(m.id);
                }}
                style={{
                  padding: "5px 14px",
                  borderRadius: 20,
                  border: "1.5px solid",
                  borderColor: active ? m.color : C.bd,
                  background: active ? m.color + "18" : "transparent",
                  fontSize: 12,
                  fontWeight: active ? 600 : 400,
                  color: active ? m.color : C.t2,
                  cursor: "pointer",
                  flexShrink: 0,
                  whiteSpace: "nowrap",
                }}
              >
                {m.name}
              </button>
            );
          })}
          <button
            onClick={function () {
              setShowMgr(true);
            }}
            style={{
              padding: "5px 12px",
              borderRadius: 20,
              border: "1px dashed " + C.bdm,
              background: "transparent",
              fontSize: 12,
              color: C.t3,
              cursor: "pointer",
              flexShrink: 0,
              display: "flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <Plus size={12} /> 모델
          </button>
          <button
            onClick={function () {
              setShowMgr(true);
            }}
            style={{
              padding: "5px 10px",
              borderRadius: 20,
              border: "1px solid " + C.bd,
              background: "transparent",
              fontSize: 12,
              color: C.t3,
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            관리
          </button>
        </div>
      </div>

      {/* Import hidden input */}
      <input
        ref={importRef}
        type="file"
        accept=".json"
        style={{ display: "none" }}
        onChange={importJSON}
      />

      {/* Export panel */}
      {showExport && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.3)",
            zIndex: 300,
            display: "flex",
            alignItems: "flex-end",
          }}
          onClick={function (e) {
            if (e.target === e.currentTarget) setShowExport(false);
          }}
        >
          <div
            style={{
              width: "100%",
              background: C.bg1,
              borderRadius: "16px 16px 0 0",
              padding: "20px 20px 32px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 20,
              }}
            >
              <div style={{ fontWeight: 600, fontSize: 15, color: C.t1 }}>
                데이터 관리
              </div>
              <button
                onClick={function () {
                  setShowExport(false);
                }}
                style={{
                  border: "none",
                  background: "none",
                  cursor: "pointer",
                  color: C.t3,
                }}
              >
                <X size={20} />
              </button>
            </div>
            {/* Google Drive section */}
            <div
              style={{
                background: "#EBF4FF",
                border: "1px solid #B3D4FF",
                borderRadius: 10,
                padding: "14px 16px",
                marginBottom: 14,
              }}
            >
              <div
                style={{
                  fontWeight: 600,
                  fontSize: 13,
                  color: "#0055BB",
                  marginBottom: 10,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <svg width="18" height="18" viewBox="0 0 87.3 78" fill="none">
                  <path
                    d="M6.6 66.85l3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3L27.5 52H0c0 1.55.4 3.1 1.2 4.5z"
                    fill="#0066DA"
                  />
                  <path
                    d="M43.65 25L29.9 0c-1.35.8-2.5 1.9-3.3 3.3L1.2 47.5C.4 48.9 0 50.45 0 52h27.5z"
                    fill="#00AC47"
                  />
                  <path
                    d="M73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5H59.8l5.85 11.65z"
                    fill="#EA4335"
                  />
                  <path d="M43.65 25L57.4 0H29.9z" fill="#00832D" />
                  <path
                    d="M59.8 52h27.5L73.55 28.5c-.8-1.4-1.95-2.5-3.3-3.3L56.15 52z"
                    fill="#2684FC"
                  />
                  <path d="M43.65 25L56.15 52H27.5z" fill="#00AC47" />
                </svg>
                데이터 저장 / 동기화
              </div>
              {driveMsg !== "" && (
                <div
                  style={{
                    fontSize: 12,
                    padding: "6px 10px",
                    borderRadius: 6,
                    background:
                      driveStatus === "ok"
                        ? "#F0FBF4"
                        : driveStatus === "error"
                        ? "#FFF0EE"
                        : "#F5F5F7",
                    color:
                      driveStatus === "ok"
                        ? "#1A7A3C"
                        : driveStatus === "error"
                        ? "#CC2200"
                        : "#48484A",
                    marginBottom: 10,
                    lineHeight: 1.5,
                  }}
                >
                  {driveMsg}
                </div>
              )}
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    onClick={function () {
                      saveToDrive(false);
                    }}
                    disabled={driveStatus === "saving"}
                    style={{
                      flex: 1,
                      padding: "10px 6px",
                      borderRadius: 8,
                      border: "none",
                      background: driveStatus === "saving" ? "#aaa" : "#0055BB",
                      color: "#FFF",
                      cursor: driveStatus === "saving" ? "default" : "pointer",
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  >
                    {driveStatus === "saving"
                      ? "준비 중..."
                      : "💾 다운로드 (텍스트)"}
                  </button>
                  <button
                    onClick={function () {
                      saveToDrive(true);
                    }}
                    disabled={driveStatus === "saving"}
                    style={{
                      flex: 1,
                      padding: "10px 6px",
                      borderRadius: 8,
                      border: "1px solid #0055BB",
                      background: "#EBF4FF",
                      color: "#0055BB",
                      cursor: driveStatus === "saving" ? "default" : "pointer",
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  >
                    {driveStatus === "saving"
                      ? "준비 중..."
                      : "🖼 다운로드 (사진)"}
                  </button>
                </div>
                <button
                  onClick={function () {
                    loadFromDrive();
                  }}
                  style={{
                    width: "100%",
                    padding: "10px 6px",
                    borderRadius: 8,
                    border: "1px solid #B3D4FF",
                    background: "#EBF4FF",
                    color: "#0055BB",
                    cursor: "pointer",
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  📂 파일 불러오기
                </button>
              </div>
            </div>

            {/* Divider */}
            <div
              style={{
                fontSize: 11,
                fontWeight: 600,
                color: C.t3,
                marginBottom: 10,
                textTransform: "uppercase",
                letterSpacing: 0.5,
              }}
            >
              로컬 백업
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <button
                onClick={function () {
                  exportFullJSON();
                  setShowExport(false);
                }}
                style={{
                  padding: "12px 14px",
                  borderRadius: 10,
                  border: "1px solid " + C.bd,
                  background: C.bg2,
                  cursor: "pointer",
                  fontSize: 13,
                  fontWeight: 500,
                  color: C.t1,
                  textAlign: "left",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <span
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 6,
                    background: "#185FA518",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <BookOpen size={15} color="#185FA5" />
                </span>
                <div>
                  <div>JSON 내보내기</div>
                  <div
                    style={{
                      fontSize: 11,
                      color: C.t3,
                      fontWeight: 400,
                      marginTop: 1,
                    }}
                  >
                    모든 모델 데이터를 텍스트로 복사
                  </div>
                </div>
              </button>
              <button
                onClick={function () {
                  importRef.current && importRef.current.click();
                  setShowExport(false);
                }}
                style={{
                  padding: "12px 14px",
                  borderRadius: 10,
                  border: "1px solid " + C.bd,
                  background: C.bg2,
                  cursor: "pointer",
                  fontSize: 13,
                  fontWeight: 500,
                  color: C.t1,
                  textAlign: "left",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <span
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 6,
                    background: "#3B6D1118",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <Plus size={15} color="#3B6D11" />
                </span>
                <div>
                  <div>JSON 불러오기</div>
                  <div
                    style={{
                      fontSize: 11,
                      color: C.t3,
                      fontWeight: 400,
                      marginTop: 1,
                    }}
                  >
                    백업 파일을 이 기기에 복원
                  </div>
                </div>
              </button>
              <button
                onClick={function () {
                  printManual();
                  setShowExport(false);
                }}
                style={{
                  padding: "12px 14px",
                  borderRadius: 10,
                  border: "1px solid " + C.bd,
                  background: C.bg2,
                  cursor: "pointer",
                  fontSize: 13,
                  fontWeight: 500,
                  color: C.t1,
                  textAlign: "left",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <span
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 6,
                    background: "#993C1D18",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <PenLine size={15} color="#993C1D" />
                </span>
                <div>
                  <div>PDF / 인쇄</div>
                  <div
                    style={{
                      fontSize: 11,
                      color: C.t3,
                      fontWeight: 400,
                      marginTop: 1,
                    }}
                  >
                    현재 모델 매뉴얼 출력
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── INPUT TAB ──────────────────────────────────────── */}
      {tab === "input" && (
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          {/* Date bar */}
          <div
            style={{
              background: C.bg1,
              borderBottom: "1px solid " + C.bd,
              padding: "8px 16px",
              display: "flex",
              alignItems: "center",
              gap: 10,
              flexShrink: 0,
            }}
          >
            <Calendar size={14} color={C.t3} />
            <span style={{ fontSize: 12, color: C.t3 }}>작업 날짜</span>
            <input
              type="date"
              value={workDate}
              onChange={function (e) {
                setWorkDate(e.target.value);
              }}
              style={{
                border: "1px solid " + C.bd,
                borderRadius: 6,
                padding: "3px 8px",
                fontSize: 13,
                color: C.t1,
                background: C.bg2,
                outline: "none",
                fontFamily: "inherit",
              }}
            />
            {workDate !== today() && (
              <span
                style={{
                  fontSize: 11,
                  background: C.wB,
                  color: C.wT,
                  padding: "2px 8px",
                  borderRadius: 20,
                }}
              >
                과거 날짜
              </span>
            )}
            <button
              onClick={function () {
                setWorkDate(today());
              }}
              style={{
                marginLeft: "auto",
                fontSize: 11,
                color: C.t3,
                border: "none",
                background: "none",
                cursor: "pointer",
              }}
            >
              오늘로
            </button>
          </div>
          {/* Chat */}
          <div style={{ flex: 1, overflowY: "auto", padding: "20px 16px 8px" }}>
            {chat.length === 0 && (
              <div style={{ textAlign: "center", paddingTop: 40 }}>
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: "50%",
                    background: C.bg2,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    margin: "0 auto 12px",
                  }}
                >
                  <MessageSquare size={20} color={C.t2} />
                </div>
                <div
                  style={{
                    fontSize: 14,
                    fontWeight: 600,
                    color: C.t2,
                    marginBottom: 6,
                  }}
                >
                  {activeModel
                    ? activeModel.name + " — 현장 기록 입력"
                    : "모델을 선택하세요"}
                </div>
                <div style={{ fontSize: 12, color: C.t3, lineHeight: 1.8 }}>
                  수정/삭제도 여기서 말하면 AI가 처리합니다
                </div>
              </div>
            )}
            {chat.map(function (msg, i) {
              if (msg.role === "user") {
                return (
                  <div
                    key={i}
                    style={{
                      marginBottom: 14,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-end",
                    }}
                  >
                    <div style={{ maxWidth: "80%" }}>
                      {msg.previews && msg.previews.length > 0 && (
                        <div
                          style={{
                            display: "flex",
                            gap: 6,
                            marginBottom: 6,
                            justifyContent: "flex-end",
                          }}
                        >
                          {msg.previews.map(function (p, j) {
                            return (
                              <img
                                key={j}
                                src={p}
                                style={{
                                  width: 58,
                                  height: 58,
                                  borderRadius: 8,
                                  objectFit: "cover",
                                  border: "1px solid " + C.bd,
                                }}
                              />
                            );
                          })}
                        </div>
                      )}
                      {msg.text && (
                        <div
                          style={{
                            background: C.t1,
                            color: "#FFF",
                            padding: "10px 14px",
                            borderRadius: "18px 18px 4px 18px",
                            fontSize: 14,
                            lineHeight: 1.6,
                            whiteSpace: "pre-wrap",
                          }}
                        >
                          {msg.text}
                        </div>
                      )}
                    </div>
                  </div>
                );
              }
              if (msg.kind === "question") {
                return (
                  <div
                    key={i}
                    style={{
                      marginBottom: 14,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-start",
                    }}
                  >
                    <div style={{ fontSize: 11, color: C.t3, marginBottom: 4 }}>
                      AI 비서
                    </div>
                    <div
                      style={{
                        maxWidth: "85%",
                        background: C.bg1,
                        border: "1px solid " + C.iBd,
                        borderRadius: "4px 18px 18px 18px",
                        padding: "12px 16px",
                      }}
                    >
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: C.iT,
                          marginBottom: 6,
                        }}
                      >
                        확인이 필요합니다
                      </div>
                      <div
                        style={{ fontSize: 14, lineHeight: 1.6, color: C.t1 }}
                      >
                        {msg.text}
                      </div>
                      {msg.reason && (
                        <div
                          style={{ fontSize: 11, color: C.t3, marginTop: 6 }}
                        >
                          {msg.reason}
                        </div>
                      )}
                    </div>
                  </div>
                );
              }
              if (msg.kind === "edit_done") {
                return (
                  <div
                    key={i}
                    style={{
                      marginBottom: 14,
                      alignItems: "flex-start",
                      display: "flex",
                      flexDirection: "column",
                    }}
                  >
                    <div style={{ fontSize: 11, color: C.t3, marginBottom: 4 }}>
                      AI 비서
                    </div>
                    <div
                      style={{
                        background: C.sB,
                        border: "1px solid " + C.sBd,
                        borderRadius: "4px 18px 18px 18px",
                        padding: "10px 14px",
                        fontSize: 13,
                        color: C.sT,
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <Check size={14} />
                      {msg.op.op === "delete" ? "삭제했습니다" : "수정했습니다"}
                    </div>
                  </div>
                );
              }
              if (msg.kind === "preview") {
                return (
                  <PreviewCard
                    key={i}
                    data={msg.data}
                    workDate={workDate}
                    revs={revs}
                    onSave={handleSave}
                  />
                );
              }
              if (msg.kind === "error") {
                return (
                  <div key={i} style={{ marginBottom: 14 }}>
                    <div
                      style={{
                        background: C.dB,
                        border: "1px solid " + C.dBd,
                        borderRadius: 8,
                        padding: "10px 14px",
                        fontSize: 13,
                        color: C.dT,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          gap: 8,
                          alignItems: "flex-start",
                          marginBottom: 8,
                        }}
                      >
                        <AlertTriangle
                          size={13}
                          style={{ marginTop: 2, flexShrink: 0 }}
                        />
                        {msg.text}
                      </div>
                      <button
                        onClick={function () {
                          setChat([]);
                          setApiHist([]);
                          setPhase("idle");
                          if (msg.retryText) setInputTxt(msg.retryText);
                        }}
                        style={{
                          fontSize: 12,
                          color: C.dT,
                          border: "1px solid " + C.dBd,
                          background: "transparent",
                          borderRadius: 6,
                          padding: "4px 10px",
                          cursor: "pointer",
                        }}
                      >
                        다시 시도
                      </button>
                    </div>
                  </div>
                );
              }
              return null;
            })}
            {busy && (
              <div style={{ marginBottom: 8 }}>
                <div
                  style={{
                    background: C.bg1,
                    border: "1px solid " + C.bd,
                    borderRadius: 12,
                    padding: "10px 16px",
                    fontSize: 13,
                    color: C.t2,
                    display: "inline-block",
                  }}
                >
                  분석 중...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
          {/* Input bar */}
          <div
            style={{
              background: C.bg1,
              borderTop: "1px solid " + C.bd,
              padding: "12px 16px",
              flexShrink: 0,
            }}
          >
            {images.length > 0 && (
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  marginBottom: 10,
                  flexWrap: "wrap",
                }}
              >
                {images.map(function (img, i) {
                  return (
                    <div key={i} style={{ position: "relative" }}>
                      <img
                        src={img.preview}
                        style={{
                          width: 52,
                          height: 52,
                          borderRadius: 8,
                          objectFit: "cover",
                          border: "1px solid " + C.bd,
                        }}
                      />
                      <button
                        onClick={function () {
                          setImages(function (p) {
                            return p.filter(function (_, j) {
                              return j !== i;
                            });
                          });
                        }}
                        style={{
                          position: "absolute",
                          top: -6,
                          right: -6,
                          width: 18,
                          height: 18,
                          background: C.dB,
                          color: C.dT,
                          border: "1px solid " + C.dBd,
                          borderRadius: "50%",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: 0,
                        }}
                      >
                        <X size={10} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
            <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
              <button
                onClick={function () {
                  fileRef.current && fileRef.current.click();
                }}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 8,
                  border: "1px dashed " + C.bdm,
                  background: "none",
                  cursor: "pointer",
                  flexShrink: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: C.t3,
                }}
              >
                <ImagePlus size={20} />
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple
                style={{ display: "none" }}
                onChange={handleFile}
              />
              <textarea
                value={inputTxt}
                onChange={function (e) {
                  setInputTxt(e.target.value);
                }}
                onKeyDown={function (e) {
                  if (e.key === "Enter" && !e.shiftKey && !busy) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder={
                  phase === "idle"
                    ? "현장 기록 입력… (Enter 전송)"
                    : "AI 질문에 답변하세요…"
                }
                rows={3}
                style={{
                  flex: 1,
                  border: "1px solid " + C.bd,
                  borderRadius: 8,
                  padding: "10px 14px",
                  fontSize: 14,
                  lineHeight: 1.5,
                  resize: "none",
                  outline: "none",
                  fontFamily: "inherit",
                  background: C.bg2,
                  color: C.t1,
                }}
              />
              <button
                onClick={handleSend}
                disabled={!inputTxt.trim() && images.length === 0}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 8,
                  border: "none",
                  background:
                    !inputTxt.trim() && images.length === 0 ? C.bg2 : C.t1,
                  color:
                    !inputTxt.trim() && images.length === 0 ? C.t3 : "#FFF",
                  cursor:
                    !inputTxt.trim() && images.length === 0
                      ? "not-allowed"
                      : "pointer",
                  flexShrink: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Send size={17} />
              </button>
            </div>
            {phase === "done" && (
              <button
                onClick={function () {
                  setChat([]);
                  setApiHist([]);
                  setPending(null);
                  setPhase("idle");
                  setInputTxt("");
                  setImages([]);
                }}
                style={{
                  width: "100%",
                  marginTop: 10,
                  padding: "9px",
                  borderRadius: 8,
                  border: "1px solid " + C.bd,
                  background: "transparent",
                  cursor: "pointer",
                  fontSize: 13,
                  color: C.t2,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                }}
              >
                <Plus size={14} /> 새 기록 입력
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── MANUAL TAB ─────────────────────────────────────── */}
      {tab === "manual" && (
        <div style={{ flex: 1, overflowY: "auto", padding: 16 }}>
          {totalSec === 0 ? (
            <EmptyState
              Icon={BookOpen}
              title={
                activeModel
                  ? activeModel.name + " 매뉴얼이 비어있습니다"
                  : "모델을 선택하세요"
              }
              sub="입력 탭에서 현장 기록을 입력하면 자동으로 구축됩니다"
            />
          ) : (
            STAGES.map(function (stage) {
              const sd = manual[stage.id];
              if (!sd) return null;
              const secs = Object.values(sd.sections || {});
              if (!secs.length) return null;
              const isOpen = openStg[stage.id];
              return (
                <div
                  key={stage.id}
                  style={{
                    background: C.bg1,
                    borderRadius: 12,
                    marginBottom: 10,
                    border: "1px solid " + C.bd,
                    overflow: "hidden",
                  }}
                >
                  <div
                    onClick={function () {
                      setOpenStg(function (p) {
                        return { ...p, [stage.id]: !p[stage.id] };
                      });
                    }}
                    style={{
                      padding: "14px 16px",
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      cursor: "pointer",
                      borderLeft: "3px solid " + stage.col,
                    }}
                  >
                    {React.createElement(stage.Icon, {
                      size: 17,
                      color: stage.col,
                    })}
                    <div style={{ flex: 1 }}>
                      <div
                        style={{ fontWeight: 600, fontSize: 14, color: C.t1 }}
                      >
                        {stage.name}
                      </div>
                      <div style={{ fontSize: 12, color: C.t3 }}>
                        {secs.length}개 섹션
                      </div>
                    </div>
                    {isOpen ? (
                      <ChevronDown size={15} color={C.t3} />
                    ) : (
                      <ChevronRight size={15} color={C.t3} />
                    )}
                  </div>
                  {isOpen &&
                    secs.map(function (sec) {
                      const sk = stage.id + ":" + sec.id;
                      const secOpen = openSec[sk];
                      const bolts = (sec.parts || []).filter(function (p) {
                        return p.isBolt;
                      });
                      const nonBolts = (sec.parts || []).filter(function (p) {
                        return !p.isBolt;
                      });
                      const mops = sec.machining_ops || [];
                      return (
                        <div
                          key={sec.id}
                          style={{ borderTop: "1px solid " + C.bd }}
                        >
                          <LPItem
                            onLongPress={function (e) {
                              openCtx(
                                e,
                                stage.id,
                                sec.id,
                                "section",
                                sec,
                                null
                              );
                            }}
                            onClick={function () {
                              setOpenSec(function (p) {
                                return { ...p, [sk]: !p[sk] };
                              });
                            }}
                          >
                            <div
                              style={{
                                padding: "12px 16px 12px 28px",
                                display: "flex",
                                alignItems: "center",
                                cursor: "pointer",
                                background: C.bg2,
                              }}
                            >
                              <div style={{ flex: 1 }}>
                                <div
                                  style={{
                                    fontWeight: 600,
                                    fontSize: 14,
                                    color: C.t1,
                                  }}
                                >
                                  {sec.name}
                                </div>
                                <div
                                  style={{
                                    fontSize: 11,
                                    color: C.t3,
                                    marginTop: 2,
                                  }}
                                >
                                  부품 {nonBolts.length}종 · 볼트 {bolts.length}
                                  종 · 단계 {(sec.steps || []).length}개
                                  {mops.length > 0 && (
                                    <span
                                      style={{ marginLeft: 6, color: C.wT }}
                                    >
                                      후가공 {mops.length}건
                                    </span>
                                  )}
                                </div>
                              </div>
                              {secOpen ? (
                                <ChevronDown size={14} color={C.t3} />
                              ) : (
                                <ChevronRight size={14} color={C.t3} />
                              )}
                            </div>
                          </LPItem>
                          {secOpen && (
                            <div style={{ padding: "8px 16px 16px 28px" }}>
                              {nonBolts.length > 0 && (
                                <SBlock title="부품 목록">
                                  {nonBolts.map(function (p, i) {
                                    return (
                                      <LPItem
                                        key={i}
                                        onLongPress={function (e) {
                                          openCtx(
                                            e,
                                            stage.id,
                                            sec.id,
                                            "part",
                                            p,
                                            i
                                          );
                                        }}
                                      >
                                        <div
                                          style={{
                                            display: "flex",
                                            alignItems: "center",
                                            gap: 8,
                                            padding: "7px 10px",
                                            background: C.bg2,
                                            borderRadius: 8,
                                            fontSize: 13,
                                            marginBottom: 4,
                                          }}
                                        >
                                          <span
                                            style={{
                                              flex: 1,
                                              fontWeight: 500,
                                              color: C.t1,
                                            }}
                                          >
                                            {p.name}
                                          </span>
                                          <span style={{ color: C.t2 }}>
                                            {p.quantity}
                                            {p.unit || "개"}
                                          </span>
                                          {p.spec && (
                                            <span
                                              style={{
                                                background: C.iB,
                                                color: C.iT,
                                                padding: "2px 8px",
                                                borderRadius: 20,
                                                fontSize: 11,
                                              }}
                                            >
                                              {p.spec}
                                            </span>
                                          )}
                                          <button
                                            onClick={function (e) {
                                              e.stopPropagation();
                                              setEditMod({
                                                stageId: stage.id,
                                                secId: sec.id,
                                                itemType: "part",
                                                item: p,
                                                index: i,
                                              });
                                            }}
                                            style={{
                                              width: 24,
                                              height: 24,
                                              borderRadius: 6,
                                              border: "1px solid " + C.bd,
                                              background: C.bg1,
                                              cursor: "pointer",
                                              display: "flex",
                                              alignItems: "center",
                                              justifyContent: "center",
                                              flexShrink: 0,
                                              color: C.t3,
                                            }}
                                          >
                                            <Edit3 size={12} />
                                          </button>
                                        </div>
                                      </LPItem>
                                    );
                                  })}
                                </SBlock>
                              )}
                              <SBlock title="볼트 / 체결부품">
                                {bolts.map(function (b, i) {
                                  return (
                                    <LPItem
                                      key={i}
                                      onLongPress={function (e) {
                                        openCtx(
                                          e,
                                          stage.id,
                                          sec.id,
                                          "bolt",
                                          b,
                                          i
                                        );
                                      }}
                                    >
                                      <div style={{ position: "relative" }}>
                                        <BoltRow part={b} />
                                        <button
                                          onClick={function (e) {
                                            e.stopPropagation();
                                            setEditMod({
                                              stageId: stage.id,
                                              secId: sec.id,
                                              itemType: "bolt",
                                              item: b,
                                              index: i,
                                            });
                                          }}
                                          style={{
                                            position: "absolute",
                                            top: "50%",
                                            right: 8,
                                            transform: "translateY(-50%)",
                                            width: 24,
                                            height: 24,
                                            borderRadius: 6,
                                            border: "1px solid " + C.bd,
                                            background: C.bg1,
                                            cursor: "pointer",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            color: C.t3,
                                          }}
                                        >
                                          <Edit3 size={12} />
                                        </button>
                                      </div>
                                    </LPItem>
                                  );
                                })}
                                <button
                                  onClick={function () {
                                    setBolt({
                                      stageId: stage.id,
                                      secId: sec.id,
                                      b: { ...BLANK_BOLT },
                                    });
                                  }}
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 6,
                                    marginTop: 6,
                                    padding: "7px 12px",
                                    borderRadius: 8,
                                    border: "1px dashed " + C.bdm,
                                    background: "transparent",
                                    cursor: "pointer",
                                    fontSize: 12,
                                    color: C.t2,
                                  }}
                                >
                                  <Plus size={13} /> 볼트 추가
                                </button>
                              </SBlock>
                              {(sec.steps || []).length > 0 && (
                                <SBlock title="작업 순서">
                                  {sec.steps.map(function (step) {
                                    const rev = step.drawingRevisionId
                                      ? revs.find(function (r) {
                                          return (
                                            r.id === step.drawingRevisionId
                                          );
                                        })
                                      : null;
                                    return (
                                      <LPItem
                                        key={step.order}
                                        onLongPress={function (e) {
                                          openCtx(
                                            e,
                                            stage.id,
                                            sec.id,
                                            "step",
                                            step,
                                            step.order
                                          );
                                        }}
                                      >
                                        <div
                                          style={{
                                            border: "1px solid " + C.bd,
                                            borderRadius: 8,
                                            overflow: "hidden",
                                            marginBottom: 8,
                                          }}
                                        >
                                          <div
                                            style={{
                                              padding: "8px 12px",
                                              background: C.bg2,
                                              display: "flex",
                                              alignItems: "center",
                                              gap: 8,
                                            }}
                                          >
                                            <span
                                              style={{
                                                width: 22,
                                                height: 22,
                                                borderRadius: "50%",
                                                background: stage.col,
                                                color: "white",
                                                fontSize: 11,
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "center",
                                                fontWeight: 600,
                                                flexShrink: 0,
                                              }}
                                            >
                                              {step.order}
                                            </span>
                                            <span
                                              style={{
                                                fontWeight: 600,
                                                fontSize: 13,
                                                flex: 1,
                                                color: C.t1,
                                              }}
                                            >
                                              {step.title}
                                            </span>
                                          </div>
                                          <div style={{ padding: "10px 12px" }}>
                                            <div
                                              style={{
                                                fontSize: 13,
                                                lineHeight: 1.6,
                                                color: C.t1,
                                              }}
                                            >
                                              {step.description}
                                            </div>
                                          </div>
                                        </div>
                                      </LPItem>
                                    );
                                  })}
                                </SBlock>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ── DRAWING TAB ────────────────────────────────────── */}
      {tab === "drawing" && (
        <div style={{ flex: 1, overflowY: "auto", padding: 16 }}>
          {revs.length === 0 ? (
            <EmptyState
              Icon={PenLine}
              title="도면 수정 요청 없음"
              sub={
                "조립 기록에서 도면 수정이 필요한 내용을\n입력하면 여기에 자동 기록됩니다"
              }
            />
          ) : (
            <div>
              {pendRevs.length > 0 && (
                <div
                  style={{
                    background: C.wB,
                    border: "1px solid " + C.wBd,
                    borderRadius: 8,
                    padding: "10px 14px",
                    marginBottom: 14,
                    fontSize: 13,
                    color: C.wT,
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <Clock size={14} /> 캐드 도면 수정 대기 중 {pendRevs.length}건
                </div>
              )}
              {pendRevs.length > 0 && (
                <div>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: C.t3,
                      marginBottom: 10,
                      letterSpacing: 0.6,
                    }}
                  >
                    수정 대기
                  </div>
                  {pendRevs.map(function (rev) {
                    return (
                      <RevCard
                        key={rev.id}
                        rev={rev}
                        stage={stageOf(rev.linkedStage)}
                        onToggle={function () {
                          toggleRev(rev.id);
                        }}
                      />
                    );
                  })}
                </div>
              )}
              {doneRevs.length > 0 && (
                <div style={{ marginTop: 16 }}>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: C.t3,
                      marginBottom: 10,
                      letterSpacing: 0.6,
                    }}
                  >
                    수정 완료
                  </div>
                  {doneRevs.map(function (rev) {
                    return (
                      <RevCard
                        key={rev.id}
                        rev={rev}
                        stage={stageOf(rev.linkedStage)}
                        onToggle={function () {
                          toggleRev(rev.id);
                        }}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── MODEL MANAGER ──────────────────────────────────── */}
      {showMgr && (
        <ModelManager
          models={models}
          activeId={activeId}
          onAdd={addModel}
          onRename={renameModel}
          onDelete={deleteModel}
          onClose={function () {
            setShowMgr(false);
          }}
        />
      )}

      {/* ── TOAST ─────────────────────────────────────────── */}
      {toast && (
        <div
          style={{
            position: "fixed",
            bottom: 100,
            left: "50%",
            transform: "translateX(-50%)",
            background: C.t1,
            color: "#FFF",
            padding: "10px 20px",
            borderRadius: 24,
            fontSize: 13,
            fontWeight: 500,
            zIndex: 999,
            boxShadow: "0 4px 16px rgba(0,0,0,0.2)",
            whiteSpace: "nowrap",
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}

/* ── Sub-components ───────────────────────────────────────── */
function SBlock(props) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div
        style={{
          fontSize: 11,
          fontWeight: 600,
          color: C.t3,
          marginBottom: 8,
          textTransform: "uppercase",
          letterSpacing: 0.6,
        }}
      >
        {props.title}
      </div>
      {props.children}
    </div>
  );
}
function EmptyState(props) {
  return (
    <div style={{ textAlign: "center", paddingTop: 60 }}>
      <div
        style={{
          width: 52,
          height: 52,
          borderRadius: "50%",
          background: C.bg2,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          margin: "0 auto 16px",
        }}
      >
        {React.createElement(props.Icon, { size: 22, color: C.t2 })}
      </div>
      <div
        style={{ fontSize: 15, fontWeight: 600, color: C.t2, marginBottom: 8 }}
      >
        {props.title}
      </div>
      <div
        style={{
          fontSize: 13,
          lineHeight: 1.7,
          whiteSpace: "pre-line",
          color: C.t3,
        }}
      >
        {props.sub}
      </div>
    </div>
  );
}
function BoltRow(props) {
  const b = props.part.bolt;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "7px 10px",
        background: C.bg2,
        borderRadius: 8,
        fontSize: 13,
        marginBottom: 4,
      }}
    >
      <span
        style={{
          width: 20,
          height: 20,
          borderRadius: 6,
          background: "#BA751718",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 10,
          fontWeight: 700,
          color: "#BA7517",
          flexShrink: 0,
        }}
      >
        B
      </span>
      <span style={{ flex: 1, fontWeight: 500, color: C.t1 }}>
        {props.part.name}
      </span>
      <span style={{ color: C.t2 }}>
        {props.part.quantity}
        {props.part.unit || "개"}
      </span>
      {b && (
        <span
          style={{
            background: C.wB,
            color: C.wT,
            padding: "2px 8px",
            borderRadius: 20,
            fontSize: 11,
          }}
        >
          {b.material}
        </span>
      )}
    </div>
  );
}
function PickGrp(props) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ fontSize: 12, color: C.t3, marginBottom: 8 }}>
        {props.label}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {props.opts.map(function (opt) {
          var active = props.val === opt;
          return (
            <button
              key={opt}
              onClick={function () {
                props.onSel(opt);
              }}
              style={{
                padding: "6px 14px",
                borderRadius: 20,
                border: "1px solid",
                borderColor: active ? "#1C1C1E" : C.bd,
                background: active ? C.bg2 : "transparent",
                fontSize: 13,
                cursor: "pointer",
                color: C.t1,
                fontWeight: active ? 600 : 400,
              }}
            >
              {opt}
            </button>
          );
        })}
      </div>
      {props.val === "기타" && (
        <input
          value={props.cval}
          onChange={function (e) {
            props.onC(e.target.value);
          }}
          placeholder={props.ph || "기타"}
          style={{
            marginTop: 8,
            width: "100%",
            border: "1px solid " + C.bd,
            borderRadius: 8,
            padding: "8px 12px",
            fontSize: 13,
            background: C.bg2,
            color: C.t1,
            outline: "none",
            boxSizing: "border-box",
          }}
        />
      )}
    </div>
  );
}
function PreviewCard(props) {
  const data = props.data;
  const stage = stageOf(data.stage);
  const sec = data.section;
  const dr = data.drawing_revision;
  const bolts = (sec.parts || []).filter(function (p) {
    return p.isBolt;
  });
  const mops = sec.machining_ops || [];
  return (
    <div
      style={{
        marginBottom: 14,
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        width: "90%",
        maxWidth: 460,
      }}
    >
      <div style={{ fontSize: 11, color: C.t3, marginBottom: 4 }}>AI 비서</div>
      <div
        style={{
          background: C.bg1,
          border: "1px solid " + C.bd,
          borderRadius: 12,
          overflow: "hidden",
          width: "100%",
        }}
      >
        <div
          style={{
            padding: "10px 14px",
            borderBottom: "1px solid " + C.bd,
            display: "flex",
            alignItems: "center",
            gap: 10,
          }}
        >
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: 8,
              background: stage.col + "18",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            {React.createElement(stage.Icon, { size: 15, color: stage.col })}
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: 13, color: C.t1 }}>
              {stage.name} › {sec.name}
            </div>
            <div style={{ fontSize: 11, color: C.t3 }}>
              구조화 완료 · 작업일 {fmt(props.workDate)}
            </div>
          </div>
        </div>
        <div style={{ padding: "12px 14px" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 5,
              marginBottom: 12,
            }}
          >
            <SLine
              col={C.sT}
              bg={C.sB}
              Icon={BookOpen}
              label={
                "매뉴얼 반영 — " +
                (sec.steps || []).length +
                "단계 · 부품 " +
                (sec.parts || []).length +
                "종"
              }
            />
            {bolts.length > 0 && (
              <SLine
                col="#BA7517"
                bg="#BA751712"
                Icon={Package}
                label={"볼트 " + bolts.length + "종 파싱됨"}
              />
            )}
            {mops.length > 0 && (
              <SLine
                col="#534AB7"
                bg="#534AB712"
                Icon={Hammer}
                label={"후가공 " + mops.length + "건"}
              />
            )}
            {dr && (
              <SLine
                col={C.wT}
                bg={C.wB}
                Icon={PenLine}
                label={"도면 수정 요청 — " + dr.part}
              />
            )}
          </div>
          <button
            onClick={props.onSave}
            style={{
              width: "100%",
              padding: "10px",
              background: stage.col,
              color: "white",
              border: "none",
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
              marginTop: 6,
            }}
          >
            저장
          </button>
        </div>
      </div>
    </div>
  );
}
function SLine(props) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "7px 10px",
        background: props.bg,
        borderRadius: 8,
        fontSize: 12,
      }}
    >
      {React.createElement(props.Icon, { size: 13, color: props.col })}
      <span style={{ color: props.col }}>{props.label}</span>
    </div>
  );
}
function RevCard(props) {
  const rev = props.rev;
  const stage = props.stage;
  return (
    <div
      style={{
        background: C.bg1,
        border: "1px solid " + C.bd,
        borderRadius: 12,
        marginBottom: 10,
        overflow: "hidden",
        opacity: rev.checked ? 0.7 : 1,
      }}
    >
      <div
        style={{
          padding: "10px 14px",
          display: "flex",
          alignItems: "flex-start",
          gap: 12,
        }}
      >
        <div style={{ flex: 1 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              marginBottom: 6,
            }}
          >
            <span
              style={{
                fontSize: 11,
                display: "flex",
                alignItems: "center",
                gap: 4,
                color: C.t3,
              }}
            >
              {React.createElement(stage.Icon, { size: 11, color: stage.col })}{" "}
              {stage.name}
            </span>
            <span style={{ fontSize: 11, color: C.t3 }}>· {rev.date}</span>
          </div>
          <div
            style={{
              fontWeight: 600,
              fontSize: 14,
              marginBottom: 4,
              color: C.t1,
            }}
          >
            {rev.part}
          </div>
          <div
            style={{
              fontSize: 12,
              color: C.t2,
              background: C.bg2,
              borderRadius: 8,
              padding: "6px 10px",
              marginBottom: 6,
            }}
          >
            {rev.change}
          </div>
          <div style={{ fontSize: 12, color: C.t3, lineHeight: 1.5 }}>
            {rev.description}
          </div>
        </div>
        <button
          onClick={props.onToggle}
          style={{
            width: 32,
            height: 32,
            borderRadius: 8,
            border: "1px solid",
            borderColor: rev.checked ? C.sBd : C.bd,
            background: rev.checked ? C.sB : "transparent",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <Check size={16} color={rev.checked ? C.sT : C.t3} />
        </button>
      </div>
    </div>
  );
}
function ModelAddForm(props) {
  const [name, setName] = useState("");
  return (
    <div style={{ display: "flex", gap: 8, marginTop: props.mt || 0 }}>
      <input
        value={name}
        onChange={function (e) {
          setName(e.target.value);
        }}
        onKeyDown={function (e) {
          if (e.key === "Enter" && name.trim()) {
            props.onAdd(name.trim());
            setName("");
          }
        }}
        placeholder={props.placeholder || "모델명 입력 (예: 5kg 로스터)"}
        style={{
          flex: 1,
          border: "1px solid " + C.bd,
          borderRadius: 8,
          padding: "10px 12px",
          fontSize: 14,
          background: C.bg2,
          color: C.t1,
          outline: "none",
        }}
      />
      <button
        onClick={function () {
          if (name.trim()) {
            props.onAdd(name.trim());
            setName("");
          }
        }}
        style={{
          padding: "10px 16px",
          borderRadius: 8,
          border: "none",
          background: C.t1,
          color: "#FFF",
          cursor: "pointer",
          fontSize: 14,
          fontWeight: 600,
        }}
      >
        추가
      </button>
    </div>
  );
}
function ModelManager(props) {
  const [editing, setEditing] = useState(null);
  const [editName, setEditName] = useState("");
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.45)",
        zIndex: 150,
        display: "flex",
        alignItems: "flex-end",
      }}
      onClick={function (e) {
        if (e.target === e.currentTarget) props.onClose();
      }}
    >
      <div
        style={{
          width: "100%",
          background: C.bg1,
          borderRadius: "16px 16px 0 0",
          padding: "20px 20px 32px",
          maxHeight: "70vh",
          overflowY: "auto",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 20,
          }}
        >
          <div style={{ fontWeight: 600, fontSize: 15, color: C.t1 }}>
            모델 관리
          </div>
          <button
            onClick={props.onClose}
            style={{
              border: "none",
              background: "none",
              cursor: "pointer",
              color: C.t3,
            }}
          >
            <X size={20} />
          </button>
        </div>
        {props.models.map(function (m, i) {
          return (
            <div
              key={m.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 12px",
                background: C.bg2,
                borderRadius: 8,
                marginBottom: 8,
              }}
            >
              <div
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: "50%",
                  background: MODEL_COLORS[i % MODEL_COLORS.length],
                  flexShrink: 0,
                }}
              />
              {editing === m.id ? (
                <input
                  value={editName}
                  onChange={function (e) {
                    setEditName(e.target.value);
                  }}
                  onKeyDown={function (e) {
                    if (e.key === "Enter") {
                      props.onRename(m.id, editName);
                      setEditing(null);
                    }
                  }}
                  autoFocus
                  style={{
                    flex: 1,
                    border: "1px solid " + C.bd,
                    borderRadius: 6,
                    padding: "4px 8px",
                    fontSize: 14,
                    background: C.bg1,
                    color: C.t1,
                    outline: "none",
                  }}
                />
              ) : (
                <span
                  style={{
                    flex: 1,
                    fontSize: 14,
                    fontWeight: props.activeId === m.id ? 600 : 400,
                    color: C.t1,
                  }}
                >
                  {m.name}
                </span>
              )}
              {editing === m.id ? (
                <button
                  onClick={function () {
                    props.onRename(m.id, editName);
                    setEditing(null);
                  }}
                  style={{
                    fontSize: 12,
                    color: C.sT,
                    border: "none",
                    background: "none",
                    cursor: "pointer",
                    padding: "4px 8px",
                  }}
                >
                  저장
                </button>
              ) : (
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    onClick={function () {
                      setEditing(m.id);
                      setEditName(m.name);
                    }}
                    style={{
                      padding: "4px 8px",
                      borderRadius: 6,
                      border: "1px solid " + C.bd,
                      background: "transparent",
                      cursor: "pointer",
                      fontSize: 12,
                      color: C.t2,
                    }}
                  >
                    <Edit3 size={13} />
                  </button>
                  {props.models.length > 1 && (
                    <button
                      onClick={function () {
                        props.onDelete(m.id);
                      }}
                      style={{
                        padding: "4px 8px",
                        borderRadius: 6,
                        border: "1px solid " + C.dBd,
                        background: C.dB,
                        cursor: "pointer",
                        fontSize: 12,
                        color: C.dT,
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
        <ModelAddForm
          onAdd={props.onAdd}
          mt={12}
          placeholder="새 모델명 입력"
        />
      </div>
    </div>
  );
}
