"use client";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import * as THREE from "three";
import { Disclaimer } from "@/frontend/components/reading/Disclaimer";
import { HistoryClient } from "@/frontend/components/reading/HistoryClient";
import { FORTUNE_TITLES, HOURS, HOUR_VALUE } from "@/frontend/components/reading/ReadingClient";
import { getStampLabel, ResultView } from "@/frontend/components/reading/ResultView";
import { TarotDeckPicker } from "@/frontend/components/reading/TarotDeckPicker";
import { ChibiCharacter, OUTFITS } from "@/frontend/game/chibiCharacter";
import { createExteriorScene } from "@/frontend/game/exteriorScene";
import { createNpcManager } from "@/frontend/game/npcManager";
import { getAnimDuration, prefersReducedMotion } from "@/frontend/game/reducedMotion";
import { createStationManager, type StationManager } from "@/frontend/game/stations/stationManager";
import { createTempleScene, type TempleSceneContext } from "@/frontend/game/templeScene";
import type { OutfitId, StationId } from "@/frontend/game/types";
import { useReadingStream } from "@/frontend/hooks/useReadingStream";
import { useSpeech } from "@/frontend/hooks/useSpeech";
import { loadHistory, saveReadingToHistory } from "@/frontend/lib/history";
import { ZODIAC_NAMES, type FortuneType } from "@/shared/constants/fortune";
import type { ReadingRequestDto } from "@/shared/types/api";

const STATION_PILLS: Array<{ id: StationId; label: string }> = [
  { id: "xin-que", label: "🎋 Xin quẻ" },
  { id: "tu-vi", label: "📜 Tử vi / Bát tự" },
  { id: "can-xuong", label: "⚖️ Cân xương" },
  { id: "tarot", label: "🃏 Tarot" },
  { id: "hoang-dao", label: "✨ Hoàng đạo / Thần số" },
];

export function TempleGameClient() {
  const formId = useId();
  const canvasRootRef = useRef<HTMLDivElement | null>(null);
  const joyZoneRef = useRef<HTMLDivElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);

  const { text, computed, status, blocked, error, start: startReading, retry } = useReadingStream();
  const speech = useSpeech();

  // Character & Game UI state
  const [playerName, setPlayerName] = useState("Minh An");
  const [outfit, setOutfit] = useState<OutfitId>("ao-dai-do");
  const [started, setStarted] = useState(false);
  const [setupOpen, setSetupOpen] = useState(true);
  const [nearbyStation, setNearbyStation] = useState<{ id: StationId; name: string } | null>(null);
  const [busyAnim, setBusyAnim] = useState(false);
  const [resultOpen, setResultOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyCount, setHistoryCount] = useState(0);
  const [overviewMode, setOverviewMode] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Active reading type (drives ResultView + API)
  const [activeFortuneType, setActiveFortuneType] = useState<FortuneType>("xin-que");

  // Station form states
  const [xinQueTopic, setXinQueTopic] = useState("tinh-duyen");
  const [tuViSubTab, setTuViSubTab] = useState<"tu-vi" | "bat-tu">("tu-vi");
  const [zodiacSubTab, setZodiacSubTab] = useState<"zodiac" | "than-so-hoc">("zodiac");
  const [gender, setGender] = useState<"nam" | "nu">("nam");
  const [tuViTopic, setTuViTopic] = useState("tong-quan");
  const [targetYear, setTargetYear] = useState(new Date().getFullYear());
  const [birthDate, setBirthDate] = useState("1995-08-20");
  const [hourIdx, setHourIdx] = useState("4");
  const [zodiacMode, setZodiacMode] = useState<"horoscope" | "compatibility">("horoscope");
  const [period, setPeriod] = useState("day");
  const [signA, setSignA] = useState<string>(ZODIAC_NAMES[0]);
  const [signB, setSignB] = useState<string>(ZODIAC_NAMES[4]);
  const [spread, setSpread] = useState<"single" | "three" | "celtic">("three");
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [question, setQuestion] = useState("");
  const [followUp, setFollowUp] = useState("");

  // Mutable refs for 60fps Three.js loop
  const templeRef = useRef<TempleSceneContext | null>(null);
  const stationsRef = useRef<StationManager | null>(null);
  const playerRef = useRef<ChibiCharacter | null>(null);
  const startedRef = useRef(false);
  const busyRef = useRef(false);
  const modalOpenRef = useRef(true);
  const zoomRef = useRef(4.6);
  const keysRef = useRef(new Set<string>());
  const joystickRef = useRef({ x: 0, y: 0 });
  const joyPointerRef = useRef<number | null>(null);
  const lastPayloadRef = useRef<ReadingRequestDto | null>(null);
  const savedRunRef = useRef(false);
  const activeFortuneRef = useRef<FortuneType>("xin-que");
  const overviewRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2500);
  }, []);

  useEffect(() => {
    startedRef.current = started;
  }, [started]);

  useEffect(() => {
    overviewRef.current = overviewMode;
  }, [overviewMode]);

  useEffect(() => {
    modalOpenRef.current = setupOpen || resultOpen || historyOpen;
  }, [historyOpen, resultOpen, setupOpen]);

  useEffect(() => {
    setHistoryCount(loadHistory().length);
  }, [historyOpen, resultOpen]);

  // Feed completed sentences to TTS as stream arrives
  useEffect(() => {
    if (status === "streaming" || status === "done") {
      speech.feed(text, status === "done");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, status]);

  // Save completed reading to local encrypted history
  useEffect(() => {
    if (status === "done" && text && computed && !blocked && !savedRunRef.current) {
      savedRunRef.current = true;
      saveReadingToHistory({
        type: activeFortuneRef.current,
        title: FORTUNE_TITLES[activeFortuneRef.current],
        question: question || undefined,
        computed,
        text,
      });
      setHistoryCount(loadHistory().length);
    }
  }, [blocked, computed, question, status, text]);

  // Mount Three.js 3D Temple Scene
  useEffect(() => {
    const root = canvasRootRef.current;
    if (!root) return;

    const temple = createTempleScene(root);
    createExteriorScene(temple.scene, temple.obstacles);
    const stations = createStationManager(temple.scene, temple.obstacles);
    const npcManager = createNpcManager(temple.scene, temple.obstacles);
    const player = new ChibiCharacter("Minh An", "ao-dai-do");
    player.group.position.set(0, 0, 7.2);
    temple.scene.add(player.group);

    templeRef.current = temple;
    stationsRef.current = stations;
    playerRef.current = player;

    const clampZoom = (val: number) => THREE.MathUtils.clamp(val, 2.2, 11.0);
    const applyZoomFov = () => {
      const targetFov = THREE.MathUtils.clamp(38 + zoomRef.current * 3.2, 42, 74);
      if (Math.abs(temple.camera.fov - targetFov) > 0.1) {
        temple.camera.fov = targetFov;
        temple.camera.updateProjectionMatrix();
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!startedRef.current || modalOpenRef.current) return;
      e.preventDefault();
      zoomRef.current = clampZoom(zoomRef.current + e.deltaY * 0.004);
      applyZoomFov();
    };

    let lastPinchDist = 0;
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        lastPinchDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY,
        );
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!startedRef.current || modalOpenRef.current || e.touches.length !== 2) return;
      e.preventDefault();
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY,
      );
      if (lastPinchDist > 0) {
        zoomRef.current = clampZoom(zoomRef.current - (dist - lastPinchDist) * 0.02);
        applyZoomFov();
      }
      lastPinchDist = dist;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName)) return;
      const k = e.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
        keysRef.current.add(k);
        if (startedRef.current && !modalOpenRef.current) e.preventDefault();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    const onResize = () => temple.resize();

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", onTouchStart);
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("resize", onResize);

    const clock = new THREE.Clock();
    let rafId = 0;
    let lastNearId: StationId | null = null;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const reduced = prefersReducedMotion();

      temple.update(elapsed, player.group.position, reduced);
      npcManager.update(elapsed, reduced);

      if (!startedRef.current) {
        if (!reduced) {
          player.group.rotation.y = Math.sin(elapsed * 0.7) * 0.45;
        }
        temple.camera.position.set(1.1, 1.85, 10.1);
        temple.camera.lookAt(-0.4, 1.25, 7.2);
      } else {
        if (!modalOpenRef.current && !busyRef.current) {
          const joy = joystickRef.current;
          const keys = keysRef.current;
          let dx = joy.x;
          let dz = joy.y;
          if (keys.has("a") || keys.has("arrowleft")) dx -= 1;
          if (keys.has("d") || keys.has("arrowright")) dx += 1;
          if (keys.has("w") || keys.has("arrowup")) dz -= 1;
          if (keys.has("s") || keys.has("arrowdown")) dz += 1;

          player.moveWithCollision(dx, dz, dt, temple.obstacles, temple.bounds, reduced);

          const near = stations.getNearestStation(player.group.position);
          const nextNearId = near?.id ?? null;
          if (nextNearId !== lastNearId) {
            lastNearId = nextNearId;
            setNearbyStation(near ? { id: near.id, name: near.name } : null);
          }
        }

        const finishedStation = stations.updateAnimations(dt, reduced);
        if (finishedStation) {
          busyRef.current = false;
          setBusyAnim(false);
          setResultOpen(true);
        }

        if (overviewRef.current) {
          const highCam = new THREE.Vector3(10, 22, 42);
          temple.camera.position.lerp(highCam, reduced ? 1 : 0.08);
          temple.camera.lookAt(8, 3.0, 10);
        } else {
          const isOutside = player.group.position.z > 10.8;
          const maxHeight = isOutside ? 11.0 : 5.5;
          const camHeight = THREE.MathUtils.clamp(1.5 + zoomRef.current * 0.42, 2.0, maxHeight);
          const camX = isOutside
            ? player.group.position.x
            : THREE.MathUtils.clamp(player.group.position.x * 0.72, -7.2, 7.2);
          const camZ = isOutside
            ? player.group.position.z + zoomRef.current * 1.15
            : THREE.MathUtils.clamp(player.group.position.z + zoomRef.current, -8.0, 13.5);
          const targetCam = new THREE.Vector3(camX, camHeight, camZ);
          temple.camera.position.lerp(targetCam, reduced ? 1 : 0.12);
          temple.camera.lookAt(player.group.position.x, 1.35, player.group.position.z - 1.5);
        }
      }

      temple.renderer.render(temple.scene, temple.camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("resize", onResize);
      temple.dispose();
    };
  }, []);

  const adjustZoom = (delta: number) => {
    const temple = templeRef.current;
    if (!temple) return;
    zoomRef.current = THREE.MathUtils.clamp(zoomRef.current + delta, 2.2, 11.0);
    temple.camera.fov = THREE.MathUtils.clamp(38 + zoomRef.current * 3.2, 42, 74);
    temple.camera.updateProjectionMatrix();
  };

  const teleportToStation = (stationId: StationId) => {
    const player = playerRef.current;
    const stations = stationsRef.current;
    if (!player || !stations || busyRef.current) return;
    const entry = stations.getStationById(stationId);
    if (!entry) return;
    player.group.position.copy(entry.interactPos);
    player.faceTowards(entry.lookTarget.x, entry.lookTarget.z);
    setNearbyStation({ id: entry.id, name: entry.name });
  };

  // Virtual Joystick handlers
  const updateJoy = (cx: number, cy: number) => {
    const zone = joyZoneRef.current;
    const knob = joyKnobRef.current;
    if (!zone || !knob) return;
    const rect = zone.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const maxR = rect.width * 0.34;
    let dx = cx - centerX;
    let dy = cy - centerY;
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    joystickRef.current = { x: dx / maxR, y: dy / maxR };
  };

  const resetJoy = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId === joyPointerRef.current) {
      joyPointerRef.current = null;
      if (joyKnobRef.current) joyKnobRef.current.style.transform = "translate(0px, 0px)";
      joystickRef.current = { x: 0, y: 0 };
    }
  };

  const handleSetupSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = playerName.trim().slice(0, 16) || "Minh An";
    setPlayerName(clean);
    playerRef.current?.setName(clean);
    playerRef.current?.setOutfit(outfit);
    setSetupOpen(false);
    if (!started) {
      if (playerRef.current) playerRef.current.group.rotation.y = 0;
      setStarted(true);
    } else {
      showToast(`Đã cập nhật: ${clean}`);
    }
  };

  const toggleTarotCard = (idx: number) => {
    const reqCount = spread === "single" ? 1 : spread === "three" ? 3 : 10;
    setSelectedIndices((prev) => {
      if (prev.includes(idx)) return prev.filter((x) => x !== idx);
      if (prev.length >= reqCount) return [...prev.slice(1), idx];
      return [...prev, idx];
    });
  };

  const triggerStationReading = (e: FormEvent) => {
    e.preventDefault();
    if (!nearbyStation || busyRef.current) return;
    const stations = stationsRef.current;
    const player = playerRef.current;
    if (!stations || !player) return;

    const [y, m, d] = birthDate.split("-").map(Number);
    const hour = hourIdx === "unknown" ? null : HOUR_VALUE[Number(hourIdx)];

    let fortuneType: FortuneType = "xin-que";
    let input: Record<string, unknown> = {};

    if (nearbyStation.id === "xin-que") {
      fortuneType = "xin-que";
      input = { topic: xinQueTopic };
    } else if (nearbyStation.id === "can-xuong") {
      fortuneType = "can-xuong";
      input = { y, m, d, hour };
    } else if (nearbyStation.id === "tarot") {
      fortuneType = "tarot";
      input = { spread, selectedIndices };
    } else if (nearbyStation.id === "hoang-dao") {
      if (zodiacSubTab === "than-so-hoc") {
        fortuneType = "than-so-hoc";
        input = { y, m, d, fullName: playerName, targetYear };
      } else {
        fortuneType = "zodiac";
        input =
          zodiacMode === "compatibility"
            ? { mode: "compatibility", signA, signB }
            : { m, d, period };
      }
    } else {
      if (tuViSubTab === "bat-tu") {
        fortuneType = "bat-tu";
        input = { y, m, d, hour };
      } else {
        fortuneType = "tu-vi";
        input = { name: playerName, gender, y, m, d, hour, topic: tuViTopic, targetYear };
      }
    }

    speech.reset();
    savedRunRef.current = false;
    setCopied(false);
    setActiveFortuneType(fortuneType);
    activeFortuneRef.current = fortuneType;

    const payload: ReadingRequestDto = {
      type: fortuneType,
      input,
      question: question || undefined,
    };
    lastPayloadRef.current = payload;

    const entry = stations.getStationById(nearbyStation.id);
    if (entry) player.faceTowards(entry.lookTarget.x, entry.lookTarget.z);

    busyRef.current = true;
    setBusyAnim(true);

    const dur = getAnimDuration(1.5);
    if (nearbyStation.id === "xin-que") stations.xinQue.startAnim(dur);
    else if (nearbyStation.id === "can-xuong") stations.canXuong.startAnim(dur);
    else if (nearbyStation.id === "tarot") stations.tarot.startAnim(dur);
    else if (nearbyStation.id === "hoang-dao") stations.zodiac.startAnim(dur);
    else stations.tuVi.startAnim(dur);

    void startReading(payload);
  };

  const handleFollowUp = (e: FormEvent) => {
    e.preventDefault();
    if (!followUp.trim() || !lastPayloadRef.current) return;
    speech.reset();
    savedRunRef.current = false;
    setCopied(false);
    const tarotData =
      activeFortuneType === "tarot"
        ? (computed as { cards?: Array<{ position: string; name: string; reversed: boolean }> } | null)
        : null;
    void startReading({
      ...lastPayloadRef.current,
      question: followUp.trim(),
      followUpContext: {
        previousExcerpt: text.slice(0, 600),
        tarotCards: tarotData?.cards,
      },
    });
    setFollowUp("");
  };

  const handleCopyResult = async () => {
    const shareText = `[Chùa Linh - ${FORTUNE_TITLES[activeFortuneType]}]\n\n${text}\n\n(Nội dung mang tính giải trí và tham khảo)`;
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      showToast("Đã chép kết quả vào bộ nhớ tạm!");
    } catch {
      showToast("Không thể tự động chép trên trình duyệt này.");
    }
  };

  const closeResultModal = () => {
    speech.stop();
    setResultOpen(false);
  };

  const requiredTarotCount = spread === "single" ? 1 : spread === "three" ? 3 : 10;
  const busyAi = status === "loading" || status === "streaming";

  return (
    <div className="temple-viewport">
      <div id="canvas-root" ref={canvasRootRef} aria-label="Không gian 3D Chùa Linh" />

      {toast && (
        <div className="toast show" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      {/* Setup Character Modal */}
      {setupOpen && (
        <div id="setup-overlay" role="dialog" aria-modal="true" aria-labelledby="setup-heading">
          <div className="glass-panel setup-card">
            <h1 id="setup-heading" className="setup-title">
              🏮 Chùa Linh — Huyền Học AI
            </h1>
            <p style={{ margin: "0 0 12px", fontSize: "0.92rem" }}>
              Nhập vai khách hành hương dạo bước trong chùa 3D: Xin quẻ, Tử vi 12 cung, Cân xương,
              Tarot, Cung hoàng đạo, Bát tự &amp; Thần số học với AI Gemini và giọng đọc tiếng Việt.
            </p>

            <form onSubmit={handleSetupSubmit}>
              <div className="form-field">
                <label className="form-label" htmlFor={`${formId}-player-name`}>
                  Tên nhân vật (tối đa 16 ký tự)
                </label>
                <input
                  id={`${formId}-player-name`}
                  className="input-control"
                  type="text"
                  maxLength={16}
                  value={playerName}
                  onChange={(e) => {
                    setPlayerName(e.target.value);
                    playerRef.current?.setName(e.target.value || "Hành hương");
                  }}
                  placeholder="Nhập tên của bạn"
                  required
                />
              </div>

              <div className="form-field">
                <span className="form-label" id="outfit-label">
                  Chọn trang phục
                </span>
                <div className="outfit-grid" role="group" aria-labelledby="outfit-label">
                  {OUTFITS.map((item) => {
                    const hex = `#${item.bodyColor.toString(16).padStart(6, "0")}`;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className="outfit-btn"
                        aria-pressed={outfit === item.id}
                        onClick={() => {
                          setOutfit(item.id);
                          playerRef.current?.setOutfit(item.id);
                        }}
                      >
                        <span className="swatch" style={{ background: hex }} />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button type="submit" className="btn btn-primary" style={{ width: "100%" }}>
                {started ? "Cập nhật & Tiếp tục" : "Vào chùa"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* HUD Layer */}
      {started && (
        <div id="hud-layer" className="active">
          <div className="hud-top">
            <div className="glass-panel hud-status">
              <h2>🏮 Chùa Linh</h2>
              <p>
                {busyAnim
                  ? "Đang thực hiện nghi thức & kết nối luận giải..."
                  : nearbyStation
                    ? `Bạn đang ở gian: ${nearbyStation.name}`
                    : "Đi dạo quanh chùa bằng WASD / Joystick hoặc chọn nhanh gian bên phải."}
              </p>
            </div>

            <div className="hud-actions-group">
              <div className="station-shortcuts" role="group" aria-label="Đi nhanh tới các gian">
                {STATION_PILLS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`btn btn-secondary shortcut-btn ${nearbyStation?.id === p.id ? "active-pill" : ""}`}
                    onClick={() => teleportToStation(p.id)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="zoom-controls" role="group" aria-label="Thu nhỏ phóng to góc nhìn">
                <button
                  type="button"
                  className="btn btn-secondary zoom-btn"
                  aria-label="Phóng to"
                  onClick={() => adjustZoom(-1.0)}
                >
                  +
                </button>
                <button
                  type="button"
                  className="btn btn-secondary zoom-btn"
                  aria-label="Thu nhỏ"
                  onClick={() => adjustZoom(1.0)}
                >
                  −
                </button>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                aria-pressed={overviewMode}
                onClick={() => setOverviewMode((v) => !v)}
              >
                {overviewMode ? "🚶 Theo nhân vật" : "🔭 Toàn cảnh"}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSetupOpen(true)}
              >
                👤 Đổi đồ / Tên
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setHistoryOpen(true)}
              >
                📜 Lịch sử ({historyCount})
              </button>
            </div>
          </div>

          <div className="hud-bottom">
            <div
              id="joystick-zone"
              ref={joyZoneRef}
              aria-label="Joystick điều khiển di chuyển"
              onPointerDown={(e) => {
                joyPointerRef.current = e.pointerId;
                e.currentTarget.setPointerCapture(e.pointerId);
                updateJoy(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (e.pointerId === joyPointerRef.current) updateJoy(e.clientX, e.clientY);
              }}
              onPointerUp={resetJoy}
              onPointerCancel={resetJoy}
            >
              <div id="joystick-knob" ref={joyKnobRef} />
            </div>

            {nearbyStation && !busyAnim && !resultOpen && (
              <form
                id="station-box"
                className="glass-panel visible"
                aria-live="polite"
                onSubmit={triggerStationReading}
              >
                <div className="station-header">
                  <h3>{nearbyStation.name}</h3>
                  <Link
                    href={
                      nearbyStation.id === "xin-que"
                        ? "/tu-vi"
                        : nearbyStation.id === "hoang-dao"
                          ? "/cung-hoang-dao"
                          : `/${nearbyStation.id}`
                    }
                    className="station-ext-link"
                  >
                    Mở trang riêng ↗
                  </Link>
                </div>

                {nearbyStation.id === "xin-que" && (
                  <div className="pill-row" role="group" aria-label="Chủ đề xin quẻ">
                    {[
                      ["tinh-duyen", "Tình duyên"],
                      ["su-nghiep", "Sự nghiệp"],
                      ["tai-loc", "Tài lộc"],
                      ["suc-khoe", "Sức khỏe"],
                    ].map(([val, lbl]) => (
                      <button
                        key={val}
                        type="button"
                        className="topic-btn"
                        aria-pressed={xinQueTopic === val}
                        onClick={() => setXinQueTopic(val)}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                )}

                {nearbyStation.id === "tu-vi" && (
                  <>
                    <div className="pill-row" role="group" aria-label="Chọn bộ môn Đông phương">
                      <button
                        type="button"
                        className="topic-btn"
                        aria-pressed={tuViSubTab === "tu-vi"}
                        onClick={() => setTuViSubTab("tu-vi")}
                      >
                        Tử vi 12 cung
                      </button>
                      <button
                        type="button"
                        className="topic-btn"
                        aria-pressed={tuViSubTab === "bat-tu"}
                        onClick={() => setTuViSubTab("bat-tu")}
                      >
                        Bát tự Tứ trụ
                      </button>
                    </div>
                    <div className="grid-2">
                      <div>
                        <label className="form-label" htmlFor={`${formId}-gdate`}>
                          Ngày sinh
                        </label>
                        <input
                          id={`${formId}-gdate`}
                          className="input-control"
                          type="date"
                          required
                          value={birthDate}
                          onChange={(e) => setBirthDate(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="form-label" htmlFor={`${formId}-ghour`}>
                          Giờ sinh
                        </label>
                        <select
                          id={`${formId}-ghour`}
                          className="select-control"
                          value={hourIdx}
                          onChange={(e) => setHourIdx(e.target.value)}
                        >
                          <option value="unknown">Không biết</option>
                          {HOURS.map((h, i) => (
                            <option key={h} value={i}>
                              {h}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    {tuViSubTab === "tu-vi" && (
                      <div className="grid-3">
                        <select
                          aria-label="Giới tính"
                          className="select-control"
                          value={gender}
                          onChange={(e) => setGender(e.target.value as "nam" | "nu")}
                        >
                          <option value="nam">Nam</option>
                          <option value="nu">Nữ</option>
                        </select>
                        <select
                          aria-label="Chủ đề Tử vi"
                          className="select-control"
                          value={tuViTopic}
                          onChange={(e) => setTuViTopic(e.target.value)}
                        >
                          <option value="tong-quan">Tổng quan</option>
                          <option value="su-nghiep">Sự nghiệp</option>
                          <option value="tinh-duyen">Tình duyên</option>
                          <option value="tai-loc">Tài lộc</option>
                        </select>
                        <input
                          aria-label="Năm xem hạn"
                          className="input-control"
                          type="number"
                          min={1950}
                          max={2099}
                          value={targetYear}
                          onChange={(e) =>
                            setTargetYear(Number(e.target.value) || new Date().getFullYear())
                          }
                        />
                      </div>
                    )}
                  </>
                )}

                {nearbyStation.id === "can-xuong" && (
                  <div className="grid-2">
                    <div>
                      <label className="form-label" htmlFor={`${formId}-cxdate`}>
                        Ngày sinh (dương)
                      </label>
                      <input
                        id={`${formId}-cxdate`}
                        className="input-control"
                        type="date"
                        required
                        value={birthDate}
                        onChange={(e) => setBirthDate(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="form-label" htmlFor={`${formId}-cxhour`}>
                        Giờ sinh
                      </label>
                      <select
                        id={`${formId}-cxhour`}
                        className="select-control"
                        value={hourIdx}
                        onChange={(e) => setHourIdx(e.target.value)}
                      >
                        <option value="unknown">Không biết</option>
                        {HOURS.map((h, i) => (
                          <option key={h} value={i}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {nearbyStation.id === "tarot" && (
                  <>
                    <select
                      aria-label="Kiểu trải bài Tarot"
                      className="select-control"
                      value={spread}
                      onChange={(e) => {
                        setSpread(e.target.value as "single" | "three" | "celtic");
                        setSelectedIndices([]);
                      }}
                    >
                      <option value="single">1 lá (Thông điệp)</option>
                      <option value="three">3 lá (Quá khứ – Hiện tại – Tương lai)</option>
                      <option value="celtic">Celtic Cross (10 lá)</option>
                    </select>
                    <TarotDeckPicker
                      requiredCount={requiredTarotCount}
                      selectedIndices={selectedIndices}
                      onToggle={toggleTarotCard}
                      onClear={() => setSelectedIndices([])}
                    />
                  </>
                )}

                {nearbyStation.id === "hoang-dao" && (
                  <>
                    <div className="pill-row" role="group" aria-label="Chọn bộ môn Tây phương">
                      <button
                        type="button"
                        className="topic-btn"
                        aria-pressed={zodiacSubTab === "zodiac"}
                        onClick={() => setZodiacSubTab("zodiac")}
                      >
                        Cung hoàng đạo
                      </button>
                      <button
                        type="button"
                        className="topic-btn"
                        aria-pressed={zodiacSubTab === "than-so-hoc"}
                        onClick={() => setZodiacSubTab("than-so-hoc")}
                      >
                        Thần số học
                      </button>
                    </div>
                    {zodiacSubTab === "zodiac" ? (
                      <>
                        <div className="pill-row">
                          <button
                            type="button"
                            className="topic-btn"
                            aria-pressed={zodiacMode === "horoscope"}
                            onClick={() => setZodiacMode("horoscope")}
                          >
                            Vận trình cung
                          </button>
                          <button
                            type="button"
                            className="topic-btn"
                            aria-pressed={zodiacMode === "compatibility"}
                            onClick={() => setZodiacMode("compatibility")}
                          >
                            Hợp 2 cung
                          </button>
                        </div>
                        {zodiacMode === "horoscope" ? (
                          <div className="grid-2">
                            <input
                              aria-label="Ngày sinh"
                              className="input-control"
                              type="date"
                              required
                              value={birthDate}
                              onChange={(e) => setBirthDate(e.target.value)}
                            />
                            <select
                              aria-label="Khoảng thời gian"
                              className="select-control"
                              value={period}
                              onChange={(e) => setPeriod(e.target.value)}
                            >
                              <option value="day">Hôm nay</option>
                              <option value="week">Tuần này</option>
                              <option value="month">Tháng này</option>
                            </select>
                          </div>
                        ) : (
                          <div className="grid-2">
                            <select
                              aria-label="Cung thứ nhất"
                              className="select-control"
                              value={signA}
                              onChange={(e) => setSignA(e.target.value)}
                            >
                              {ZODIAC_NAMES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                            <select
                              aria-label="Cung thứ hai"
                              className="select-control"
                              value={signB}
                              onChange={(e) => setSignB(e.target.value)}
                            >
                              {ZODIAC_NAMES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </>
                    ) : (
                      <input
                        aria-label="Ngày sinh Thần số học"
                        className="input-control"
                        type="date"
                        required
                        value={birthDate}
                        onChange={(e) => setBirthDate(e.target.value)}
                      />
                    )}
                  </>
                )}

                <input
                  aria-label="Câu hỏi gửi AI (tùy chọn)"
                  className="input-control"
                  type="text"
                  maxLength={300}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Nhập câu hỏi riêng (không bắt buộc)..."
                />

                <button type="submit" className="btn btn-primary">
                  ✨ Thực hiện &amp; Nghe AI luận giải
                </button>
              </form>
            )}

            <div className="glass-panel controls-note">
              Di chuyển: <strong>WASD</strong> hoặc <strong>Phím mũi tên</strong>
            </div>
          </div>
        </div>
      )}

      {/* Antique Paper Result Modal */}
      {resultOpen && (
        <div
          id="result-modal"
          className="modal-backdrop open"
          role="dialog"
          aria-modal="true"
          aria-labelledby="result-title"
        >
          <div className="modal-shell modal-shell-wide">
            <div className="paper-sheet">
              <div id="result-stamp" className="paper-stamp" aria-hidden="true">
                {getStampLabel(activeFortuneType, computed)}
              </div>
              <p id="result-station" className="paper-station">
                Chùa Linh · {FORTUNE_TITLES[activeFortuneType]}
              </p>
              <h2 id="result-title" className="paper-title">
                Lời Luận Giải Cho {playerName}
              </h2>

              <div className="paper-body">
                <ResultView type={activeFortuneType} data={computed} />

                {(status === "loading" || (status === "streaming" && !text)) && (
                  <p className="paper-line">
                    <em>Thầy đang khai bút luận giải…</em>
                  </p>
                )}

                {status === "error" && (
                  <div className="error-box" role="alert">
                    <p>{error}</p>
                    <button type="button" className="btn btn-primary" onClick={retry}>
                      Thử lại
                    </button>
                  </div>
                )}

                {text && (
                  <div className={blocked ? "crisis-box" : ""} aria-live="polite">
                    <div className="player" style={{ marginTop: 8 }}>
                      {speech.supported ? (
                        speech.enabled ? (
                          <>
                            <button
                              type="button"
                              className="btn btn-primary"
                              onClick={speech.togglePause}
                            >
                              {speech.paused ? "▶ Tiếp tục" : "⏸ Tạm dừng"}
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              onClick={speech.rewindOne}
                            >
                              ⏮ Tua lại 1 câu
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              onClick={speech.stop}
                            >
                              ⏹ Dừng
                            </button>
                            <select
                              value={speech.rate}
                              onChange={(e) => speech.setRate(Number(e.target.value))}
                              aria-label="Tốc độ đọc"
                            >
                              <option value={0.8}>0.8x Chậm</option>
                              <option value={1}>1.0x Vừa</option>
                              <option value={1.25}>1.25x Nhanh</option>
                            </select>
                            {speech.voices.length > 0 && (
                              <select
                                value={speech.selectedVoiceId}
                                onChange={(e) => speech.setVoiceId(e.target.value)}
                                aria-label="Chọn giọng đọc"
                              >
                                <option value="auto">Giọng mặc định</option>
                                {speech.voices.map((v) => (
                                  <option key={v.id} value={v.id}>
                                    {v.label}
                                  </option>
                                ))}
                              </select>
                            )}
                          </>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-gold"
                            onClick={() => speech.start(text, status === "done")}
                          >
                            🔊 Nghe đọc
                          </button>
                        )
                      ) : (
                        <small>Trình duyệt chưa hỗ trợ đọc thành tiếng.</small>
                      )}
                    </div>

                    {speech.enabled && speech.sentences.length > 0 ? (
                      <p className="paper-line text">
                        {speech.sentences.map((s, idx) => (
                          <span
                            key={`${idx}-${s.slice(0, 12)}`}
                            className={idx === speech.activeIndex ? "spoken-active" : undefined}
                          >
                            {s}{" "}
                          </span>
                        ))}
                      </p>
                    ) : (
                      <p className="paper-line text">{text}</p>
                    )}

                    {status === "done" && !blocked && (
                      <form onSubmit={handleFollowUp} className="followup-form">
                        <label htmlFor={`${formId}-paper-followup`}>
                          Hỏi tiếp về lá số / quẻ vừa xem
                        </label>
                        <div className="followup-row">
                          <input
                            id={`${formId}-paper-followup`}
                            type="text"
                            maxLength={300}
                            value={followUp}
                            onChange={(e) => setFollowUp(e.target.value)}
                            placeholder="Ví dụ: Nửa cuối năm cần lưu ý gì?"
                          />
                          <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={busyAi || !followUp.trim()}
                          >
                            Hỏi tiếp
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
              </div>

              <Disclaimer />
            </div>

            <div className="modal-actions">
              {text && !blocked && (
                <button type="button" className="btn btn-gold" onClick={handleCopyResult}>
                  {copied ? "✓ Đã chép" : "📋 Chép kết quả"}
                </button>
              )}
              <button type="button" className="btn btn-primary" onClick={closeResultModal}>
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* History Modal */}
      {historyOpen && (
        <div
          id="history-modal"
          className="modal-backdrop open"
          role="dialog"
          aria-modal="true"
          aria-labelledby="history-heading"
        >
          <div className="glass-panel modal-shell modal-shell-wide">
            <div className="station-header" style={{ marginBottom: 10 }}>
              <h2 id="history-heading" style={{ margin: 0, color: "var(--gold)" }}>
                📜 Lịch sử hành hương
              </h2>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setHistoryOpen(false)}
              >
                Đóng
              </button>
            </div>
            <HistoryClient />
          </div>
        </div>
      )}
    </div>
  );
}
