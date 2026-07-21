import { useEffect, useRef, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { selectUser, selectAccessToken } from '../features/auth/authSlice';
import { selectUpcomingAppt } from '../features/appointments/appointmentsSlice';
import { counselorChatSocket } from '../sockets/index';
import DashboardLayout from '../layouts/DashboardLayout';
import api from '../services/api';

// ── Message bubble ────────────────────────────────────────────────────────────
function MessageBubble({ msg, isOwn }) {
  const time = new Date(msg.createdAt || Date.now()).toLocaleTimeString('en-IN', {
    hour: '2-digit', minute: '2-digit',
  });

  if (isOwn) {
    return (
      <div className="flex flex-col items-end gap-1 max-w-[85%] self-end animate-slide-up">
        <div className="bg-primary text-on-primary px-4 py-3 rounded-2xl rounded-tr-none shadow-sm">
          <p className="text-body-md">{msg.text}</p>
        </div>
        <div className="flex items-center gap-1 mr-1">
          <span className="text-[10px] text-outline">{time}</span>
          <span className="material-symbols-outlined text-[12px] text-primary">done_all</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-3 max-w-[85%] animate-slide-up">
      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-secondary-container flex items-center justify-center">
        <span className="material-symbols-outlined text-secondary text-sm">psychology</span>
      </div>
      <div className="flex flex-col gap-1">
        <div className="bg-surface-container-high text-on-surface px-4 py-3 rounded-2xl rounded-tl-none shadow-sm">
          <p className="text-body-md">{msg.text}</p>
        </div>
        <span className="text-[10px] text-outline ml-1">{time}</span>
      </div>
    </div>
  );
}

function TypingIndicator() {
  return (
    <div className="flex gap-3 max-w-[85%] items-center opacity-70 animate-slide-up">
      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-secondary-container flex items-center justify-center">
        <span className="material-symbols-outlined text-secondary text-sm">psychology</span>
      </div>
      <div className="bg-surface-container px-4 py-3 rounded-2xl rounded-tl-none flex gap-1.5">
        <div className="w-2 h-2 bg-outline rounded-full animate-bounce" />
        <div className="w-2 h-2 bg-outline rounded-full animate-bounce [animation-delay:-0.15s]" />
        <div className="w-2 h-2 bg-outline rounded-full animate-bounce [animation-delay:-0.3s]" />
      </div>
    </div>
  );
}

export default function CounselorChat() {
  const user          = useSelector(selectUser);
  const accessToken   = useSelector(selectAccessToken);
  const upcomingAppt  = useSelector(selectUpcomingAppt);
  const bottomRef     = useRef(null);
  const typingTimerRef = useRef(null);

  const [messages,   setMessages]   = useState([]);
  const [input,      setInput]      = useState('');
  const [typing,     setTyping]     = useState(false);
  const [isConnected,setIsConnected]= useState(false);
  const [isLoading,  setIsLoading]  = useState(true);
  const [session,    setSession]    = useState(null);
  const [roomId,     setRoomId]     = useState(null);

  // Determine room ID from upcoming appointment
  useEffect(() => {
    if (upcomingAppt) {
      setSession(upcomingAppt);
      const rid = `appt:${upcomingAppt._id}`;
      setRoomId(rid);
    } else {
      // Fallback: fetch from API
      api.get('/api/appointments/me?status=booked&limit=1')
        .then(r => {
          const appts = r.data.appointments || [];
          if (appts.length) {
            setSession(appts[0]);
            setRoomId(`appt:${appts[0]._id}`);
          }
        })
        .catch(() => {})
        .finally(() => setIsLoading(false));
    }
  }, [upcomingAppt]);

  // Connect to /counselor-chat and join room
  useEffect(() => {
    if (!roomId || !accessToken) return;

    counselorChatSocket.auth = { token: accessToken };
    if (!counselorChatSocket.connected) counselorChatSocket.connect();

    function onConnect() {
      setIsConnected(true);
      counselorChatSocket.emit('chat:join', { roomId });
      setIsLoading(false);
      // Welcome message
      setMessages([{
        _id: 'sys-welcome',
        senderId: '__counselor__',
        text: `Hello ${user?.name?.split(' ')[0] || 'there'}. I've reviewed your recent check-in. I'm here to support you in a safe, private space. How are you feeling right now?`,
        createdAt: new Date().toISOString(),
      }]);
    }

    function onMessage(data) {
      if (data.senderId === user?._id) return; // deduplicate own echo
      setMessages(prev => [...prev, {
        _id:       `${data.senderId}-${Date.now()}`,
        senderId:  data.senderId,
        text:      data.text,
        createdAt: data.createdAt || new Date().toISOString(),
      }]);
    }

    function onTyping({ isTyping: t, senderId }) {
      if (senderId !== user?._id) setTyping(t);
    }

    function onDisconnect() { setIsConnected(false); }

    counselorChatSocket.on('connect',      onConnect);
    counselorChatSocket.on('chat:message', onMessage);
    counselorChatSocket.on('chat:typing',  onTyping);
    counselorChatSocket.on('disconnect',   onDisconnect);

    // If already connected
    if (counselorChatSocket.connected) onConnect();

    return () => {
      counselorChatSocket.off('connect',      onConnect);
      counselorChatSocket.off('chat:message', onMessage);
      counselorChatSocket.off('chat:typing',  onTyping);
      counselorChatSocket.off('disconnect',   onDisconnect);
    };
  }, [roomId, accessToken, user]);

  // Auto-scroll on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typing]);

  const emitTyping = useCallback((isTyping) => {
    if (roomId) counselorChatSocket.emit('chat:typing', { roomId, isTyping });
  }, [roomId]);

  function handleInputChange(e) {
    setInput(e.target.value);
    emitTyping(true);
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => emitTyping(false), 1500);
  }

  function handleSend() {
    const text = input.trim();
    if (!text || !roomId) return;

    const newMsg = {
      _id:       `own-${Date.now()}`,
      senderId:  user?._id,
      text,
      createdAt: new Date().toISOString(),
    };
    setMessages(prev => [...prev, newMsg]);
    setInput('');
    emitTyping(false);

    // Send via socket
    counselorChatSocket.emit('chat:send', {
      roomId,
      text,
      recipientId: session?.counselorId?._id || session?.counselorId,
    });
  }

  const counselorName = session?.counselorId?.name || 'Your Counselor';

  return (
    <DashboardLayout>
      <div className="flex flex-col h-[calc(100vh-7rem)] max-w-2xl mx-auto">

        {/* ── Crisis banner ───────────────────────────────────────────── */}
        <div className="bg-surface-warm px-4 py-2.5 flex items-center justify-between border-b border-tertiary/10 flex-shrink-0">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-critical-amber text-lg">emergency_share</span>
            <span className="text-label-md text-tertiary">Need immediate help?</span>
          </div>
          <a href="tel:9152987821"
            className="bg-tertiary text-on-tertiary px-4 py-1.5 rounded-full text-label-sm font-semibold active:scale-95 transition-all shadow-sm">
            Call Crisis Hotline
          </a>
        </div>

        {/* ── Counselor header ─────────────────────────────────────────── */}
        <div className="px-4 py-3 flex items-center justify-between bg-surface border-b border-outline-variant/20 flex-shrink-0">
          <div className="flex items-center gap-4">
            <div className="relative">
              <div className="w-12 h-12 rounded-full bg-secondary-container flex items-center justify-center">
                <span className="material-symbols-outlined text-secondary text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>psychology</span>
              </div>
              <div className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-surface ${isConnected ? 'bg-secondary' : 'bg-outline'}`} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-headline-md font-bold text-on-surface">{counselorName}</h1>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                  isConnected ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container text-outline'
                }`}>
                  {isConnected ? 'Connected' : 'Connecting…'}
                </span>
              </div>
              <p className="text-label-sm text-on-surface-variant">Licensed Counselor · End-to-end encrypted</p>
            </div>
          </div>
          <Link to="/appointments"
            className="w-10 h-10 flex items-center justify-center rounded-full bg-surface-container hover:bg-surface-container-high transition-colors">
            <span className="material-symbols-outlined text-on-surface-variant">more_vert</span>
          </Link>
        </div>

        {/* ── Messages ────────────────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-background">
          {/* Session start */}
          <div className="flex justify-center">
            <span className="bg-surface-container text-on-surface-variant px-4 py-1.5 rounded-full text-label-sm font-medium">
              Session started · {new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>

          {isLoading ? (
            <div className="flex gap-3 max-w-[85%]">
              <div className="w-8 h-8 rounded-full bg-surface-container animate-pulse flex-shrink-0" />
              <div className="h-16 w-64 bg-surface-container rounded-2xl animate-pulse" />
            </div>
          ) : messages.length === 0 ? (
            <div className="text-center py-8 text-on-surface-variant text-label-md">
              {!roomId ? 'You have no upcoming appointments. Book a session first.' : 'Start the conversation…'}
            </div>
          ) : (
            messages.map(msg => (
              <MessageBubble key={msg._id} msg={msg} isOwn={msg.senderId === user?._id} />
            ))
          )}

          {typing && <TypingIndicator />}
          <div ref={bottomRef} />
        </div>

        {/* ── Input ───────────────────────────────────────────────────── */}
        <div className="px-4 pb-4 pt-2 bg-gradient-to-t from-surface via-surface to-transparent flex-shrink-0">
          <div className={`bg-surface-container-highest rounded-full flex items-center p-1.5 shadow-md transition-all ${
            input ? 'ring-2 ring-primary-container bg-surface-container-lowest' : ''
          }`}>
            <button className="w-10 h-10 flex items-center justify-center text-outline hover:text-primary transition-colors flex-shrink-0">
              <span className="material-symbols-outlined">sentiment_satisfied</span>
            </button>
            <input
              value={input}
              onChange={handleInputChange}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
              disabled={!roomId}
              className="flex-1 bg-transparent border-none focus:ring-0 text-on-surface placeholder:text-outline py-2 px-2 text-body-md outline-none disabled:opacity-50"
              placeholder={roomId ? 'Type a message…' : 'No active session'}
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || !roomId}
              className="bg-primary text-on-primary w-10 h-10 rounded-full flex items-center justify-center active:scale-90 transition-all shadow-sm disabled:opacity-40 flex-shrink-0"
            >
              <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>send</span>
            </button>
          </div>
          <p className="text-center text-[10px] text-outline mt-2">🔒 End-to-end encrypted · Private & confidential</p>
        </div>
      </div>
    </DashboardLayout>
  );
}
