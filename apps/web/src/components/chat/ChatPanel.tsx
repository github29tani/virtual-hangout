import { useState, useEffect, useRef, useCallback } from 'react';
import { Send, Smile, Reply, Trash2, X } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore.ts';
import { getSocket } from '../../services/socket.ts';
import { apiUrl } from '../../services/api.ts';

interface ChatMessage {
  id: string;
  senderId: string;
  sender?: { id: string; username: string; displayName: string; avatar: string | null };
  content: string;
  type: string;
  replyToId: string | null;
  createdAt: string;
}

interface Props {
  roomId: string;
}

const EMOJIS = ['👍','❤️','😂','😮','😢','🔥','🎉','👏','🎵','🎬'];

export function ChatPanel({ roomId }: Props) {
  const { user } = useAuthStore();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [showEmoji, setShowEmoji] = useState(false);
  const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set());
  const bottomRef = useRef<HTMLDivElement>(null);
  const typingTimeout = useRef<ReturnType<typeof setTimeout>>();

  // Load history
  useEffect(() => {
    fetch(apiUrl(`/rooms/${roomId}/messages`), { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => { if (d.success) setMessages(d.data); });
  }, [roomId]);

  // Socket events
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const onCreated = (msg: ChatMessage) => {
      setMessages((prev) => [...prev, msg]);
    };
    const onDeleted = ({ messageId }: { messageId: string }) => {
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
    };
    const onTyping = ({ userId, isTyping }: { userId: string; isTyping: boolean }) => {
      setTypingUsers((prev) => {
        const next = new Set(prev);
        if (isTyping) next.add(userId); else next.delete(userId);
        return next;
      });
    };

    socket.on('chat:message-created', onCreated);
    socket.on('chat:message-deleted', onDeleted);
    socket.on('chat:typing', onTyping);

    return () => {
      socket.off('chat:message-created', onCreated);
      socket.off('chat:message-deleted', onDeleted);
      socket.off('chat:typing', onTyping);
    };
  }, [roomId]);

  // Auto-scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = useCallback(() => {
    const content = input.trim();
    if (!content) return;
    const socket = getSocket();
    if (!socket) return;

    socket.emit('chat:message', {
      roomId,
      content,
      replyToId: replyTo?.id,
    });

    setInput('');
    setReplyTo(null);
    setShowEmoji(false);
  }, [input, roomId, replyTo]);

  const handleTyping = () => {
    const socket = getSocket();
    if (!socket) return;
    socket.emit('chat:typing', { roomId, isTyping: true });
    clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => {
      socket.emit('chat:typing', { roomId, isTyping: false });
    }, 2000);
  };

  const deleteMessage = (messageId: string) => {
    fetch(apiUrl(`/messages/${messageId}`), { method: 'DELETE', credentials: 'include' })
      .then((r) => r.json())
      .then((d) => { if (d.success) setMessages((p) => p.filter((m) => m.id !== messageId)); });
  };

  const addEmoji = (emoji: string) => {
    setInput((p) => p + emoji);
    setShowEmoji(false);
  };

  const formatTime = (iso: string) => {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getInitials = (name: string) =>
    name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0">
        {messages.length === 0 && (
          <div className="text-center text-text-muted text-sm mt-8">
            No messages yet. Say hello! 👋
          </div>
        )}
        {messages.map((msg) => {
          const isOwn = msg.senderId === user?.id;
          const isSystem = msg.type === 'SYSTEM';

          if (isSystem) {
            return (
              <div key={msg.id} className="text-center text-xs text-text-muted py-1">
                {msg.content}
              </div>
            );
          }

          return (
            <div key={msg.id} className={`group flex gap-2 ${isOwn ? 'flex-row-reverse' : ''}`}>
              {/* Avatar */}
              <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center text-xs font-semibold text-primary flex-shrink-0 overflow-hidden">
                {msg.sender?.avatar ? (
                  <img src={msg.sender.avatar} alt="" className="w-full h-full object-cover" />
                ) : (
                  getInitials(msg.sender?.displayName ?? msg.senderId)
                )}
              </div>

              <div className={`flex flex-col max-w-[75%] ${isOwn ? 'items-end' : 'items-start'}`}>
                {/* Name + time */}
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span className="text-xs font-medium text-text-muted">
                    {msg.sender?.displayName ?? msg.senderId}
                  </span>
                  <span className="text-xs text-text-muted/50">{formatTime(msg.createdAt)}</span>
                </div>

                {/* Reply context */}
                {msg.replyToId && (
                  <div className="text-xs text-text-muted border-l-2 border-primary/40 pl-2 mb-1 italic">
                    Replying to a message
                  </div>
                )}

                {/* Bubble */}
                <div className={`relative rounded-2xl px-3 py-1.5 text-sm break-words ${
                  isOwn
                    ? 'bg-primary text-white rounded-tr-sm'
                    : 'bg-bg-card text-text-main rounded-tl-sm'
                }`}>
                  {msg.content}

                  {/* Actions on hover */}
                  <div className={`absolute top-0 ${isOwn ? 'left-0 -translate-x-full pr-1' : 'right-0 translate-x-full pl-1'} hidden group-hover:flex items-center gap-1`}>
                    <button
                      onClick={() => setReplyTo(msg)}
                      className="p-1 rounded bg-bg-card border border-white/10 hover:border-white/20"
                    >
                      <Reply size={11} className="text-text-muted" />
                    </button>
                    {isOwn && (
                      <button
                        onClick={() => deleteMessage(msg.id)}
                        className="p-1 rounded bg-bg-card border border-white/10 hover:border-error/40"
                      >
                        <Trash2 size={11} className="text-text-muted hover:text-error" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {/* Typing indicator */}
        {typingUsers.size > 0 && (
          <div className="text-xs text-text-muted italic px-2">
            Someone is typing...
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Reply preview */}
      {replyTo && (
        <div className="flex items-center gap-2 px-3 py-2 bg-primary/10 border-t border-white/10">
          <Reply size={12} className="text-primary flex-shrink-0" />
          <span className="text-xs text-text-muted flex-1 truncate">
            Replying to: {replyTo.content.slice(0, 50)}
          </span>
          <button onClick={() => setReplyTo(null)}>
            <X size={12} className="text-text-muted hover:text-text-main" />
          </button>
        </div>
      )}

      {/* Input */}
      <div className="border-t border-white/10 p-2">
        <div className="flex items-end gap-2 bg-bg-secondary rounded-xl px-3 py-2">
          {/* Emoji button */}
          <div className="relative">
            <button
              onClick={() => setShowEmoji((p) => !p)}
              className="text-text-muted hover:text-text-main transition-colors pb-0.5"
            >
              <Smile size={18} />
            </button>
            {showEmoji && (
              <div className="absolute bottom-8 left-0 bg-bg-card border border-white/10 rounded-xl p-2 flex flex-wrap gap-1 w-48 z-10 shadow-xl">
                {EMOJIS.map((e) => (
                  <button
                    key={e}
                    onClick={() => addEmoji(e)}
                    className="text-lg hover:scale-125 transition-transform"
                  >
                    {e}
                  </button>
                ))}
              </div>
            )}
          </div>

          <textarea
            value={input}
            onChange={(e) => { setInput(e.target.value); handleTyping(); }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder="Say something..."
            rows={1}
            className="flex-1 bg-transparent resize-none text-sm text-text-main placeholder-text-muted outline-none max-h-24 leading-5"
          />

          <button
            onClick={sendMessage}
            disabled={!input.trim()}
            className="text-primary hover:text-primary/80 disabled:opacity-30 transition-colors pb-0.5"
          >
            <Send size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
