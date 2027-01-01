import { useEffect, useRef, useState } from 'react';
import { Hand, Headphones, Mic, MicOff, Plus, Users } from 'lucide-react';
import { useLinguaPath } from '../context/LinguaPathContext';
import { PROFICIENCY_LEVELS, type ProficiencyLevel } from '../types';
import { requestMicrophoneStream } from '../lib/lpApi';

export function AudioRoomsView() {
  const { state, createRoom, joinRoom, leaveRoom, toggleRoomHand, showToast } = useLinguaPath();
  const [filter, setFilter] = useState<'all' | 'ar' | 'en' | 'bilingual'>('all');
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [micMuted, setMicMuted] = useState(true);
  const [speakingLevel, setSpeakingLevel] = useState(0);
  const [showCreate, setShowCreate] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newTopic, setNewTopic] = useState('');
  const [newLang, setNewLang] = useState<'ar' | 'en' | 'bilingual'>('ar');
  const [newLevel, setNewLevel] = useState<ProficiencyLevel>('Beginner');
  const [newSchedule, setNewSchedule] = useState('Live Now');

  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const activeRoom = state.rooms.find((r) => r.id === activeRoomId) ?? null;
  const visibleRooms = state.rooms.filter((r) => filter === 'all' || r.language === filter);

  const stopMic = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    setMicMuted(true);
    setSpeakingLevel(0);
  };

  useEffect(() => {
    return () => stopMic();
  }, []);

  const toggleLocalMic = async () => {
    if (!micMuted) {
      stopMic();
      return;
    }
    try {
      const stream = await requestMicrophoneStream();
      streamRef.current = stream;
      const ctx = new AudioContext();
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(buf);
        const avg = buf.reduce((a, b) => a + b, 0) / buf.length;
        setSpeakingLevel(Math.min(100, Math.round(avg * 2)));
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
      setMicMuted(false);
    } catch (err) {
      stopMic();
      showToast(
        err instanceof Error
          ? err.message
          : 'Microphone permission is needed to speak inside a room.',
        'error'
      );
    }
  };

  const handleJoin = (roomId: string) => {
    if (activeRoomId && activeRoomId !== roomId) {
      leaveRoom(activeRoomId);
      stopMic();
    }
    joinRoom(roomId);
    setActiveRoomId(roomId);
  };

  const handleLeave = () => {
    if (activeRoomId) leaveRoom(activeRoomId);
    stopMic();
    setActiveRoomId(null);
  };

  const handleCreateRoom = () => {
    if (!newTitle.trim() || !newTopic.trim()) {
      showToast('Enter a room title and discussion topic.', 'info');
      return;
    }
    createRoom({
      title: newTitle.trim(),
      topic: newTopic.trim(),
      language: newLang,
      level: newLevel,
      hostName: state.profile.fullName || 'Guest Learner',
      isLive: newSchedule === 'Live Now',
      scheduledTime: newSchedule,
    });
    setNewTitle('');
    setNewTopic('');
    setShowCreate(false);
  };

  return (
    <div className="qt-animate-in space-y-5 pb-8">
      <header className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0A1D47]">Live Audio Discussion Rooms</h1>
          <p className="mt-1 text-sm text-slate-600">
            Join moderated Arabic, English, or bilingual speaking circles with real microphone audio monitoring.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((s) => !s)}
          className="inline-flex items-center gap-1.5 self-start rounded-full bg-indigo-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-800"
        >
          <Plus className="h-4 w-4" />
          <span>{showCreate ? 'Close Form' : 'Create / Schedule Room'}</span>
        </button>
      </header>

      {showCreate && (
        <section className="rounded-3xl border border-indigo-200 bg-indigo-50/50 p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#0A1D47]">New Speaking Room</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Room title (e.g., Evening Arabic Café)"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={newTopic}
              onChange={(e) => setNewTopic(e.target.value)}
              placeholder="Discussion topic"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <select
              value={newLang}
              onChange={(e) => setNewLang(e.target.value as 'ar' | 'en' | 'bilingual')}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="ar">Arabic Room</option>
              <option value="en">English Room</option>
              <option value="bilingual">Bilingual AR ↔ EN</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newLevel}
                onChange={(e) => setNewLevel(e.target.value as ProficiencyLevel)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {PROFICIENCY_LEVELS.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
              <input
                type="text"
                value={newSchedule}
                onChange={(e) => setNewSchedule(e.target.value)}
                placeholder="Live Now or time"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={handleCreateRoom}
            className="rounded-full bg-indigo-700 px-5 py-2 text-xs font-bold text-white hover:bg-indigo-800"
          >
            Publish Room
          </button>
        </section>
      )}

      {/* Active Room Stage */}
      {activeRoom && (
        <section className="rounded-3xl bg-gradient-to-br from-[#06122E] to-[#1E1B4B] p-6 text-white shadow-lg space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-emerald-300">
                Connected · {activeRoom.language.toUpperCase()} · {activeRoom.level}
              </p>
              <h2 className="mt-1 text-xl font-extrabold">{activeRoom.title}</h2>
              <p className="text-xs text-slate-300">{activeRoom.topic}</p>
            </div>
            <button
              type="button"
              onClick={handleLeave}
              className="rounded-full bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
            >
              Leave Room
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {activeRoom.participants.map((p) => {
              const isMe = p.id === 'me';
              const isTalking = isMe && !micMuted && speakingLevel > 15;
              return (
                <div
                  key={p.id}
                  className={`rounded-2xl bg-white/10 p-3 text-center transition ${
                    isTalking ? 'ring-2 ring-emerald-400' : ''
                  }`}
                >
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-500 text-sm font-extrabold">
                    {p.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="mt-2 truncate text-xs font-bold">
                    {p.name} {isMe ? '(You)' : ''}
                  </div>
                  <div className="text-[11px] text-slate-300">
                    {p.role === 'moderator' ? 'Moderator' : p.role === 'speaker' ? 'Speaker' : 'Listener'}
                    {p.handRaised ? ' · Hand Raised' : ''}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-white/15 pt-4">
            <button
              type="button"
              onClick={toggleLocalMic}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold transition ${
                micMuted ? 'bg-white text-[#0A1D47]' : 'bg-emerald-500 text-white'
              }`}
            >
              {micMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              <span>{micMuted ? 'Unmute Mic' : 'Mic Live'}</span>
            </button>

            <button
              type="button"
              onClick={() => toggleRoomHand(activeRoom.id)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/25"
            >
              <Hand className="h-4 w-4 text-amber-300" />
              <span>Raise / Lower Hand</span>
            </button>

            {!micMuted && (
              <div className="flex items-center gap-2 text-xs text-emerald-300">
                <span>Input level</span>
                <div className="h-2 w-24 overflow-hidden rounded-full bg-white/15">
                  <div className="h-full bg-emerald-400 transition-all" style={{ width: `${speakingLevel}%` }} />
                </div>
              </div>
            )}
          </div>
          <p className="text-[11px] text-slate-300/80">
            Local microphone capture is active when unmuted; room roster syncs locally in this session.
          </p>
        </section>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap gap-2">
        {([
          { id: 'all', label: 'All Rooms' },
          { id: 'ar', label: 'Arabic Speaking' },
          { id: 'en', label: 'English Speaking' },
          { id: 'bilingual', label: 'Bilingual Bridge' },
        ] as const).map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
              filter === f.id ? 'bg-[#0A1D47] text-white' : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Rooms Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {visibleRooms.map((room) => {
          const isJoined = activeRoomId === room.id;
          return (
            <article key={room.id} className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
              <div>
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className={room.isLive ? 'text-emerald-700' : 'text-amber-700'}>
                    {room.isLive ? 'Live Now' : room.scheduledTime}
                  </span>
                  <span className="text-slate-500">
                    {room.language === 'ar' ? 'Arabic' : room.language === 'en' ? 'English' : 'AR ↔ EN'} · {room.level}
                  </span>
                </div>
                <h3 className="mt-2 text-lg font-extrabold text-[#0A1D47]">{room.title}</h3>
                <p className="mt-1 text-xs text-slate-600">{room.topic}</p>
                <div className="mt-3 flex items-center gap-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Headphones className="h-3.5 w-3.5" />
                    Host: {room.hostName}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" />
                    {room.participants.length}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => (isJoined ? handleLeave() : handleJoin(room.id))}
                className={`mt-4 w-full rounded-full py-2.5 text-xs font-bold transition ${
                  isJoined
                    ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                    : 'bg-indigo-700 text-white hover:bg-indigo-800'
                }`}
              >
                {isJoined ? 'Leave Room' : 'Join Room'}
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}
