import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { MessageCircle, Send, ArrowLeft } from 'lucide-react';
import {
  getConversations, getConversationMessages, sendDirectMessage,
  markConversationRead,
} from '../services/api.ts';
import { getSocket } from '../services/socket.ts';
import { useAuthStore } from '../stores/authStore.ts';
import type { Conversation, DirectMessage } from '../types/api.ts';

export function Messages() {
  const { user } = useAuthStore();
  const location = useLocation();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(
    (location.state as any)?.conversationId ?? null,
  );
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadConversations = async () => {
    const convs = await getConversations();
    setConversations(convs);
    return convs;
  };

  useEffect(() => {
    loadConversations().finally(() => setLoading(false));
    const socket = getSocket();
    if (!socket) return;
    const onDm = (d: { conversationId: string; message: DirectMessage }) => {
      setConversations((prev) => {
        const idx = prev.findIndex((c) => c.id === d.conversationId);
        if (idx === -1) { void loadConversations(); return prev; }
        const next = [...prev];
        next[idx] = { ...next[idx], lastMessage: d.message, unreadCount: next[idx].unreadCount + 1, updatedAt: d.message.createdAt };
        return next.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      });
      if (d.conversationId === activeId) {
        setMessages((prev) => [...prev, d.message]);
        void markConversationRead(d.conversationId);
      }
    };
    socket.on('dm:message', onDm);
    return () => { socket.off('dm:message', onDm); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  useEffect(() => {
    if (!activeId) return;
    getConversationMessages(activeId).then((msgs) => {
      setMessages(msgs);
      void markConversationRead(activeId);
      setConversations((prev) => prev.map((c) => c.id === activeId ? { ...c, unreadCount: 0 } : c));
    });
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeId]);

  const otherMember = (c: Conversation) => c.members.find((m) => m.user.id !== user?.id)?.user;

  const send = async () => {
    const content = draft.trim();
    if (!content || !activeId) return;
    setDraft('');
    try {
      const dm = await sendDirectMessage(activeId, content);
      setMessages((prev) => [...prev, dm]);
      setConversations((prev) => prev.map((c) => c.id === activeId ? { ...c, lastMessage: dm } : c));
    } catch { /* toast-less; keep draft */ setDraft(content); }
  };

  const activeConv = conversations.find((c) => c.id === activeId);

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 h-[calc(100vh-120px)] flex gap-4">
      {/* Conversation list */}
      <div className={`w-full sm:w-72 flex-shrink-0 flex flex-col ${activeId ? 'hidden sm:flex' : 'flex'}`}>
        <h1 className="text-xl font-bold mb-4">Messages</h1>
        <div className="flex-1 overflow-y-auto space-y-1">
          {loading ? (
            <div className="animate-pulse space-y-2">{[1,2,3].map(i => <div key={i} className="h-14 bg-card rounded-xl" />)}</div>
          ) : conversations.length === 0 ? (
            <p className="text-sm text-text-muted">No conversations yet. Message friends from their profile!</p>
          ) : conversations.map((c) => {
            const other = otherMember(c);
            return (
              <button
                key={c.id}
                onClick={() => setActiveId(c.id)}
                className={`w-full flex items-center gap-3 rounded-xl p-3 text-left transition-colors ${activeId === c.id ? 'bg-primary/10 border border-primary/30' : 'hover:bg-card border border-transparent'}`}
              >
                <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center font-semibold text-primary flex-shrink-0 overflow-hidden">
                  {other?.avatar ? <img src={other.avatar} alt="" className="w-full h-full object-cover" /> : other?.displayName[0]?.toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium truncate">{other?.displayName ?? 'Unknown'}</p>
                    {c.unreadCount > 0 && <span className="bg-primary text-white text-[10px] rounded-full px-1.5 py-0.5">{c.unreadCount}</span>}
                  </div>
                  <p className="text-xs text-text-muted truncate">{c.lastMessage?.content ?? 'No messages yet'}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Chat pane */}
      <div className={`flex-1 flex flex-col min-w-0 ${activeId ? 'flex' : 'hidden sm:flex'}`}>
        {activeConv ? (
          <>
            <div className="flex items-center gap-3 pb-3 border-b border-white/10">
              <button onClick={() => setActiveId(null)} className="sm:hidden text-text-muted"><ArrowLeft size={18} /></button>
              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-xs font-semibold text-primary overflow-hidden">
                {otherMember(activeConv)?.avatar ? <img src={otherMember(activeConv)!.avatar!} alt="" className="w-full h-full object-cover" /> : otherMember(activeConv)?.displayName[0]?.toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-medium">{otherMember(activeConv)?.displayName}</p>
                <p className="text-xs text-text-muted">@{otherMember(activeConv)?.username}</p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-2">
              {messages.map((m) => {
                const mine = m.senderId === user?.id;
                return (
                  <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${mine ? 'bg-primary text-white' : 'bg-card border border-white/5'}`}>
                      <p className="whitespace-pre-wrap break-words">{m.content}</p>
                      <p className={`text-[10px] mt-1 ${mine ? 'text-white/60' : 'text-text-muted'}`}>
                        {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        {mine && m.readAt ? ' · read' : ''}
                      </p>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            <div className="flex gap-2 pt-2 border-t border-white/10">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && send()}
                placeholder="Type a message..."
                maxLength={2000}
                className="flex-1 bg-bg-secondary rounded-xl px-4 py-2.5 text-sm outline-none border border-white/10 focus:border-primary/50"
              />
              <button onClick={send} disabled={!draft.trim()} className="bg-primary text-white rounded-xl px-4 disabled:opacity-40">
                <Send size={16} />
              </button>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-text-muted gap-3">
            <MessageCircle size={40} className="opacity-20" />
            <p className="text-sm">Select a conversation</p>
          </div>
        )}
      </div>
    </div>
  );
}
