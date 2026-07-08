import { useState, useEffect, useRef } from "react";

// ── 팔레트 ──────────────────────────────────────────
const P = {
  bg: "#EFF3E8", ink: "#2E3628", sub: "#6F7565", card: "#FFFFFF",
  brown: "#96683C", brownDark: "#6E4A28", gold: "#E3A93C", goldSoft: "#FBF1DA",
  green: "#41794F", greenSoft: "#E8F1E9", red: "#C25547", redSoft: "#F8E9E6",
  cream: "#FAF7EE", line: "#DFE4D2", sky: "#EAF2F8", pink: "#F5E3EA",
};

const fmt = (n) => n.toLocaleString("ko-KR");
const CUSTS = ["🐰", "🦊", "🐻", "🐭", "🦉", "🐢", "🐨", "🦝", "🐹", "🐸"];
const ITEMS = [
  { e: "🍪", n: "쿠키" }, { e: "🍎", n: "사과" }, { e: "🍩", n: "도넛" },
  { e: "🥕", n: "당근" }, { e: "🍇", n: "포도" }, { e: "🧃", n: "주스" },
];
const HATS = [
  { id: "ribbon", e: "🎀", cost: 3 },
  { id: "cap", e: "🧢", cost: 5 },
  { id: "flower", e: "🌸", cost: 7 },
  { id: "crown", e: "👑", cost: 12 },
];

const SAVE_KEY = "dotori-clerk-save";
const loadSave = () => {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
};

const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const CSS = `
@keyframes popIn { 0%{transform:scale(0);opacity:0} 70%{transform:scale(1.3)} 100%{transform:scale(1);opacity:1} }
@keyframes bigPop { 0%{transform:scale(0) rotate(-15deg);opacity:0} 60%{transform:scale(1.4) rotate(5deg)} 100%{transform:scale(1) rotate(0);opacity:1} }
@keyframes bounce2 { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-9px)} }
@keyframes hop { 0%,100%{transform:translateY(0)} 30%{transform:translateY(-16px)} 60%{transform:translateY(0)} 80%{transform:translateY(-6px)} }
@keyframes glowPulse { 0%,100%{box-shadow:0 0 0 0 rgba(227,169,60,.8)} 50%{box-shadow:0 0 0 10px rgba(227,169,60,0)} }
@keyframes shake { 0%,100%{transform:translateX(0)} 25%{transform:translateX(-6px)} 75%{transform:translateX(6px)} }
@keyframes slideIn { 0%{transform:translateX(60px);opacity:0} 100%{transform:translateX(0);opacity:1} }
@keyframes toastUp { 0%{transform:translateY(20px);opacity:0} 15%{transform:translateY(0);opacity:1} 85%{transform:translateY(0);opacity:1} 100%{transform:translateY(-10px);opacity:0} }
.popIn{animation:popIn .3s ease-out both} .bigPop{animation:bigPop .5s ease-out both}
.bounce2{animation:bounce2 1.2s ease-in-out infinite} .hop{animation:hop .7s ease-out}
.glowPulse{animation:glowPulse 1s ease-in-out infinite} .shake{animation:shake .4s ease-in-out}
.slideIn{animation:slideIn .35s ease-out both} .toastUp{animation:toastUp 1.4s ease-out forwards}
`;

// 문제 생성 ────────────────────────────────────────
function makeProblem(level) {
  const cust = pick(CUSTS);
  const item = pick(ITEMS);
  if (level <= 3) {
    // 세기 문제: 손님이 돈을 내고 "얼마게?"
    let c100 = 0, c500 = 0;
    if (level === 1) c100 = rand(3, 9);
    if (level === 2) c100 = rand(11, 19);
    if (level === 3) { c500 = rand(1, 3); c100 = rand(2, 13); }
    const total = c100 * 100 + c500 * 500;
    // 보기: 자릿수 함정 포함
    const coinsN = c100 + c500;
    const wrongs = new Set();
    if (level >= 2) { wrongs.add(coinsN * 1000); wrongs.add(coinsN * 10); }
    wrongs.add(total + 100); wrongs.add(total - 100); wrongs.add(total + 500);
    wrongs.delete(total);
    const w = shuffle([...wrongs].filter((x) => x > 0)).slice(0, 2);
    return { type: "count", cust, item, c100, c500, total, choices: shuffle([total, ...w]) };
  }
  if (level === 4) {
    // 딱 맞게 돈 내기 (가르기)
    const price = pick([600, 700, 800, 900, 1100, 1200]);
    return { type: "pay", cust, item, price, wallet: { b1000: 2, y500: 2, w100: 9 } };
  }
  // level 5: 거스름돈 (지폐 쪼개기)
  const price = pick([600, 700, 800]);
  return { type: "change", cust, item, price, paid: 1000, change: 1000 - price };
}

export default function DotoriClerk() {
  const [screen, setScreen] = useState("home"); // home | play | shop
  const [save] = useState(loadSave);
  const [acorns, setAcorns] = useState(save.acorns ?? 0);
  const [level, setLevel] = useState(save.level ?? 1);
  const [levelProg, setLevelProg] = useState(save.levelProg ?? 0); // 3번 맞히면 레벨업
  const [owned, setOwned] = useState(save.owned ?? {});
  const [hat, setHat] = useState(save.hat ?? null);

  const [prob, setProb] = useState(null);
  const [stage, setStage] = useState("work"); // work | quiz | done
  // 세기 문제용
  const [counter100, setCounter100] = useState(0); // 카운터에 남은 ⚪
  const [counter500, setCounter500] = useState(0);
  const [frame, setFrame] = useState(0);   // 십틀에 담긴 ⚪ (0-10)
  const [pair, setPair] = useState(0);     // 🟡 2칸판 (0-2)
  const [bills, setBills] = useState(0);   // 합체로 생긴 💵
  const [merging, setMerging] = useState(false);
  // 내기/거스름돈 문제용
  const [tray, setTray] = useState([]);
  const [wallet, setWallet] = useState({ b1000: 0, y500: 0, w100: 0 });
  const [drawerCoins, setDrawerCoins] = useState(0); // 거스름돈용 ⚪ (쪼개기로 생김)
  const [drawerBills, setDrawerBills] = useState(3);
  const [wrongFlash, setWrongFlash] = useState(false);
  const [toast, setToast] = useState(null);
  const [hopping, setHopping] = useState(false);
  const [levelUpFx, setLevelUpFx] = useState(false);
  const toastTimer = useRef(null);

  const persist = (patch = {}) => {
    const data = { acorns, level, levelProg, owned, hat, ...patch };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (e) { /* 무시 */ }
  };

  const showToast = (text) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(text);
    toastTimer.current = setTimeout(() => setToast(null), 1400);
  };

  // ── 문제 세팅 ──
  const newProblem = (lv = level) => {
    const p = makeProblem(lv);
    setProb(p); setStage("work");
    setWrongFlash(false); setMerging(false);
    if (p.type === "count") {
      setCounter100(p.c100); setCounter500(p.c500);
      setFrame(0); setPair(0); setBills(0);
    }
    if (p.type === "pay") {
      setWallet({ ...p.wallet }); setTray([]);
    }
    if (p.type === "change") {
      setTray([]); setDrawerCoins(0); setDrawerBills(3);
    }
  };

  const startPlay = () => { newProblem(); setScreen("play"); };

  // ── 세기: 동전 옮기기 ──
  const moveW = () => {
    if (counter100 <= 0 || frame >= 10 || merging) return;
    setCounter100(counter100 - 1); setFrame(frame + 1);
  };
  const moveY = () => {
    if (counter500 <= 0 || pair >= 2 || merging) return;
    setCounter500(counter500 - 1); setPair(pair + 1);
  };
  const mergeFrame = () => {
    if (frame < 10) return;
    setMerging(true);
    setTimeout(() => { setFrame(0); setBills((b) => b + 1); setMerging(false); }, 450);
  };
  const mergePair = () => {
    if (pair < 2) return;
    setMerging(true);
    setTimeout(() => { setPair(0); setBills((b) => b + 1); setMerging(false); }, 450);
  };
  // 남은 동전 없고, 합체 대기도 없으면 → 퀴즈로
  useEffect(() => {
    if (!prob || prob.type !== "count" || stage !== "work" || merging) return;
    const pendingMerge = frame >= 10 || pair >= 2;
    if (counter100 === 0 && counter500 === 0 && !pendingMerge) {
      const t = setTimeout(() => setStage("quiz"), 500);
      return () => clearTimeout(t);
    }
  }, [counter100, counter500, frame, pair, merging, prob, stage]);

  // ── 정답 처리 ──
  const correct = () => {
    const newAcorns = acorns + 1;
    setAcorns(newAcorns);
    setHopping(true);
    setTimeout(() => setHopping(false), 750);
    showToast("🌰 +1");
    let nl = level, np = levelProg + 1;
    if (np >= 3 && level < 5) {
      nl = level + 1; np = 0;
      setLevelUpFx(true);
      setTimeout(() => setLevelUpFx(false), 1600);
    }
    if (nl === 5 && np > 3) np = 3; // 최고 레벨에서 진행도 고정
    setLevel(nl); setLevelProg(np);
    persist({ acorns: newAcorns, level: nl, levelProg: np });
    setStage("done");
    setTimeout(() => newProblem(nl), levelUpFx ? 1700 : 1100);
  };
  const wrong = () => {
    setWrongFlash(true);
    setTimeout(() => setWrongFlash(false), 500);
  };

  // ── 퀴즈 선택 ──
  const answer = (v) => {
    if (v === prob.total) correct();
    else wrong();
  };

  // ── 내기 문제 ──
  const trayTotal = tray.reduce((s, v) => s + v, 0);
  const payAdd = (v) => {
    if (!prob || stage !== "work") return;
    const key = v === 1000 ? "b1000" : v === 500 ? "y500" : "w100";
    if (wallet[key] <= 0) return;
    if (trayTotal + v > prob.price) { wrong(); return; }
    setWallet({ ...wallet, [key]: wallet[key] - 1 });
    const nt = [...tray, v];
    setTray(nt);
    if (nt.reduce((s, x) => s + x, 0) === prob.price) {
      setTimeout(correct, 450);
    }
  };
  const payUndo = () => {
    if (tray.length === 0) return;
    const v = tray[tray.length - 1];
    const key = v === 1000 ? "b1000" : v === 500 ? "y500" : "w100";
    setWallet({ ...wallet, [key]: wallet[key] + 1 });
    setTray(tray.slice(0, -1));
  };

  // ── 거스름돈 문제 ──
  const splitBill = () => {
    if (drawerBills <= 0) return;
    setDrawerBills(drawerBills - 1);
    setMerging(true);
    setTimeout(() => { setDrawerCoins((c) => c + 10); setMerging(false); }, 450);
  };
  const changeAdd = () => {
    if (drawerCoins <= 0 || stage !== "work") return;
    if (trayTotal + 100 > prob.change) { wrong(); return; }
    setDrawerCoins(drawerCoins - 1);
    const nt = [...tray, 100];
    setTray(nt);
    if (nt.reduce((s, x) => s + x, 0) === prob.change) {
      setTimeout(correct, 450);
    }
  };
  const changeUndo = () => {
    if (tray.length === 0) return;
    setDrawerCoins(drawerCoins + 1);
    setTray(tray.slice(0, -1));
  };

  // ── 상점 ──
  const buyHat = (h) => {
    if (owned[h.id]) { const nh = hat === h.id ? null : h.id; setHat(nh); persist({ hat: nh }); return; }
    if (acorns < h.cost) return;
    const na = acorns - h.cost;
    const no = { ...owned, [h.id]: true };
    setAcorns(na); setOwned(no); setHat(h.id);
    persist({ acorns: na, owned: no, hat: h.id });
    showToast("🛍️ 샀다!");
  };

  const hatEmoji = hat ? HATS.find((h) => h.id === hat)?.e : null;

  const Doto = ({ size = "text-6xl" }) => (
    <span className={`relative inline-block ${size} ${hopping ? "hop" : ""}`}>
      {hatEmoji && (
        <span className="absolute left-1/2 -translate-x-1/2" style={{ top: "-0.55em", fontSize: "0.55em" }}>{hatEmoji}</span>
      )}
      🐿️
    </span>
  );

  // 금액이 새겨진 돈 (💵1000 / 🟡500 / ⚪100)
  const Money = ({ v, onClick, cls = "" }) => (
    <button onClick={onClick} disabled={!onClick}
      className={`relative active:scale-75 transition-transform ${cls}`}>
      <span className="text-3xl">{v === 1000 ? "💵" : v === 500 ? "🟡" : "⚪"}</span>
      <span className="absolute inset-0 flex items-center justify-center font-black pointer-events-none"
        style={{ fontSize: 9, color: v === 1000 ? "#fff" : v === 500 ? "#6E4A28" : "#7d8272", textShadow: v === 1000 ? "0 1px 2px rgba(0,0,0,.85)" : "none" }}>
        {v}
      </span>
    </button>
  );

  const Screen = ({ children }) => (
    <div className="min-h-screen flex justify-center" style={{ background: P.bg }}>
      <style>{CSS}</style>
      <div className="w-full max-w-md px-4 py-5 relative" style={{ color: P.ink, fontFamily: "'Pretendard','Apple SD Gothic Neo',sans-serif" }}>
        {children}
        {toast && (
          <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-50 toastUp rounded-full px-5 py-2.5 text-lg font-black"
            style={{ background: P.ink, color: "#fff" }}>
            {toast}
          </div>
        )}
        {levelUpFx && (
          <div className="fixed inset-0 z-40 flex items-center justify-center pointer-events-none">
            <div className="bigPop rounded-3xl px-8 py-6 text-center" style={{ background: P.gold, color: "#fff" }}>
              <div className="text-4xl mb-1">⭐</div>
              <div className="text-xl font-black">레벨 {level}!</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  // ══ 홈 ══
  if (screen === "home") {
    return (
      <Screen>
        <div className="rounded-3xl p-6 text-center mb-3" style={{ background: P.card, border: `1.5px solid ${P.line}` }}>
          <div className="mb-2"><Doto size="text-7xl" /></div>
          <h1 className="text-2xl font-black mb-1" style={{ color: P.brownDark }}>도토 가게 점원 놀이</h1>
          <div className="flex justify-center items-center gap-3 my-3">
            <span className="rounded-full px-3 py-1.5 font-black text-sm" style={{ background: P.goldSoft, color: P.brownDark }}>🌰 {acorns}</span>
            <span className="rounded-full px-3 py-1.5 font-black text-sm" style={{ background: P.greenSoft, color: P.green }}>
              {"⭐".repeat(level)}{"☆".repeat(5 - level)}
            </span>
          </div>
          <button onClick={startPlay}
            className="w-full rounded-2xl py-4 font-black text-lg active:scale-95 transition-transform mb-2"
            style={{ background: P.brown, color: "#fff" }}>
            🔔 손님 받기!
          </button>
          <button onClick={() => setScreen("shop")}
            className="w-full rounded-2xl py-3 font-black text-base active:scale-95 transition-transform"
            style={{ background: P.pink, color: P.brownDark }}>
            🛍️ 도토 꾸미기
          </button>
        </div>
      </Screen>
    );
  }

  // ══ 꾸미기 상점 ══
  if (screen === "shop") {
    return (
      <Screen>
        <div className="rounded-3xl p-5 text-center mb-3" style={{ background: P.card, border: `1.5px solid ${P.line}` }}>
          <div className="mb-2"><Doto size="text-7xl" /></div>
          <div className="rounded-full inline-block px-3 py-1.5 font-black text-sm mb-3" style={{ background: P.goldSoft, color: P.brownDark }}>🌰 {acorns}</div>
          <div className="grid grid-cols-2 gap-2">
            {HATS.map((h) => {
              const isOwned = owned[h.id];
              const wearing = hat === h.id;
              const cant = !isOwned && acorns < h.cost;
              return (
                <button key={h.id} onClick={() => buyHat(h)} disabled={cant}
                  className="rounded-2xl p-3 text-center active:scale-95 transition-transform"
                  style={{
                    background: wearing ? P.goldSoft : P.cream,
                    border: `2px solid ${wearing ? P.gold : P.line}`,
                    opacity: cant ? 0.45 : 1,
                  }}>
                  <div className="text-4xl mb-1">{h.e}</div>
                  <div className="text-xs font-black">
                    {wearing ? "착용 중 ✓" : isOwned ? "입기" : `🌰 ${h.cost}`}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        <button onClick={() => setScreen("home")}
          className="w-full rounded-2xl py-3 font-black active:scale-95 transition-transform"
          style={{ background: P.brown, color: "#fff" }}>
          ← 돌아가기
        </button>
      </Screen>
    );
  }

  // ══ 플레이 ══
  if (screen === "play" && prob) {
    return (
      <Screen>
        {/* 상단바 */}
        <div className="flex items-center justify-between mb-3">
          <button onClick={() => { setScreen("home"); }} className="rounded-full px-3 py-1.5 font-black text-sm active:scale-90" style={{ background: P.card, border: `1.5px solid ${P.line}` }}>🏠</button>
          <span className="rounded-full px-3 py-1.5 font-black text-sm" style={{ background: P.greenSoft, color: P.green }}>
            ⭐{level} <span style={{ color: P.sub }}>{"●".repeat(Math.min(3, levelProg))}{"○".repeat(Math.max(0, 3 - levelProg))}</span>
          </span>
          <span className="rounded-full px-3 py-1.5 font-black text-sm" style={{ background: P.goldSoft, color: P.brownDark }}>🌰 {acorns}</span>
        </div>

        <div className="rounded-3xl p-4" style={{ background: P.card, border: `1.5px solid ${P.line}` }}>
          {/* ── 세기 문제 ── */}
          {prob.type === "count" && (
            <>
              <div className="text-center mb-3 slideIn" key={prob.cust + prob.total}>
                <span className="text-5xl">{prob.cust}</span>
                <div className="text-base font-black mt-1">
                  {prob.item.e} 주세요! <span className="text-sm" style={{ color: P.sub }}>돈 여기요~</span>
                </div>
              </div>

              {/* 카운터에 흩어진 돈 */}
              <div className="rounded-2xl p-3 mb-2 min-h-[64px]" style={{ background: P.cream, border: `1.5px solid ${P.line}` }}>
                <div className="flex flex-wrap gap-1.5 justify-center">
                  {counter100 === 0 && counter500 === 0
                    ? <span className="text-xs font-bold py-3" style={{ color: P.sub }}>다 옮겼다!</span>
                    : <>
                        {Array.from({ length: counter500 }).map((_, i) => (
                          <Money key={"y" + i} v={500} onClick={moveY} />
                        ))}
                        {Array.from({ length: counter100 }).map((_, i) => (
                          <Money key={"w" + i} v={100} onClick={moveW} />
                        ))}
                      </>}
                </div>
              </div>
              <div className="text-center text-2xl mb-2">⬇️</div>

              {/* 지폐 자리 */}
              {(bills > 0 || prob.c100 > 10 || prob.c500 >= 2) && (
                <div className="rounded-2xl p-2 mb-2 flex gap-1.5 justify-center min-h-[44px] items-center" style={{ background: P.goldSoft }}>
                  {bills === 0
                    ? <span className="text-xs font-bold" style={{ color: P.sub }}>💵 자리</span>
                    : Array.from({ length: bills }).map((_, i) => <Money key={i} v={1000} cls="bigPop" />)}
                </div>
              )}

              {/* 🟡 2칸 판 */}
              {prob.c500 > 0 && (
                <button onClick={mergePair} disabled={pair < 2}
                  className={`w-full rounded-2xl p-2 mb-2 ${pair >= 2 ? "glowPulse" : ""}`}
                  style={{ background: "#fff", border: `2px ${pair >= 2 ? "solid" : "dashed"} ${pair >= 2 ? P.gold : P.line}` }}>
                  <div className="flex gap-2 justify-center">
                    {[0, 1].map((i) => (
                      <div key={i} className="w-11 h-11 rounded-xl flex items-center justify-center text-2xl" style={{ background: P.cream }}>
                        {i < pair && (
                          <span className="popIn relative">🟡
                            <span className="absolute inset-0 flex items-center justify-center font-black" style={{ fontSize: 8, color: "#6E4A28" }}>500</span>
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                  {pair >= 2 && <div className="text-xs font-black mt-1" style={{ color: P.gold }}>👆 눌러서 💵로 바꾸기!</div>}
                </button>
              )}

              {/* 십틀 */}
              <button onClick={mergeFrame} disabled={frame < 10}
                className={`w-full rounded-2xl p-2.5 mb-2 ${frame >= 10 ? "glowPulse" : ""}`}
                style={{ background: "#fff", border: `2px ${frame >= 10 ? "solid" : "dashed"} ${frame >= 10 ? P.gold : P.line}` }}>
                <div className="grid grid-cols-5 gap-1.5">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <div key={i} className="aspect-square rounded-lg flex items-center justify-center relative" style={{ background: P.cream }}>
                      {i < frame && (
                        <>
                          <span className="text-2xl popIn">⚪</span>
                          <span className="absolute text-[10px] font-black" style={{ color: P.sub }}>{i + 1}</span>
                        </>
                      )}
                    </div>
                  ))}
                </div>
                {frame >= 10 && <div className="text-xs font-black mt-1.5" style={{ color: P.gold }}>👆 10개 다 찼다! 눌러서 💵로 바꾸기!</div>}
              </button>

              {/* 퀴즈 */}
              {stage === "quiz" && (
                <div className="popIn">
                  <div className="rounded-2xl p-2.5 mb-2 flex items-center justify-center gap-1.5 flex-wrap" style={{ background: P.sky }}>
                    {Array.from({ length: bills }).map((_, i) => <Money key={"b" + i} v={1000} />)}
                    {Array.from({ length: pair }).map((_, i) => <Money key={"y" + i} v={500} />)}
                    {Array.from({ length: frame }).map((_, i) => <Money key={"w" + i} v={100} />)}
                    <span className="text-xl font-black ml-1">= ❓</span>
                  </div>
                  <div className={`grid grid-cols-3 gap-2 ${wrongFlash ? "shake" : ""}`}>
                    {prob.choices.map((c) => (
                      <button key={c} onClick={() => answer(c)}
                        className="rounded-2xl py-3.5 font-black text-base active:scale-90 transition-transform"
                        style={{ background: P.cream, border: `2px solid ${P.line}` }}>
                        {fmt(c)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {stage === "done" && (
                <div className="text-center py-2 bigPop">
                  <span className="text-4xl">⭕</span>
                  <span className="text-2xl font-black ml-2" style={{ color: P.green }}>{fmt(prob.total)}원!</span>
                </div>
              )}
            </>
          )}

          {/* ── 딱 맞게 내기 (가르기) ── */}
          {prob.type === "pay" && (
            <>
              <div className="text-center mb-3 slideIn" key={"pay" + prob.price}>
                <span className="text-5xl">{prob.cust}</span>
                <div className="flex items-center justify-center gap-2 mt-1">
                  <span className="text-3xl">{prob.item.e}</span>
                  <span className="rounded-full px-3 py-1 font-black text-lg" style={{ background: P.goldSoft, color: P.brownDark }}>
                    🏷️ {fmt(prob.price)}원
                  </span>
                </div>
                <div className="text-sm font-bold mt-1" style={{ color: P.sub }}>딱 맞게 내볼까?</div>
              </div>

              {/* 내는 접시 */}
              <div className={`rounded-2xl p-3 mb-1 min-h-[56px] flex flex-wrap gap-1.5 items-center justify-center ${wrongFlash ? "shake" : ""}`}
                style={{ background: wrongFlash ? P.redSoft : P.sky, border: `2px dashed ${wrongFlash ? P.red : P.line}` }}>
                {tray.length === 0
                  ? <span className="text-xs font-bold" style={{ color: P.sub }}>여기에 돈 올리기 👇</span>
                  : tray.map((v, i) => <Money key={i} v={v} cls="popIn" />)}
                {tray.length > 0 && <span className="text-base font-black ml-1">= {fmt(trayTotal)}</span>}
              </div>
              {wrongFlash && <div className="text-center text-sm font-black mb-1" style={{ color: P.red }}>너무 많아! 😲</div>}
              {tray.length > 0 && stage === "work" && (
                <button onClick={payUndo} className="w-full rounded-xl py-1.5 mb-2 text-xs font-black" style={{ background: P.bg, color: P.sub }}>↩︎ 하나 되돌리기</button>
              )}

              {/* 내 지갑 */}
              <div className="rounded-2xl p-3" style={{ background: P.cream, border: `1.5px solid ${P.line}` }}>
                <div className="text-[11px] font-black mb-1.5" style={{ color: P.sub }}>👛 내 지갑</div>
                <div className="flex flex-wrap gap-1.5 justify-center">
                  {Array.from({ length: wallet.b1000 }).map((_, i) => (
                    <Money key={"b" + i} v={1000} onClick={() => payAdd(1000)} />
                  ))}
                  {Array.from({ length: wallet.y500 }).map((_, i) => (
                    <Money key={"y" + i} v={500} onClick={() => payAdd(500)} />
                  ))}
                  {Array.from({ length: wallet.w100 }).map((_, i) => (
                    <Money key={"w" + i} v={100} onClick={() => payAdd(100)} />
                  ))}
                </div>
              </div>
              {stage === "done" && (
                <div className="text-center py-2 bigPop">
                  <span className="text-4xl">⭕</span>
                  <span className="text-2xl font-black ml-2" style={{ color: P.green }}>딱 맞았다!</span>
                </div>
              )}
            </>
          )}

          {/* ── 거스름돈 (지폐 쪼개기) ── */}
          {prob.type === "change" && (
            <>
              <div className="text-center mb-3 slideIn" key={"chg" + prob.price}>
                <span className="text-5xl">{prob.cust}</span>
                <div className="flex items-center justify-center gap-2 mt-1 text-lg font-black">
                  <span>🏷️{fmt(prob.price)}</span>
                  <span>→</span>
                  <span>💵 {fmt(prob.paid)} 냈어요!</span>
                </div>
                <div className="rounded-full inline-block px-3 py-1 mt-1 font-black" style={{ background: P.redSoft, color: P.red }}>
                  거스름돈 {fmt(prob.change)}원 주기!
                </div>
              </div>

              {/* 거스름돈 접시 */}
              <div className={`rounded-2xl p-3 mb-2 min-h-[56px] flex flex-wrap gap-1.5 items-center justify-center ${wrongFlash ? "shake" : ""}`}
                style={{ background: wrongFlash ? P.redSoft : P.sky, border: `2px dashed ${wrongFlash ? P.red : P.line}` }}>
                {tray.length === 0
                  ? <span className="text-xs font-bold" style={{ color: P.sub }}>여기에 거스름돈 담기 👇</span>
                  : tray.map((v, i) => <Money key={i} v={100} cls="popIn" />)}
                {tray.length > 0 && <span className="text-base font-black ml-1">= {fmt(trayTotal)}</span>}
              </div>
              {tray.length > 0 && stage === "work" && (
                <button onClick={changeUndo} className="w-full rounded-xl py-1.5 mb-2 text-xs font-black" style={{ background: P.bg, color: P.sub }}>↩︎ 하나 되돌리기</button>
              )}

              {/* 돈통 */}
              <div className="rounded-2xl p-3" style={{ background: P.cream, border: `1.5px solid ${P.line}` }}>
                <div className="text-[11px] font-black mb-1.5" style={{ color: P.sub }}>🗄️ 가게 돈통</div>
                {drawerCoins === 0 && (
                  <div className="text-center text-xs font-black mb-2" style={{ color: P.red }}>
                    앗, ⚪가 없네?! 💵를 눌러서 쪼개자!
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5 justify-center mb-1">
                  {Array.from({ length: drawerBills }).map((_, i) => (
                    <Money key={"b" + i} v={1000} onClick={splitBill} cls={drawerCoins === 0 && !merging ? "bounce2" : ""} />
                  ))}
                </div>
                {merging && <div className="text-center text-lg bigPop">💵 → ⚪×10 !</div>}
                {drawerCoins > 0 && (
                  <div className="grid grid-cols-5 gap-1.5 justify-items-center rounded-xl p-2 mx-auto" style={{ background: "#fff", maxWidth: 230 }}>
                    {Array.from({ length: drawerCoins }).map((_, i) => (
                      <Money key={"w" + i} v={100} onClick={changeAdd} cls="popIn" />
                    ))}
                  </div>
                )}
              </div>
              {stage === "done" && (
                <div className="text-center py-2 bigPop">
                  <span className="text-4xl">⭕</span>
                  <span className="text-2xl font-black ml-2" style={{ color: P.green }}>잘 줬다!</span>
                </div>
              )}
            </>
          )}
        </div>

        <div className="text-center mt-3">
          <Doto size="text-5xl" />
        </div>
      </Screen>
    );
  }

  return null;
}
