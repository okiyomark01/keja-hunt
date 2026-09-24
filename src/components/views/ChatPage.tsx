import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { BackBar } from '../common/BackBar';
import { ArrowLeft } from 'lucide-react';
import {
  MessageSquare, Send, Phone, Image, Mic, CheckCheck,
  ShieldCheck, Copy, X
} from 'lucide-react';

/**
 * The account inbox. Threads are per person per building, so the header always
 * names the listing the conversation is about.
 *
 * Calls are deliberately not handled in-app: keja-hunt does not carry voice.
 * The call button reveals the other party's number so the tenant dials it on
 * their own phone, which is how every viewing is actually arranged.
 */
export const ChatPage: React.FC = () => {
  const {
    addToast,
    visibleConversations,
    activeConversationId,
    setActiveConversationId,
    sendChatMessage,
  } = useApp();

  const [inputText, setInputText] = useState('');
  /**
   * Which of the two panes a phone is looking at.
   *
   * Both columns are always in the DOM — from `md` they sit side by side and
   * this is ignored. Below that they are one on top of the other inside a
   * fixed-height box, so the thread was off the bottom of it: tapping a name
   * selected the conversation and appeared to do nothing at all. Held
   * separately from `activeConversationId` because that gets set for us — by
   * the effect below, and by "Message caretaker" elsewhere in the app — and
   * neither of those should drag a phone out of the list it is reading.
   */
  const [threadOpenOnPhone, setThreadOpenOnPhone] = useState(false);
  const [isPhoneVisible, setIsPhoneVisible] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  const activeConversation =
    visibleConversations.find(c => c.id === activeConversationId) ?? visibleConversations[0] ?? null;

  // Landing here from a "Message caretaker" button leaves no selection when the
  // thread already existed but was never opened.
  useEffect(() => {
    if (!activeConversationId && visibleConversations.length > 0) {
      setActiveConversationId(visibleConversations[0].id);
    }
  }, [activeConversationId, visibleConversations, setActiveConversationId]);

  // A reply that lands below the fold reads as no reply at all.
  useEffect(() => {
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [activeConversation?.messages.length, activeConversation?.id]);

  // The number belongs to whoever is on screen: switching threads must not
  // leave the previous person's number showing.
  useEffect(() => {
    setIsPhoneVisible(false);
  }, [activeConversation?.id]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConversation || !inputText.trim()) return;
    sendChatMessage(activeConversation.id, inputText);
    setInputText('');
  };

  const copyPhone = async (phone: string) => {
    try {
      await navigator.clipboard.writeText(phone);
      addToast('Number Copied', `${phone} copied to your clipboard.`, 'success');
    } catch {
      addToast('Copy Failed', 'Long-press the number to copy it manually.', 'error');
    }
  };

  return (
    <div className="bg-slate-50 dark:bg-slate-950 py-8 transition-colors">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-4">
          <BackBar to="property_list" />
        </div>
        <div className="rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-3 h-[calc(100dvh-11rem)] min-h-[26rem] md:h-[720px] bg-white dark:bg-slate-900">
          {/* Left Column: Conversation List */}
          <div className={`border-r border-slate-200 dark:border-slate-800 flex-col h-full bg-slate-50/50 dark:bg-slate-950/50 md:flex ${
            threadOpenOnPhone ? 'hidden' : 'flex'
          }`}>
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Messages</h3>
                <p className="text-[10px] text-slate-400 truncate">Caretakers & landlords you have chatted with</p>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                {visibleConversations.length} {visibleConversations.length === 1 ? 'thread' : 'threads'}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {visibleConversations.length === 0 && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 p-3 leading-relaxed">
                  No conversations yet. Open a listing and tap <strong>Contact</strong> to message
                  the caretaker or landlord of that building.
                </p>
              )}

              {visibleConversations.map((c) => {
                const isActive = c.id === activeConversation?.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setActiveConversationId(c.id);
                      setThreadOpenOnPhone(true);
                    }}
                    className={`w-full p-3 rounded-2xl cursor-pointer transition-colors flex items-center gap-3 text-left ${
                      isActive ? 'bg-emerald-600 text-white shadow-md' : 'hover:bg-slate-200/60 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="relative shrink-0">
                      {c.participantAvatar ? (
                        <img
                          loading="lazy"
                          decoding="async"
                          src={c.participantAvatar}
                          alt={c.participantName}
                          className="w-10 h-10 rounded-full object-cover"
                        />
                      ) : (
                        <span className="w-10 h-10 rounded-full bg-slate-300 dark:bg-slate-700 flex items-center justify-center text-xs font-bold text-slate-700 dark:text-slate-200">
                          {c.participantName.charAt(0)}
                        </span>
                      )}
                      {c.unreadCount > 0 && (
                        <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center border-2 border-white dark:border-slate-900">
                          {c.unreadCount}
                        </span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-center gap-2">
                        <h4 className="text-xs font-bold truncate">{c.participantName}</h4>
                        <span className={`text-[9px] shrink-0 ${isActive ? 'text-emerald-100' : 'text-slate-400'}`}>
                          {c.lastMessageTimestamp}
                        </span>
                      </div>
                      {/* Role first: the tenant is looking for "the landlord of
                          X" as often as for a name. */}
                      <p className={`text-[11px] truncate mt-0.5 flex items-center gap-1.5 ${isActive ? 'text-emerald-100' : 'text-slate-500'}`}>
                        <span
                          className={`px-1.5 py-px rounded-full text-[9px] font-bold uppercase tracking-wide shrink-0 ${
                            isActive
                              ? 'bg-white/20 text-white'
                              : c.participantRole === 'landlord'
                                ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
                                : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {c.participantRole}
                        </span>
                        <span className="truncate">{c.propertyTitle ?? 'General enquiry'}</span>
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Column: Chat Window */}
          <div className={`md:col-span-2 flex-col h-full bg-white dark:bg-slate-900 md:flex ${
            threadOpenOnPhone ? 'flex' : 'hidden'
          }`}>
            {!activeConversation ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center px-8">
                <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <MessageSquare className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">No conversation selected</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs leading-relaxed">
                  Your messages with caretakers and landlords appear here, one thread per building.
                </p>
              </div>
            ) : (
              <>
                {/* Header */}
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    {/* The only way back to the list on a phone — the list is
                        not on screen to click, and there is no router here to
                        give the browser's own back button a meaning. */}
                    <button
                      type="button"
                      onClick={() => setThreadOpenOnPhone(false)}
                      aria-label="Back to messages"
                      className="md:hidden w-8 h-8 -ml-1 rounded-lg shrink-0 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-all"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div className="relative shrink-0">
                      {activeConversation.participantAvatar ? (
                        <img
                          loading="lazy"
                          decoding="async"
                          src={activeConversation.participantAvatar}
                          alt={activeConversation.participantName}
                          className="w-10 h-10 rounded-full object-cover border-2 border-emerald-500"
                        />
                      ) : (
                        <span className="w-10 h-10 rounded-full bg-slate-300 dark:bg-slate-700 flex items-center justify-center text-xs font-bold text-slate-700 dark:text-slate-200">
                          {activeConversation.participantName.charAt(0)}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1">
                        <span className="truncate">{activeConversation.participantName}</span>
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      </h4>
                      <p className={`text-[10px] truncate capitalize ${
                        activeConversation.participantRole === 'landlord'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}>
                        {activeConversation.participantRole}
                        {activeConversation.propertyTitle ? ` • ${activeConversation.propertyTitle}` : ''}
                      </p>
                    </div>
                  </div>

                  {/* Calls happen on the tenant's own phone, so this reveals the
                      number rather than pretending to place a call. */}
                  <div className="flex items-center gap-2 shrink-0">
                    {isPhoneVisible && activeConversation.participantPhone ? (
                      <div className="flex items-center gap-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 pl-3 pr-1 py-1">
                        <a
                          href={`tel:${activeConversation.participantPhone.replace(/\s/g, '')}`}
                          className="text-xs font-bold text-emerald-700 dark:text-emerald-300 whitespace-nowrap hover:underline"
                        >
                          {activeConversation.participantPhone}
                        </a>
                        <button
                          type="button"
                          onClick={() => copyPhone(activeConversation.participantPhone!)}
                          aria-label="Copy phone number"
                          className="p-1.5 rounded-lg text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsPhoneVisible(false)}
                          aria-label="Hide phone number"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (!activeConversation.participantPhone) {
                            addToast('No Number Listed', `${activeConversation.participantName} has not shared a phone number. Message them here instead.`, 'info');
                            return;
                          }
                          setIsPhoneVisible(true);
                        }}
                        title={`Show ${activeConversation.participantName}'s phone number`}
                        aria-label={`Show ${activeConversation.participantName}'s phone number`}
                        className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-100 dark:hover:bg-emerald-950 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors"
                      >
                        <Phone className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Messages Body */}
                <div ref={bodyRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/30 dark:bg-slate-950/30">
                  {activeConversation.messages.length === 0 && (
                    <p className="text-[11px] text-center text-slate-400 py-6">
                      No messages yet. Ask about rent, deposit, water or a viewing time.
                    </p>
                  )}

                  {activeConversation.messages.map((m) => {
                    const isMe = m.senderId === 'user-me';
                    return (
                      <div key={m.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-xs sm:max-w-md rounded-2xl p-3 text-xs space-y-1 shadow-sm ${
                          isMe ? 'bg-emerald-600 text-white rounded-br-none' : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white rounded-bl-none'
                        }`}>
                          <p className="leading-relaxed">{m.text}</p>
                          <div className={`flex items-center justify-end gap-1 text-[9px] ${isMe ? 'text-emerald-100' : 'text-slate-400'}`}>
                            <span>{m.timestamp}</span>
                            {isMe && <CheckCheck className={`w-3 h-3 ${m.seen ? 'text-amber-300' : 'text-emerald-200/70'}`} />}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Chat Input Bar */}
                <form onSubmit={handleSendMessage} className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => addToast('Image Share', 'Select property photo to send.', 'info')}
                    className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  >
                    <Image className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => addToast('Voice Note', 'Hold to record voice message in Swahili or English.', 'info')}
                    className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                  <input
                    type="text"
                    placeholder={`Message ${activeConversation.participantName} in Swahili or English...`}
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    className="flex-1 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="submit"
                    disabled={!inputText.trim()}
                    className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white shadow-md transition-colors"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
