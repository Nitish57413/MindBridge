import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  fetchRoom, joinRoom, leaveRoom, fetchMessages,
  selectCurrentRoom, selectMyAlias, selectMessages,
  selectTypingUsers, selectRoomsJoining, clearCurrentRoom,
} from '../features/rooms/roomsSlice';
import usePeerRoom from '../hooks/usePeerRoom';
import { aliasToColor, aliasToIcon } from '../utils/aliasUtils';

// ── Avatar component ───────────────────────────────────────────────────────
function PeerAvatar({ alias }) {
  const color = aliasToColor(alias);
  const icon  = aliasToIcon(alias);
  return (
    <div className={`w-8 h-8 rounded-full bg-${color} flex items-center justify-center border border-white/60 flex-shrink-0`}>
      <span className="material-symbols-outlined text-primary text-[18px]">{icon}</span>
    </div>
  );
}

// ── Message bubble ─────────────────────────────────────────────────────────
function MessageBubble({ msg, myAlias, onFlag }) {
  const isMine  = msg.senderAlias === myAlias;
  const isSystem = msg.type === 'system';
  const [showFlag, setShowFlag] = useState(false);

  if (isSystem) {
    return (
      <div className="flex justify-center my-2">
        <div className="bg-surface-container-low px-4 py-1.5 rounded-full border border-outline-variant/30">
          <p className="text-label-sm text-outline">{msg.content}</p>
        </div>
      </div>
    );
  }

  if (isMine) {
    return (
      <div className="flex flex-col gap-1 items-end">
        <div className="flex items-center gap-1 mb-0.5">
          <span className="text-label-sm text-on-surface-variant">You (Anonymous)</span>
        </div>
        <div className="flex flex-row-reverse items-end gap-2 max-w-[85%]">
          <div className="bg-primary text-on-primary shadow-md p-4 rounded-2xl rounded-br-none text-body-md chat-bubble-right">
            {msg.content}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex flex-col gap-1 items-start"
      onMouseEnter={() => setShowFlag(true)}
      onMouseLeave={() => setShowFlag(false)}
    >
      <div className="flex items-center gap-2 mb-0.5">
        <PeerAvatar alias={msg.senderAlias} />
        <span className="text-label-sm text-on-surface-variant">{msg.senderAlias}</span>
      </div>
      <div className="flex items-end gap-2 max-w-[85%] group">
        <div className="bg-surface-container shadow-sm p-4 rounded-2xl rounded-bl-none text-body-md text-on-surface border border-surface-container-high chat-bubble-left">
          {msg.content}
        </div>
        <button
          onClick={() => onFlag(msg._id)}
          className={`p-1 hover:text-critical-amber transition-all ${showFlag ? 'opacity-100' : 'opacity-0'}`}
          title="Flag this message"
        >
          <span className="material-symbols-outlined text-[18px]">flag</span>
        </button>
      </div>
    </div>
  );
}

// ── Typing indicator ───────────────────────────────────────────────────────
function TypingIndicator({ users }) {
  if (users.length === 0) return null;
  const text = users.length === 1
    ? `${users[0]} is typing...`
    : `${users.slice(0, 2).join(', ')} are typing...`;
  return (
    <div className="flex items-center gap-2 px-2 py-1">
      <div className="flex gap-1.5 bg-surface-container-high px-3 py-2 rounded-full">
        {[0, 1, 2].map(i => (
          <div key={i} className="w-1.5 h-1.5 rounded-full bg-on-surface-variant animate-bounce"
            style={{ animationDelay: `${i * 0.2}s` }} />
        ))}
      </div>
      <span className="text-label-sm text-on-surface-variant italic">{text}</span>
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────
export default function PeerRoom() {
  const { id }      = useParams();
  const navigate    = useNavigate();
  const dispatch    = useDispatch();
  const room        = useSelector(selectCurrentRoom);
  const myAlias     = useSelector(selectMyAlias);
  const messages    = useSelector(selectMessages);
  const typingUsers = useSelector(selectTypingUsers);
  const isJoining   = useSelector(selectRoomsJoining);

  const [draft, setDraft]     = useState('');
  const [isSending, setSending] = useState(false);
  const [rateError, setRateError] = useState('');
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // Initialize Socket.io for this room
  const { sendMessage, startTyping, stopTyping, flagMessage } = usePeerRoom(id);

  useEffect(() => {
    dispatch(joinRoom(id));           // HTTP join → gets alias
    dispatch(fetchMessages({ id }));  // load history
    return () => { dispatch(clearCurrentRoom()); };
  }, [dispatch, id]);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = useCallback(async () => {
    if (!draft.trim() || isSending) return;
    setSending(true);
    setRateError('');
    const ack = await sendMessage(draft.trim());
    if (ack?.ok === false) {
      setRateError(ack.error || 'Failed to send');
    }
    setDraft('');
    setSending(false);
    stopTyping();
    inputRef.current?.focus();
  }, [draft, isSending, sendMessage, stopTyping]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInput = (e) => {
    setDraft(e.target.value);
    if (e.target.value) startTyping();
    else stopTyping();
  };

  const handleLeave = async () => {
    await dispatch(leaveRoom(id));
    navigate('/rooms');
  };

  const handleFlag = async (messageId) => {
    await flagMessage(messageId, 'Inappropriate content');
    // Optimistic UI — show brief toast in a real app
  };

  // Room closed while in it
  if (room?.status === 'closed') {
    return (
      <div className="flex flex-col h-screen items-center justify-center bg-background px-8 space-y-4">
        <span className="material-symbols-outlined text-5xl text-on-surface-variant">meeting_room</span>
        <h2 className="text-headline-md font-bold text-on-surface">This room has been closed</h2>
        <button onClick={() => navigate('/rooms')} className="btn-primary">Back to rooms</button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-background overflow-hidden">

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <header className="flex justify-between items-center w-full px-margin-mobile py-4 bg-surface border-b border-outline-variant/30 z-10">
        <div className="flex items-center gap-3">
          <button
            onClick={handleLeave}
            className="w-tap-target-min h-tap-target-min flex items-center justify-center hover:bg-surface-container-low rounded-full transition-colors active:scale-90"
          >
            <span className="material-symbols-outlined text-on-surface-variant">arrow_back</span>
          </button>
          <div>
            <h1 className="text-headline-md font-bold text-primary leading-tight">
              {room?.name || 'Loading…'}
            </h1>
            <p className="text-label-sm text-on-surface-variant">
              {room?.participantCount ?? '…'} peers online
              {myAlias && <span className="ml-2 text-primary font-semibold">· You: {myAlias}</span>}
            </p>
          </div>
        </div>
        <button
          onClick={handleLeave}
          className="text-label-md text-on-surface-variant hover:text-error transition-colors px-4 py-2 rounded-full border border-outline-variant hover:border-error"
        >
          Leave Room
        </button>
      </header>

      {/* ── Privacy banner ─────────────────────────────────────────────── */}
      <div className="px-margin-mobile py-2 bg-surface">
        <div className="bg-surface-blue flex items-center gap-3 px-4 py-2.5 rounded-xl border border-primary-container/10">
          <span className="material-symbols-outlined text-primary text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>lock</span>
          <p className="text-label-md text-primary">You're anonymous here</p>
        </div>
      </div>

      {/* ── Messages ───────────────────────────────────────────────────── */}
      <main className="flex-1 overflow-y-auto px-margin-mobile pt-4 pb-4 space-y-6 hide-scrollbar">
        {isJoining ? (
          <div className="flex justify-center py-8">
            <span className="material-symbols-outlined text-primary animate-spin text-3xl">progress_activity</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center py-10 space-y-2">
            <span className="material-symbols-outlined text-4xl text-on-surface-variant">chat_bubble_outline</span>
            <p className="text-body-md text-on-surface-variant">Be the first to say something 💙</p>
          </div>
        ) : (
          messages.map((msg) => (
            <MessageBubble key={msg._id} msg={msg} myAlias={myAlias} onFlag={handleFlag} />
          ))
        )}

        <TypingIndicator users={typingUsers.filter(a => a !== myAlias)} />
        <div ref={messagesEndRef} />
      </main>

      {/* ── Input ──────────────────────────────────────────────────────── */}
      <div className="px-margin-mobile pb-safe py-3 bg-gradient-to-t from-background via-background to-transparent">
        {rateError && (
          <p className="text-label-sm text-critical-amber mb-2 text-center animate-fade-in">{rateError}</p>
        )}
        <div className="bg-surface border border-outline-variant rounded-[28px] shadow-lg flex items-center p-1.5 focus-within:ring-2 ring-primary-container/30 ring-offset-2 transition-all">
          <button className="w-tap-target-min h-tap-target-min flex items-center justify-center text-on-surface-variant hover:text-primary transition-colors">
            <span className="material-symbols-outlined">add_circle</span>
          </button>
          <input
            ref={inputRef}
            value={draft}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            onBlur={stopTyping}
            placeholder="Share your thoughts..."
            className="flex-1 bg-transparent border-none focus:ring-0 text-body-md py-2 px-2 text-on-surface placeholder:text-outline outline-none"
            maxLength={1000}
            disabled={isSending || room?.status === 'closed'}
          />
          <button
            id="peer-room-send"
            onClick={handleSend}
            disabled={!draft.trim() || isSending || room?.status === 'closed'}
            className="w-tap-target-min h-tap-target-min flex items-center justify-center bg-primary text-on-primary rounded-full shadow-md active:scale-95 transition-transform disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSending ? (
              <span className="material-symbols-outlined animate-spin text-lg">progress_activity</span>
            ) : (
              <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>send</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
